/**
 * Idempotent seed (section 12).
 *  - Catalog (all environments): 47 global exercises, 27 global foods (source SEED_UNVERIFIED).
 *  - Demo data (development/staging/test ONLY): "1998 FIT Demo" org, Baghdad branch, owner, head coach,
 *    2 coaches, 10 members (+964 700 000 00xx), 20 equipment items M-01…M-20, programs C1–C3, assignments.
 * Run: pnpm --filter @1998fit/api prisma:seed   (uses DATABASE_SYSTEM_URL)
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { Prisma, PrismaClient, type Goal } from '@prisma/client';
import { MUSCLES, parseRepString } from '@1998fit/core';
import { v5 } from 'uuid';
import { EXERCISE_META } from './exercise-meta';

const NS = 'b1f5d4f0-1998-4f17-9a1e-5eed00000000';
const seedId = (name: string) => v5(`1998fit:${name}`, NS);

interface SeedFile {
  exercises: { key: string; name: { ar: string; en: string | null; ckb: string | null } }[];
  programs: {
    code: string; title_ar: string; subtitle: string; audience_ar: string; split_ar: string; intensity_ar: string;
    days: { name_ar: string; items: { order: number; exercise: string; sets: number; reps: string; restSec: number; note_ar: string | null }[] }[];
  }[];
  foods: {
    key: string; name: { ar: string; en: string | null; ckb: string | null };
    per100g: { kcal: number; protein_g: number; carbs_g: number; fat_g: number };
    defaultPortion: { label_ar: string; grams: number }; approximate: boolean; verifiedBy: string | null;
  }[];
}

/** Program facts stated in each program's subtitle in seed.json. */
const PROGRAM_META: Record<string, { goal: Goal; level: string; weeks: number; daysPerWeek: number; deloadWeeks: number[] }> = {
  C1: { goal: 'GENERAL_FITNESS', level: 'BEGINNER', weeks: 8, daysPerWeek: 3, deloadWeeks: [8] },
  C2: { goal: 'MUSCLE_GAIN', level: 'INTERMEDIATE', weeks: 10, daysPerWeek: 4, deloadWeeks: [5, 10] },
  C3: { goal: 'MUSCLE_GAIN', level: 'ADVANCED', weeks: 12, daysPerWeek: 6, deloadWeeks: [5, 10] },
};

const L = (ar: string, en: string | null = null, ckb: string | null = null) => ({ ar, en, ckb });

