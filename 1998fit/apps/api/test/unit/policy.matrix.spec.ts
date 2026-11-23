import { ROLES, type Role } from '@1998fit/core';
import { ACTIONS, can, canInvite, type Action, type Actor, type Resource } from '../../src/modules/policy/policy';

/**
 * Exhaustive table-driven test of section 6: every role × every action × every scope.
 * The expected sets below are written from the spec text, independently of the implementation's tables.
 */

const ORG_A = 'org-a';
const ORG_B = 'org-b';
const A1 = 'branch-a1'; // the actor's branch
const A2 = 'branch-a2'; // another branch in the same org
const B1 = 'branch-b1'; // a branch in another org
const ME = 'user-actor';
const ASSIGNED = 'member-assigned'; // member assigned to the actor (coach roles)
const OTHER = 'member-other'; // member NOT assigned to the actor

type Scope = 'ownBranchOtherMember' | 'otherBranch' | 'otherOrg' | 'assignedMember' | 'self' | 'orgLevel';
const SCOPES: Record<Scope, Resource> = {
  ownBranchOtherMember: { organizationId: ORG_A, branchId: A1, memberId: OTHER },
  otherBranch: { organizationId: ORG_A, branchId: A2, memberId: OTHER },
  otherOrg: { organizationId: ORG_B, branchId: B1, memberId: OTHER },
  assignedMember: { organizationId: ORG_A, branchId: A1, memberId: ASSIGNED },
  self: { organizationId: ORG_A, branchId: A1, memberId: ME },
  orgLevel: { organizationId: ORG_A },
};

function actorFor(role: Role): Actor {
  if (role === 'PLATFORM_ADMIN')
    return { userId: ME, memberships: [{ organizationId: 'org-platform', role, branchIds: [], active: true }], coachLinks: [] };
  return {
    userId: ME,
    memberships: [{ organizationId: ORG_A, role, branchIds: role === 'OWNER' ? [] : [A1], active: true }],
    coachLinks:
      role === 'COACH' || role === 'HEAD_COACH'
        ? [{ organizationId: ORG_A, memberId: ASSIGNED, kind: 'TRAINING' }]
        : role === 'NUTRITIONIST'
          ? [{ organizationId: ORG_A, memberId: ASSIGNED, kind: 'NUTRITION' }]
          : [],
  };
}

// ── Spec-derived permission sets ────────────────────────────────────────────────
const s = (...a: Action[]) => new Set<Action>(a);
const union = (...sets: Set<Action>[]) => new Set<Action>(sets.flatMap((x) => [...x]));

/** "MEMBER: own data, own sessions/logs, chat with own coach" (+ read own branch/equipment/subscription). */
const SELF = s('member.basic.read', 'member.basic.update', 'member.training.read', 'member.training.write',
  'member.nutrition.read', 'member.nutrition.write', 'member.health.read', 'member.health.write', 'member.chat',
  'assignment.read', 'subscription.read', 'equipment.read', 'branch.read');

/** "OWNER: everything in the org … cannot read readiness answers, private notes, progress photos, measurements". */
const OWNER = s('org.read', 'org.update', 'org.billing', 'org.audit.read', 'branch.create', 'branch.read', 'branch.update',
  'branch.dashboard', 'staff.read', 'staff.invite', 'member.basic.read', 'member.basic.update', 'assignment.read',
  'assignment.create', 'coverage.create', 'subscription.read', 'subscription.write', 'attendance.write',
  'equipment.read', 'equipment.write', 'template.approve');

/** "MANAGER: equipment, maintenance, subscriptions, attendance, branch dashboards, invite coaches/reception". */
const MANAGER = s('branch.read', 'branch.update', 'branch.dashboard', 'staff.read', 'staff.invite', 'member.basic.read',
  'member.basic.update', 'assignment.read', 'assignment.create', 'coverage.create', 'subscription.read',
  'subscription.write', 'attendance.write', 'equipment.read', 'equipment.write');

