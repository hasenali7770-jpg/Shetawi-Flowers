import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../../src/bootstrap';
import { loadEnv } from '../../src/config/env';
import { FakeSmsProvider } from '../../src/modules/auth/providers';
import { RedisService } from '../../src/modules/redis/redis.service';
import { STATE_FILE } from './global-setup';

export interface Ctx {
  app: INestApplication;
  http: ReturnType<typeof request>;
  sys: PrismaClient;
  state: { DATABASE_URL: string; DATABASE_SYSTEM_URL: string; REDIS_URL: string };
  close: () => Promise<void>;
}

export async function bootstrap(overrides: Record<string, string> = {}): Promise<Ctx> {
  const state = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
  const env = loadEnv({
    APP_ENV: 'test',
    DATABASE_URL: state.DATABASE_URL,
    DATABASE_SYSTEM_URL: state.DATABASE_SYSTEM_URL,
    REDIS_URL: state.REDIS_URL,
    JWT_SECRET: 'test-secret-that-is-at-least-32-characters',
    OTP_PEPPER: 'test-pepper-that-is-at-least-32-characters',
    EMAIL_PROVIDER: 'fake',
    ...overrides,
  });
  const app = await createApp(env);
  await app.init();
  const sys = new PrismaClient({ datasourceUrl: state.DATABASE_SYSTEM_URL });
  return {
    app,
    http: request(app.getHttpServer()),
    sys,
    state,
    close: async () => {
      await sys.$disconnect();
      await app.close();
    },
  };
}

export async function flushRedis(ctx: Ctx) {
  await ctx.app.get(RedisService).client.flushdb();
}

let phoneSeq = 0;
/** Unique Iraqi test number per call: +964 750 xxx xxxx. */
export const nextPhone = () => `+964750${String(Date.now() % 10000).padStart(4, '0')}${String(phoneSeq++ % 1000).padStart(3, '0')}`;

export interface Session {
  userId: string;
  phone: string;
  accessToken: string;
  refreshToken: string;
  auth: { Authorization: string };
}

export async function login(ctx: Ctx, phone = nextPhone()): Promise<Session> {
  await ctx.http.post('/v1/auth/otp/request').send({ channel: 'sms', target: phone }).expect(202);
  const code = FakeSmsProvider.outbox.get(phone);
  if (!code) throw new Error(`no OTP sent to ${phone}`);
  const res = await ctx.http.post('/v1/auth/otp/verify').send({ target: phone, code, deviceName: 'jest' }).expect(201);
  return {
    userId: res.body.user.id,
    phone,
    accessToken: res.body.accessToken,
    refreshToken: res.body.refreshToken,
    auth: { Authorization: `Bearer ${res.body.accessToken}` },
  };
}

/** Creates a platform admin directly (there is deliberately no API to become one). */
export async function platformAdmin(ctx: Ctx): Promise<Session> {
  const s = await login(ctx);
  const org = await ctx.sys.organization.upsert({
    where: { slug: '1998fit-platform' },
    create: { slug: '1998fit-platform', name: { ar: '1998 FIT', en: '1998 FIT', ckb: null } },
    update: {},
  });
  await ctx.sys.membership.create({ data: { userId: s.userId, organizationId: org.id, role: 'PLATFORM_ADMIN', branchIds: [] } });
  return s;
}

/** Invite + accept in one go. */
export async function join(ctx: Ctx, inviter: Session, organizationId: string, role: string, branchIds: string[], who?: Session): Promise<Session> {
  const s = who ?? (await login(ctx));
  const inv = await ctx.http.post('/v1/invites').set(inviter.auth).send({ organizationId, role, branchIds, phone: s.phone }).expect(201);
  await ctx.http.post(`/v1/invites/${inv.body.token}/accept`).set(s.auth).expect(201);
  return s;
}

export interface Gym {
  orgId: string;
  branchA: string;
  branchB: string;
  owner: Session;
  managerA: Session;
  headCoachA: Session;
  coach1: Session;
  coach2: Session;
  reception: Session;
  member1: Session; // coach1's client
  member2: Session; // coach2's client
  memberB: Session; // trains in branch B
}

let slugSeq = 0;
export async function buildGym(ctx: Ctx, admin: Session): Promise<Gym> {
  const owner = await login(ctx);
  const created = await ctx.http
    .post('/v1/orgs')
    .set(admin.auth)
    .send({ name: { ar: 'نادي الاختبار', en: 'Test Gym' }, slug: `gym-${Date.now()}-${slugSeq++}`, ownerPhone: owner.phone })
    .expect(201);
  const orgId = created.body.organization.id;
  await ctx.http.post(`/v1/invites/${created.body.ownerInvite.token}/accept`).set(owner.auth).expect(201);
  const branchA = (await ctx.http.post(`/v1/orgs/${orgId}/branches`).set(owner.auth).send({ name: { ar: 'الفرع أ' }, city: 'Baghdad' }).expect(201)).body.id;
  const branchB = (await ctx.http.post(`/v1/orgs/${orgId}/branches`).set(owner.auth).send({ name: { ar: 'الفرع ب' }, city: 'Erbil' }).expect(201)).body.id;
  const managerA = await join(ctx, owner, orgId, 'MANAGER', [branchA]);
  const headCoachA = await join(ctx, owner, orgId, 'HEAD_COACH', [branchA]);
  const coach1 = await join(ctx, managerA, orgId, 'COACH', [branchA]);
  const coach2 = await join(ctx, managerA, orgId, 'COACH', [branchA]);
  const reception = await join(ctx, managerA, orgId, 'RECEPTION', [branchA]);
  const member1 = await join(ctx, reception, orgId, 'MEMBER', [branchA]);
  const member2 = await join(ctx, reception, orgId, 'MEMBER', [branchA]);
  const memberB = await join(ctx, owner, orgId, 'MEMBER', [branchB]);
  await ctx.http.post(`/v1/members/${member1.userId}/assignments`).set(headCoachA.auth).send({ organizationId: orgId, branchId: branchA, coachId: coach1.userId }).expect(201);
  await ctx.http.post(`/v1/members/${member2.userId}/assignments`).set(headCoachA.auth).send({ organizationId: orgId, branchId: branchA, coachId: coach2.userId }).expect(201);
  return { orgId, branchA, branchB, owner, managerA, headCoachA, coach1, coach2, reception, member1, member2, memberB };
}