export function loadSeed(path = process.env.SEED_PATH ?? join(__dirname, '..', '..', '..', 'seed', 'seed.json')): SeedFile {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export async function seedCatalog(db: PrismaClient, seed: SeedFile) {
  for (const ex of seed.exercises) {
    const meta = EXERCISE_META[ex.key];
    if (!meta) throw new Error(`no metadata for exercise ${ex.key}`);
    for (const mu of [...meta.primary, ...meta.secondary]) if (!(MUSCLES as readonly string[]).includes(mu)) throw new Error(`unknown muscle ${mu}`);
    const data = {
      name: ex.name, primaryMuscles: meta.primary, secondaryMuscles: meta.secondary, difficulty: meta.difficulty,
      mechanics: meta.mechanics, approved: true,
    };
    const id = seedId(`exercise:${ex.key}`);
    await db.exercise.upsert({ where: { id }, create: { id, key: ex.key, organizationId: null, ...data }, update: data });
    for (const equipmentType of meta.equipment) {
      await db.exerciseEquipment.upsert({
        where: { exerciseId_equipmentType: { exerciseId: id, equipmentType } }, create: { exerciseId: id, equipmentType }, update: {},
      });
    }
  }
  for (const f of seed.foods) {
    const data = {
      name: f.name,
      kcalPer100g: new Prisma.Decimal(f.per100g.kcal),
      proteinPer100g: new Prisma.Decimal(f.per100g.protein_g),
      carbsPer100g: new Prisma.Decimal(f.per100g.carbs_g),
      fatPer100g: new Prisma.Decimal(f.per100g.fat_g),
      // Never claim verification we do not have (section 20): every seed food is unverified until a nutritionist signs off.
      source: 'SEED_UNVERIFIED',
      approximate: f.approximate,
      verifiedById: null,
      verifiedAt: null,
    };
    const food = await db.food.upsert({ where: { key: f.key }, create: { id: seedId(`food:${f.key}`), key: f.key, ...data }, update: data });
    const pid = seedId(`portion:${f.key}:default`);
    const portion = { label: L(f.defaultPortion.label_ar), grams: new Prisma.Decimal(f.defaultPortion.grams), isDefault: true };
    await db.foodPortion.upsert({ where: { id: pid }, create: { id: pid, foodId: food.id, ...portion }, update: portion });
  }
}

const DEMO_PHONE = (n: number) => `+96470000000${String(n).padStart(2, '0')}`;

export async function seedDemo(db: PrismaClient, seed: SeedFile) {
  const orgId = seedId('org:demo');
  await db.organization.upsert({
    where: { id: orgId },
    create: { id: orgId, slug: 'demo', name: L('1998 FIT تجريبي', '1998 FIT Demo', '1998 FIT تاقیکاری'), defaultLocale: 'ar' },
    update: {},
  });
  const branchId = seedId('branch:demo:baghdad');
  await db.branch.upsert({
    where: { id: branchId },
    create: { id: branchId, organizationId: orgId, name: L('فرع بغداد', 'Baghdad branch', 'لقی بەغدا'), city: 'Baghdad' },
    update: {},
  });

  const user = async (n: number, displayName: string) =>
    db.user.upsert({ where: { phoneE164: DEMO_PHONE(n) }, create: { id: seedId(`user:${n}`), phoneE164: DEMO_PHONE(n), displayName }, update: {} });
  const member = async (userId: string, role: 'OWNER' | 'HEAD_COACH' | 'COACH' | 'MEMBER') =>
    db.membership.upsert({
      where: { userId_organizationId_role: { userId, organizationId: orgId, role } },
      create: { userId, organizationId: orgId, role, branchIds: role === 'OWNER' ? [] : [branchId] },
      update: {},
    });

  // Clearly fake people (section 12).
  const owner = await user(1, 'Demo Owner');
  await member(owner.id, 'OWNER');
  const head = await user(2, 'Demo Head Coach');
  await member(head.id, 'HEAD_COACH');
  const coaches = [await user(3, 'Demo Coach A'), await user(4, 'Demo Coach B')];
  for (const c of coaches) await member(c.id, 'COACH');
  const members = [];
  for (let i = 0; i < 10; i++) {
    const u = await user(10 + i, `Demo Member ${String.fromCharCode(65 + i)}`);
    await member(u.id, 'MEMBER');
    members.push(u);
  }

  // Coach assignments: members alternate between the two coaches.
  for (const [i, mbr] of members.entries()) {
    const id = seedId(`assignment:${mbr.id}`);
    await db.coachAssignment.upsert({
      where: { id },
      create: { id, organizationId: orgId, branchId, coachId: coaches[i % 2]!.id, memberId: mbr.id, kind: 'TRAINING', startsAt: new Date('2026-01-01T00:00:00Z') },
      update: {},
    });
  }

  // 20 equipment items. Names are demo placeholders (real inventory comes from each gym).
  const EQUIP: [string, string, string, string[]][] = [
    ['squat_rack', 'رف سكوات', 'Squat rack', ['quads', 'glutes']],
    ['flat_bench', 'بنش مستوي', 'Flat bench', ['chest']],
    ['incline_bench', 'بنش مائل', 'Incline bench', ['upper_chest']],
    ['adjustable_bench', 'بنش قابل للتعديل', 'Adjustable bench', ['chest', 'front_delts']],
    ['lat_pulldown_machine', 'جهاز سحب أمامي', 'Lat pulldown', ['lats']],
    ['cable_row', 'جهاز تجديف كيبل', 'Seated cable row', ['upper_back', 'lats']],
    ['cable_station', 'كروس أوفر كيبل', 'Cable crossover', ['chest', 'triceps', 'side_delts']],
    ['leg_press_machine', 'جهاز ليغ برس', 'Leg press', ['quads', 'glutes']],
    ['hack_squat_machine', 'جهاز هاك سكوات', 'Hack squat', ['quads']],
    ['leg_extension_machine', 'جهاز ليغ اكستنشن', 'Leg extension', ['quads']],
    ['leg_curl_machine', 'جهاز ليغ كيرل', 'Lying leg curl', ['hamstrings']],
    ['seated_leg_curl_machine', 'جهاز ليغ كيرل جالس', 'Seated leg curl', ['hamstrings']],
    ['calf_raise_machine', 'جهاز سمانة واقف', 'Standing calf raise', ['calves']],
    ['seated_calf_machine', 'جهاز سمانة جالس', 'Seated calf raise', ['calves']],
    ['chest_press_machine', 'جهاز ضغط صدر', 'Chest press machine', ['chest']],
    ['shoulder_press_machine', 'جهاز ضغط أكتاف', 'Shoulder press machine', ['front_delts']],
    ['pull_up_bar', 'بار عقلة', 'Pull-up bar', ['lats']],
    ['dip_station', 'جهاز ديبس', 'Dip station', ['chest', 'triceps']],
    ['dumbbells', 'دمبلات', 'Dumbbell rack', ['biceps', 'side_delts']],
    ['barbell', 'بار أولمبي وأقراص', 'Olympic barbell & plates', ['quads', 'chest', 'upper_back']],
  ];
  for (const [i, [type, ar, en, muscles]] of EQUIP.entries()) {
    const code = `M-${String(i + 1).padStart(2, '0')}`;
    await db.equipment.upsert({
      where: { branchId_code: { branchId, code } },
      create: { organizationId: orgId, branchId, code, type, name: L(ar, en), muscles, qrToken: randomBytes(16).toString('base64url') },
      update: {},
    });
  }

  // Programs C1–C3 owned by the head coach, version 1 published.
  const exId = (key: string) => seedId(`exercise:${key}`);
  for (const p of seed.programs) {
    const meta = PROGRAM_META[p.code];
    if (!meta) throw new Error(`no metadata for program ${p.code}`);
    const programId = seedId(`program:${p.code}`);
    const versionId = seedId(`program:${p.code}:v1`);
    await db.program.upsert({
      where: { id: programId },
      create: { id: programId, organizationId: orgId, ownerCoachId: head.id, title: L(p.title_ar), goal: meta.goal, level: meta.level,
        weeks: meta.weeks, daysPerWeek: meta.daysPerWeek, isTemplate: true },
      update: {},
    });
    await db.programVersion.upsert({
      where: { id: versionId },
      create: { id: versionId, programId, version: 1, publishedAt: new Date('2026-01-01T00:00:00Z'),
        notes: [p.subtitle, p.audience_ar, p.split_ar, p.intensity_ar].join('\n') },
      update: {},
    });
    await db.program.update({ where: { id: programId }, data: { currentVersionId: versionId } });
    for (const [di, day] of p.days.entries()) {
      const dayId = seedId(`program:${p.code}:v1:day:${di}`);
      await db.programDay.upsert({ where: { id: dayId }, create: { id: dayId, versionId, dayIndex: di, name: L(day.name_ar) }, update: {} });
      for (const it of day.items) {
        const reps = parseRepString(it.reps);
        if (!reps) throw new Error(`unparseable reps "${it.reps}" in ${p.code}`);
        const itemId = seedId(`program:${p.code}:v1:day:${di}:item:${it.order}`);
        const data = {
          dayId, order: it.order, exerciseId: exId(it.exercise), sets: it.sets, restSec: it.restSec,
          repsMin: reps.repsMin, repsMax: reps.repsMax, timeSecMin: reps.timeSecMin, timeSecMax: reps.timeSecMax, perSide: reps.perSide,
          noteJson: it.note_ar ? L(it.note_ar) : Prisma.DbNull,
          weekOverrides: { deloadWeeks: meta.deloadWeeks },
        };
        await db.programItem.upsert({ where: { id: itemId }, create: { id: itemId, ...data }, update: data });
      }
    }
  }

  // Program assignments: members A–D → C1, E–H → C2, I–J → C3 (assigned by their coach).
  const codes = ['C1', 'C1', 'C1', 'C1', 'C2', 'C2', 'C2', 'C2', 'C3', 'C3'];
  for (const [i, mbr] of members.entries()) {
    const id = seedId(`program-assignment:${mbr.id}`);
    await db.programAssignment.upsert({
      where: { id },
      create: { id, memberId: mbr.id, programVersionId: seedId(`program:${codes[i]}:v1`), coachId: coaches[i % 2]!.id, startDate: new Date('2026-01-03'), status: 'ACTIVE' },
      update: {},
    });
  }
  return { orgId, branchId };
}

async function main() {
  const env = process.env.APP_ENV ?? 'development';
  const db = new PrismaClient({ datasourceUrl: process.env.DATABASE_SYSTEM_URL });
  try {
    const seed = loadSeed();
    await seedCatalog(db, seed);
    console.log(`catalog: ${seed.exercises.length} exercises, ${seed.foods.length} foods`);
    if (env === 'production') {
      console.log('APP_ENV=production → demo data skipped (section 12)');
    } else {
      const r = await seedDemo(db, seed);
      console.log(`demo org ${r.orgId}, branch ${r.branchId}`);
    }
  } finally {
    await db.$disconnect();
  }
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