/** "HEAD_COACH: approve templates, assign members to coaches, read all coaching data in branch". */
const HEAD_COACH = s('branch.read', 'staff.read', 'staff.invite', 'member.basic.read', 'member.training.read',
  'member.training.write', 'member.nutrition.read', 'member.health.read', 'member.chat', 'assignment.read',
  'assignment.create', 'coverage.create', 'equipment.read', 'template.approve');

/** "RECEPTION: basic profile, subscriptions, attendance check-in" — nothing health or training related. */
const RECEPTION = s('branch.read', 'member.basic.read', 'member.basic.update', 'assignment.read', 'assignment.create',
  'subscription.read', 'subscription.write', 'attendance.write', 'equipment.read');

const COACH_BRANCH = s('branch.read', 'equipment.read');
const NUTRI_BRANCH = s('branch.read', 'equipment.read', 'food.verify');
/** "COACH: programs, sessions, nutrition, progress, chat … for assigned members only". */
const COACH_ASSIGNED = s('member.basic.read', 'member.training.read', 'member.training.write', 'member.nutrition.read',
  'member.nutrition.write', 'member.health.read', 'member.health.write', 'member.chat', 'assignment.read');
/** "NUTRITIONIST: nutrition goals, meal plans … training programs (read-only)". */
const NUTRI_ASSIGNED = s('member.basic.read', 'member.training.read', 'member.nutrition.read', 'member.nutrition.write',
  'member.health.read', 'member.chat', 'assignment.read');

const NONE = s();
const PLATFORM = s('org.create', 'platform.support', 'food.verify');

const EXPECTED: Record<Role, Record<Scope, Set<Action>>> = {
  OWNER: { ownBranchOtherMember: OWNER, otherBranch: OWNER, otherOrg: NONE, assignedMember: OWNER, self: union(OWNER, SELF), orgLevel: OWNER },
  MANAGER: { ownBranchOtherMember: MANAGER, otherBranch: NONE, otherOrg: NONE, assignedMember: MANAGER, self: union(MANAGER, SELF), orgLevel: NONE },
  HEAD_COACH: {
    ownBranchOtherMember: HEAD_COACH, otherBranch: NONE, otherOrg: NONE,
    assignedMember: union(HEAD_COACH, COACH_ASSIGNED), self: union(HEAD_COACH, SELF), orgLevel: NONE,
  },
  COACH: {
    ownBranchOtherMember: COACH_BRANCH, otherBranch: NONE, otherOrg: NONE,
    assignedMember: union(COACH_BRANCH, COACH_ASSIGNED), self: union(COACH_BRANCH, SELF), orgLevel: NONE,
  },
  NUTRITIONIST: {
    ownBranchOtherMember: NUTRI_BRANCH, otherBranch: NONE, otherOrg: NONE,
    assignedMember: union(NUTRI_BRANCH, NUTRI_ASSIGNED), self: union(NUTRI_BRANCH, SELF), orgLevel: NONE,
  },
  RECEPTION: { ownBranchOtherMember: RECEPTION, otherBranch: NONE, otherOrg: NONE, assignedMember: RECEPTION, self: union(RECEPTION, SELF), orgLevel: NONE },
  MEMBER: { ownBranchOtherMember: NONE, otherBranch: NONE, otherOrg: NONE, assignedMember: NONE, self: SELF, orgLevel: NONE },
  PLATFORM_ADMIN: { ownBranchOtherMember: PLATFORM, otherBranch: PLATFORM, otherOrg: PLATFORM, assignedMember: PLATFORM, self: PLATFORM, orgLevel: PLATFORM },
};

describe('policy matrix (role × action × scope)', () => {
  const cases: [Role, Scope, Action, boolean][] = [];
  for (const role of ROLES)
    for (const scope of Object.keys(SCOPES) as Scope[])
      for (const action of ACTIONS) cases.push([role, scope, action, EXPECTED[role][scope].has(action)]);

  it('covers every combination', () => expect(cases).toHaveLength(ROLES.length * 6 * ACTIONS.length));

  it.each(cases)('%s / %s / %s → %s', (role, scope, action, expected) => {
    expect(can(actorFor(role), action, SCOPES[scope])).toBe(expected);
  });
});

