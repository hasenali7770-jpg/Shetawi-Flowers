import { bootstrap, buildGym, flushRedis, join, login, platformAdmin, type Ctx, type Gym, type Session } from './helpers';

/** Section 6 / 14: every scope boundary has a denial test. */
describe('authorization & tenant isolation (e2e)', () => {
  let ctx: Ctx;
  let admin: Session;
  let gym: Gym;
  let other: Gym; // a second, unrelated organization
  beforeAll(async () => {
    // Fixture building signs in ~20 users; the real limits are covered by auth.e2e-spec.ts.
    ctx = await bootstrap({ AUTH_RATE_LIMIT_PER_MIN: '1000', OTP_REQUESTS_PER_IP_PER_HOUR: '1000' });
    await flushRedis(ctx);
    admin = await platformAdmin(ctx);
    gym = await buildGym(ctx, admin);
    await flushRedis(ctx);
    other = await buildGym(ctx, admin);
  });
  afterAll(async () => ctx.close());
  beforeEach(async () => flushRedis(ctx));

  describe('organizations', () => {
    it('only platform admins can create organizations', async () => {
      await ctx.http.post('/v1/orgs').set(gym.owner.auth).send({ name: { ar: 'x' }, slug: 'nope-nope', ownerPhone: gym.owner.phone }).expect(403);
      await ctx.http.post('/v1/orgs').set(gym.member1.auth).send({ name: { ar: 'x' }, slug: 'nope-nope', ownerPhone: gym.member1.phone }).expect(403);
    });

    it('lists only the caller’s organizations', async () => {
      const r = await ctx.http.get('/v1/orgs').set(gym.owner.auth).expect(200);
      expect(r.body.items.map((o: { id: string }) => o.id)).toEqual([gym.orgId]);
    });

    it('another org is invisible (404), not forbidden', async () => {
      await ctx.http.get(`/v1/orgs/${other.orgId}`).set(gym.owner.auth).expect(404);
      await ctx.http.get(`/v1/orgs/${other.orgId}/branches`).set(gym.owner.auth).expect(404);
      await ctx.http.patch(`/v1/orgs/${other.orgId}`).set(gym.owner.auth).send({ name: { ar: 'hacked' } }).expect(404);
      await ctx.http.post(`/v1/orgs/${other.orgId}/branches`).set(gym.owner.auth).send({ name: { ar: 'x' }, city: 'Mosul' }).expect(404);
      await ctx.http.patch(`/v1/branches/${other.branchA}`).set(gym.owner.auth).send({ city: 'Mosul' }).expect(404);
      await ctx.http.get(`/v1/branches/${other.branchA}/staff`).set(gym.owner.auth).expect(404);
    });

    it('only the owner updates the org; changes are audited', async () => {
      await ctx.http.patch(`/v1/orgs/${gym.orgId}`).set(gym.managerA.auth).send({ name: { ar: 'x' } }).expect(403);
      await ctx.http.patch(`/v1/orgs/${gym.orgId}`).set(gym.member1.auth).send({ name: { ar: 'x' } }).expect(403);
      await ctx.http.patch(`/v1/orgs/${gym.orgId}`).set(gym.owner.auth).send({ name: { ar: 'نادي', en: 'Gym' } }).expect(200);
      const audit = await ctx.sys.auditLog.findFirst({ where: { organizationId: gym.orgId, action: 'org.updated' } });
      expect(audit?.actorId).toBe(gym.owner.userId);
    });

    it('validates localized text', async () => {
      await ctx.http.post(`/v1/orgs/${gym.orgId}/branches`).set(gym.owner.auth).send({ name: { en: 'no arabic' }, city: 'Basra' }).expect(400);
    });
  });

  describe('branches', () => {
    it('manager of branch A cannot read or edit branch B', async () => {
      await ctx.http.get(`/v1/branches/${gym.branchA}/staff`).set(gym.managerA.auth).expect(200);
      await ctx.http.get(`/v1/branches/${gym.branchB}/staff`).set(gym.managerA.auth).expect(403);
      await ctx.http.patch(`/v1/branches/${gym.branchB}`).set(gym.managerA.auth).send({ city: 'Mosul' }).expect(403);
      await ctx.http.get(`/v1/branches/${gym.branchB}/members`).set(gym.managerA.auth).expect(403);
    });

    it('members and coaches cannot list branch members', async () => {
      await ctx.http.get(`/v1/branches/${gym.branchA}/members`).set(gym.member1.auth).expect(403);
      await ctx.http.get(`/v1/branches/${gym.branchA}/members`).set(gym.coach1.auth).expect(403);
      const r = await ctx.http.get(`/v1/branches/${gym.branchA}/members`).set(gym.reception.auth).expect(200);
      expect(r.body.items).toHaveLength(2);
      expect(Object.keys(r.body.items[0]).sort()).toEqual(['branchIds', 'displayName', 'membershipId', 'role', 'tier', 'userId']);
    });
  });

  describe('coach ↔ member scope', () => {
    const assignments = (s: Session, memberId: string, orgId = gym.orgId) =>
      ctx.http.get(`/v1/members/${memberId}/assignments`).query({ organizationId: orgId }).set(s.auth);

    it('coach sees own client, not another coach’s client', async () => {
      await assignments(gym.coach1, gym.member1.userId).expect(200);
      await assignments(gym.coach1, gym.member2.userId).expect(403);
      await assignments(gym.coach2, gym.member1.userId).expect(403);
    });

    it('member sees self, never another member', async () => {
      await assignments(gym.member1, gym.member1.userId).expect(200);
      await assignments(gym.member1, gym.member2.userId).expect(403);
    });

    it('member of another org is not found', async () => {
      await assignments(gym.coach1, other.member1.userId, other.orgId).expect(404);
      await assignments(gym.owner, other.member1.userId, other.orgId).expect(404);
    });

    it('coverage grant gives time-boxed access; ending the assignment revokes it immediately', async () => {
      await assignments(gym.coach2, gym.member1.userId).expect(403);
      await ctx.http
        .post('/v1/coverage-grants')
        .set(gym.headCoachA.auth)
        .send({ organizationId: gym.orgId, fromCoachId: gym.coach1.userId, toCoachId: gym.coach2.userId, memberIds: [gym.member1.userId], expiresAt: new Date(Date.now() + 86_400_000).toISOString() })
        .expect(201);
      await assignments(gym.coach2, gym.member1.userId).expect(200);
      // coaches cannot grant coverage themselves
      await ctx.http
        .post('/v1/coverage-grants')
        .set(gym.coach1.auth)
        .send({ organizationId: gym.orgId, fromCoachId: gym.coach1.userId, toCoachId: gym.coach2.userId, memberIds: [gym.member1.userId], expiresAt: new Date(Date.now() + 86_400_000).toISOString() })
        .expect(403);

      // Fresh member: assign to coach1, then end → coach1 loses access on the next request.
      const m = await join(ctx, gym.reception, gym.orgId, 'MEMBER', [gym.branchA]);
      const a = await ctx.http.post(`/v1/members/${m.userId}/assignments`).set(gym.reception.auth).send({ organizationId: gym.orgId, branchId: gym.branchA, coachId: gym.coach1.userId }).expect(201);
      await assignments(gym.coach1, m.userId).expect(200);
      await ctx.http.post(`/v1/assignments/${a.body.id}/end`).set(gym.managerA.auth).expect(201);
      await assignments(gym.coach1, m.userId).expect(403);
    });

    it('cannot assign a coach from another branch or a non-coach', async () => {
      await ctx.http.post(`/v1/members/${gym.member1.userId}/assignments`).set(gym.owner.auth).send({ organizationId: gym.orgId, branchId: gym.branchA, coachId: gym.reception.userId }).expect(422);
      await ctx.http.post(`/v1/members/${gym.memberB.userId}/assignments`).set(gym.managerA.auth).send({ organizationId: gym.orgId, branchId: gym.branchB, coachId: gym.coach1.userId }).expect(403);
      await ctx.http.post(`/v1/members/${gym.member1.userId}/assignments`).set(gym.coach1.auth).send({ organizationId: gym.orgId, branchId: gym.branchA, coachId: gym.coach1.userId }).expect(403);
    });
  });

  describe('invites (no self-promotion)', () => {
    const invite = (s: Session, role: string, branchIds: string[], phone = '07809998877') =>
      ctx.http.post('/v1/invites').set(s.auth).send({ organizationId: gym.orgId, role, branchIds, phone });

    it('members, coaches and reception cannot invite staff', async () => {
      await invite(gym.member1, 'COACH', [gym.branchA]).expect(403);
      await invite(gym.member1, 'MEMBER', [gym.branchA]).expect(403);
      await invite(gym.coach1, 'COACH', [gym.branchA]).expect(403);
      await invite(gym.reception, 'COACH', [gym.branchA]).expect(403);
      await invite(gym.reception, 'MEMBER', [gym.branchA]).expect(201);
    });

    it('manager cannot invite into another branch or invite a manager', async () => {
      await invite(gym.managerA, 'COACH', [gym.branchB]).expect(403);
      await invite(gym.managerA, 'MANAGER', [gym.branchA]).expect(403);
      await invite(gym.owner, 'COACH', [other.branchA]).expect(404); // other org's branch is invisible
    });

    it('invite is bound to the invited phone and single-use', async () => {
      const target = await login(ctx);
      const intruder = await login(ctx);
      const inv = await invite(gym.managerA, 'COACH', [gym.branchA], target.phone).expect(201);
      const r = await ctx.http.post(`/v1/invites/${inv.body.token}/accept`).set(intruder.auth).expect(403);
      expect(r.body.code).toBe('INVITE_MISMATCH');
      await ctx.http.post(`/v1/invites/${inv.body.token}/accept`).set(target.auth).expect(201);
      await ctx.http.post(`/v1/invites/${inv.body.token}/accept`).set(target.auth).expect(410);
      await ctx.http.post('/v1/invites/not-a-real-token-xxxxxxxxxxxx/accept').set(target.auth).expect(410);
      const stored = await ctx.sys.invite.findFirstOrThrow({ where: { id: inv.body.id } });
      expect(stored.tokenHash).not.toBe(inv.body.token);
      const audit = await ctx.sys.auditLog.findFirst({ where: { action: 'membership.created', actorId: target.userId } });
      expect(audit).not.toBeNull();
    });
  });

  describe('row-level security (second wall)', () => {
    it('raw SQL with a wrong or missing app.org_id returns zero rows', async () => {
      const { PrismaClient } = await import('@prisma/client');
      const app = new PrismaClient({ datasourceUrl: ctx.state.DATABASE_URL });
      try {
        const count = (org: string | null) =>
          app.$transaction(async (tx) => {
            if (org) await tx.$queryRaw`SELECT set_config('app.org_id', ${org}, true)`;
            const r = await tx.$queryRaw<{ n: bigint }[]>`SELECT count(*)::bigint AS n FROM "Branch"`;
            return Number(r[0]!.n);
          });
        expect(await count(null)).toBe(0);
        expect(await count(other.orgId)).toBe(2);
        expect(await count(gym.orgId)).toBe(2);
        expect(await count('00000000-0000-0000-0000-000000000000')).toBe(0);

        // Cross-tenant insert is rejected by WITH CHECK.
        await expect(
          app.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT set_config('app.org_id', ${gym.orgId}, true)`;
            await tx.$executeRaw`INSERT INTO "Branch" (id, "organizationId", name, city, "updatedAt") VALUES (gen_random_uuid()::text, ${other.orgId}, '{"ar":"x"}', 'x', now())`;
          }),
        ).rejects.toThrow(/row-level security/);

        // Credentials are not readable from the tenant role at all.
        await expect(app.$queryRaw`SELECT count(*) FROM "OtpChallenge"`).rejects.toThrow(/permission denied/);
        await expect(app.$queryRaw`SELECT count(*) FROM "RefreshToken"`).rejects.toThrow(/permission denied/);
      } finally {
        await app.$disconnect();
      }
    });

    it('org-scope extension refuses cross-tenant writes even if a service passes a foreign organizationId', async () => {
      const { TenantPrisma } = await import('../../src/modules/prisma/prisma.service');
      const db = ctx.app.get(TenantPrisma);
      await expect(
        db.tenant({ orgId: gym.orgId, userId: gym.owner.userId }, (tx) => tx.branch.create({ data: { organizationId: other.orgId, name: { ar: 'x' }, city: 'x' } })),
      ).rejects.toThrow(/does not match tenant/);
      const seen = await db.tenant({ orgId: gym.orgId, userId: gym.owner.userId }, (tx) => tx.branch.findMany({ where: { organizationId: other.orgId } }));
      expect(seen).toEqual([]);
    });
  });
});
