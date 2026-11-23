import { FakeSmsProvider } from '../../src/modules/auth/providers';
import { bootstrap, flushRedis, login, nextPhone, type Ctx } from './helpers';

describe('auth (e2e)', () => {
  let ctx: Ctx;
  beforeAll(async () => (ctx = await bootstrap()));
  afterAll(async () => ctx.close());
  beforeEach(async () => flushRedis(ctx));

  it('OTP sign-in creates the user once and returns tokens + memberships', async () => {
    const s = await login(ctx);
    const me = await ctx.http.get('/v1/me').set(s.auth).expect(200);
    expect(me.body.user.phoneE164).toBe(s.phone);
    expect(me.body.memberships).toEqual([]);
    const again = await login(ctx, s.phone);
    expect(again.userId).toBe(s.userId);
  });

  it('normalises local Iraqi formats to the same account', async () => {
    const s = await login(ctx);
    const local = `0${s.phone.slice(4)}`;
    await ctx.http.post('/v1/auth/otp/request').send({ channel: 'sms', target: local }).expect(202);
    const code = FakeSmsProvider.outbox.get(s.phone)!;
    const res = await ctx.http.post('/v1/auth/otp/verify').send({ target: local, code }).expect(201);
    expect(res.body.user.id).toBe(s.userId);
  });

  it('never stores the OTP in plain text', async () => {
    const phone = nextPhone();
    await ctx.http.post('/v1/auth/otp/request').send({ channel: 'sms', target: phone }).expect(202);
    const code = FakeSmsProvider.outbox.get(phone)!;
    const row = await ctx.sys.otpChallenge.findFirstOrThrow({ where: { target: phone } });
    expect(row.codeHash).not.toContain(code);
    expect(row.codeHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('same 202 for unknown, invalid and throttled targets (no enumeration)', async () => {
    const a = await ctx.http.post('/v1/auth/otp/request').send({ channel: 'sms', target: '0000' }).expect(202);
    const b = await ctx.http.post('/v1/auth/otp/request').send({ channel: 'sms', target: nextPhone() }).expect(202);
    expect(a.body).toEqual(b.body);
  });

  it('throttles to 3 codes per target per 10 minutes (silently)', async () => {
    const phone = nextPhone();
    const codes = new Set<string>();
    for (let i = 0; i < 5; i++) {
      FakeSmsProvider.outbox.delete(phone);
      await ctx.http.post('/v1/auth/otp/request').send({ channel: 'sms', target: phone }).expect(202);
      const c = FakeSmsProvider.outbox.get(phone);
      if (c) codes.add(`${i}:${c}`);
    }
    expect(codes.size).toBe(3);
  });

  it('locks after 5 wrong codes and rejects even the right code', async () => {
    const phone = nextPhone();
    await ctx.http.post('/v1/auth/otp/request').send({ channel: 'sms', target: phone }).expect(202);
    const code = FakeSmsProvider.outbox.get(phone)!;
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 4; i++) {
      const r = await ctx.http.post('/v1/auth/otp/verify').send({ target: phone, code: wrong }).expect(401);
      expect(r.body.code).toBe('OTP_INVALID');
      expect(r.headers['content-type']).toContain('application/problem+json');
    }
    const fifth = await ctx.http.post('/v1/auth/otp/verify').send({ target: phone, code: wrong }).expect(429);
    expect(fifth.body.code).toBe('OTP_LOCKED');
    await ctx.http.post('/v1/auth/otp/verify').send({ target: phone, code }).expect(429);
  });

  it('a code can be used only once', async () => {
    const phone = nextPhone();
    await ctx.http.post('/v1/auth/otp/request').send({ channel: 'sms', target: phone }).expect(202);
    const code = FakeSmsProvider.outbox.get(phone)!;
    await ctx.http.post('/v1/auth/otp/verify').send({ target: phone, code }).expect(201);
    await ctx.http.post('/v1/auth/otp/verify').send({ target: phone, code }).expect(401);
  });

  it('email OTP works', async () => {
    const { FakeEmailProvider } = await import('../../src/modules/auth/providers');
    const email = `User.${Date.now()}@Example.com`;
    await ctx.http.post('/v1/auth/otp/request').send({ channel: 'email', target: email }).expect(202);
    const code = FakeEmailProvider.outbox.get(email.toLowerCase())!;
    const r = await ctx.http.post('/v1/auth/otp/verify').send({ target: email, code }).expect(201);
    expect(r.body.user.email).toBe(email.toLowerCase());
  });

  it('auth endpoints are limited to 10/min per IP', async () => {
    let last = 0;
    for (let i = 0; i < 11; i++) last = (await ctx.http.post('/v1/auth/otp/request').send({ channel: 'sms', target: nextPhone() })).status;
    expect(last).toBe(429);
  });

  it('refresh rotates; reusing an old refresh token revokes the whole family', async () => {
    const s = await login(ctx);
    const r1 = await ctx.http.post('/v1/auth/refresh').send({ refreshToken: s.refreshToken }).expect(201);
    const r2 = await ctx.http.post('/v1/auth/refresh').send({ refreshToken: r1.body.refreshToken }).expect(201);
    await ctx.http.post('/v1/auth/refresh').send({ refreshToken: s.refreshToken }).expect(401); // reuse!
    await ctx.http.post('/v1/auth/refresh').send({ refreshToken: r2.body.refreshToken }).expect(401); // family revoked
  });

  it('logout revokes the session; logout everywhere revokes all', async () => {
    const s = await login(ctx);
    const other = await login(ctx, s.phone);
    await ctx.http.post('/v1/auth/logout').send({ refreshToken: s.refreshToken }).expect(204);
    await ctx.http.post('/v1/auth/refresh').send({ refreshToken: s.refreshToken }).expect(401);
    await ctx.http.post('/v1/auth/refresh').send({ refreshToken: other.refreshToken }).expect(201).then(async (r) => {
      await ctx.http.post('/v1/auth/logout').send({ refreshToken: r.body.refreshToken, everywhere: true }).expect(204);
      await ctx.http.post('/v1/auth/refresh').send({ refreshToken: r.body.refreshToken }).expect(401);
    });
  });

  it('rejects tampered or missing access tokens with localized problem+json', async () => {
    await ctx.http.get('/v1/me').expect(401);
    const s = await login(ctx);
    const bad = s.accessToken.slice(0, -2) + (s.accessToken.endsWith('aa') ? 'bb' : 'aa');
    const r = await ctx.http.get('/v1/me').set({ Authorization: `Bearer ${bad}`, 'Accept-Language': 'en' }).expect(401);
    expect(r.body).toMatchObject({ code: 'UNAUTHORIZED', title: 'You need to sign in', status: 401 });
    const ar = await ctx.http.get('/v1/me').set('Accept-Language', 'ar').expect(401);
    expect(ar.body.title).toBe('يجب تسجيل الدخول');
  });

  it('blocks under-18 birth dates (adults only in v1)', async () => {
    const s = await login(ctx);
    const year = new Date().getUTCFullYear() - 17;
    const r = await ctx.http.patch('/v1/me').set(s.auth).send({ birthDate: `${year}-01-01` }).expect(422);
    expect(r.body.code).toBe('UNDERAGE');
    await ctx.http.patch('/v1/me').set(s.auth).send({ birthDate: '1998-06-15', locale: 'ckb', displayName: 'Test' }).expect(200);
  });

  it('rejects unknown fields (whitelisted DTOs)', async () => {
    const s = await login(ctx);
    await ctx.http.patch('/v1/me').set(s.auth).send({ phoneE164: '+9647000000000' }).expect(400);
  });
});