describe('spec spot checks (section 2 / 6 / 20)', () => {
  const health: Action[] = ['member.health.read', 'member.health.write', 'member.nutrition.read', 'member.training.read'];
  it.each(['OWNER', 'MANAGER', 'RECEPTION', 'PLATFORM_ADMIN'] as Role[])('%s never sees member health data', (role) => {
    for (const scope of ['ownBranchOtherMember', 'assignedMember', 'otherBranch'] as Scope[])
      for (const a of health) expect(can(actorFor(role), a, SCOPES[scope])).toBe(false);
  });

  it('coach cannot read another coach’s member, but can with a coverage grant', () => {
    const coach = actorFor('COACH');
    expect(can(coach, 'member.training.read', SCOPES.ownBranchOtherMember)).toBe(false);
    coach.coachLinks.push({ organizationId: ORG_A, memberId: OTHER, kind: 'TRAINING' }); // coverage grant resolved
    expect(can(coach, 'member.training.read', SCOPES.ownBranchOtherMember)).toBe(true);
  });

  it('a coach link in another org grants nothing in this org', () => {
    const coach = actorFor('COACH');
    coach.coachLinks = [{ organizationId: ORG_B, memberId: OTHER, kind: 'TRAINING' }];
    expect(can(coach, 'member.training.read', SCOPES.ownBranchOtherMember)).toBe(false);
  });

  it('member cannot read another member', () => {
    expect(can(actorFor('MEMBER'), 'member.basic.read', SCOPES.ownBranchOtherMember)).toBe(false);
  });

  it('member data in another org is invisible even for self id', () => {
    expect(can(actorFor('MEMBER'), 'member.basic.read', { organizationId: ORG_B, branchId: B1, memberId: ME })).toBe(false);
  });

  it('inactive membership grants nothing', () => {
    const owner = actorFor('OWNER');
    owner.memberships[0].active = false;
    expect(can(owner, 'org.read', SCOPES.orgLevel)).toBe(false);
  });

  it('nutritionist has read-only training access', () => {
    const n = actorFor('NUTRITIONIST');
    expect(can(n, 'member.training.read', SCOPES.assignedMember)).toBe(true);
    expect(can(n, 'member.training.write', SCOPES.assignedMember)).toBe(false);
  });

  it('no resource → only platform actions', () => {
    expect(can(actorFor('OWNER'), 'org.read')).toBe(false);
    expect(can(actorFor('PLATFORM_ADMIN'), 'org.create')).toBe(true);
    expect(can(actorFor('OWNER'), 'org.create')).toBe(false);
  });
});

describe('invite rules', () => {
  const table: [Role, Role, string[], boolean][] = [
    ['OWNER', 'MANAGER', [A2], true],
    ['OWNER', 'OWNER', [], true],
    ['OWNER', 'PLATFORM_ADMIN', [], false],
    ['MANAGER', 'COACH', [A1], true],
    ['MANAGER', 'RECEPTION', [A1], true],
    ['MANAGER', 'HEAD_COACH', [A1], false],
    ['MANAGER', 'MANAGER', [A1], false],
    ['MANAGER', 'COACH', [A2], false],
    ['MANAGER', 'COACH', [A1, A2], false],
    ['MANAGER', 'COACH', [], false],
    ['HEAD_COACH', 'COACH', [A1], true],
    ['HEAD_COACH', 'RECEPTION', [A1], false],
    ['RECEPTION', 'MEMBER', [A1], true],
    ['RECEPTION', 'COACH', [A1], false],
    ['COACH', 'MEMBER', [A1], false],
    ['NUTRITIONIST', 'MEMBER', [A1], false],
    ['MEMBER', 'COACH', [A1], false],
    ['MEMBER', 'MEMBER', [A1], false],
    ['PLATFORM_ADMIN', 'OWNER', [], false],
  ];
  it.each(table)('%s inviting %s into %j → %s', (inviter, role, branches, expected) => {
    expect(canInvite(actorFor(inviter), ORG_A, role, branches)).toBe(expected);
  });
  it('cannot invite into another org', () => expect(canInvite(actorFor('OWNER'), ORG_B, 'COACH', [B1])).toBe(false));
});
