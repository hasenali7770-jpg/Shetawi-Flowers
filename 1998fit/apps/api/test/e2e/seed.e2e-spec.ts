import { loadSeed, seedCatalog, seedDemo } from '../../prisma/seed';
import { bootstrap, type Ctx } from './helpers';

describe('seed import (e2e)', () => {
  let ctx: Ctx;
  beforeAll(async () => (ctx = await bootstrap()));
  afterAll(async () => ctx.close());

  it('imports seed.json idempotently', async () => {
    const seed = loadSeed();
    for (let i = 0; i < 2; i++) {
      await seedCatalog(ctx.sys, seed);
      await seedDemo(ctx.sys, seed);
    }
    expect(await ctx.sys.exercise.count({ where: { organizationId: null } })).toBe(47);
    expect(await ctx.sys.food.count()).toBe(27);
    expect(await ctx.sys.food.count({ where: { source: { not: 'SEED_UNVERIFIED' } } })).toBe(0);
    expect(await ctx.sys.food.count({ where: { verifiedById: { not: null } } })).toBe(0);
    expect(await ctx.sys.programItem.count()).toBe(13 + 26 + 36);
    expect(await ctx.sys.equipment.count()).toBe(20);
    const demo = await ctx.sys.organization.findUniqueOrThrow({ where: { slug: 'demo' } });
    expect(await ctx.sys.membership.count({ where: { organizationId: demo.id, role: 'MEMBER' } })).toBe(10);
    expect(await ctx.sys.programAssignment.count({ where: { status: 'ACTIVE' } })).toBe(10);
  });

  it('parses rep strings into structured prescriptions', async () => {
    const plank = await ctx.sys.programItem.findFirstOrThrow({ where: { exercise: { key: 'plank' } } });
    expect(plank).toMatchObject({ repsMin: 0, repsMax: null, timeSecMin: 30, timeSecMax: 45, sets: 3, restSec: 45 });
    const split = await ctx.sys.programItem.findMany({ where: { exercise: { key: 'bulgarian_split_squat' } } });
    expect(split.every((s) => s.perSide)).toBe(true);
    const bench = await ctx.sys.programItem.findFirstOrThrow({ where: { exercise: { key: 'bench_press' }, sets: 4, repsMin: 5 } });
    expect(bench.repsMax).toBe(6);
  });

  it('keeps approximate flags and default portions from seed.json', async () => {
    const samoon = await ctx.sys.food.findUniqueOrThrow({ where: { key: 'samoon' }, include: { portions: true } });
    expect(samoon.approximate).toBe(true);
    expect(samoon.kcalPer100g.toString()).toBe('262.5');
    expect(samoon.portions[0]!.grams.toString()).toBe('80');
    const egg = await ctx.sys.food.findUniqueOrThrow({ where: { key: 'egg' } });
    expect(egg.approximate).toBe(false);
  });

  it('every demo phone number is in the reserved fake range', async () => {
    const demo = await ctx.sys.organization.findUniqueOrThrow({ where: { slug: 'demo' } });
    const users = await ctx.sys.user.findMany({ where: { memberships: { some: { organizationId: demo.id } } } });
    expect(users).toHaveLength(14);
    for (const u of users) expect(u.phoneE164).toMatch(/^\+96470000000\d{2}$/);
  });
});
