import type { Role } from '@1998fit/core';

/**
 * Section 6 — authorization as a pure function. No I/O: callers load the actor's memberships, active
 * coach assignments and coverage grants, then ask `can(actor, action, resource)`.
 */

export const ACTIONS = [
  'org.read', 'org.update', 'org.billing', 'org.audit.read', 'org.create',
  'branch.create', 'branch.read', 'branch.update', 'branch.dashboard',
  'staff.read', 'staff.invite',
  'member.basic.read', 'member.basic.update',
  'member.training.read', 'member.training.write',
  'member.nutrition.read', 'member.nutrition.write',
  'member.health.read', 'member.health.write',
  'member.chat',
  'assignment.read', 'assignment.create',
  'coverage.create',
  'subscription.read', 'subscription.write', 'attendance.write',
  'equipment.read', 'equipment.write',
  'template.approve', 'food.verify', 'platform.support',
] as const;
export type Action = (typeof ACTIONS)[number];

export interface MembershipScope {
  organizationId: string;
  role: Role;
  branchIds: string[];
  active: boolean;
}

export interface CoachLink {
  organizationId: string;
  memberId: string;
  kind: 'TRAINING' | 'NUTRITION';
}

export interface Actor {
  userId: string;
  memberships: MembershipScope[];
  /** Active CoachAssignments + active CoverageGrants where this user is the coach (resolved by the caller). */
  coachLinks: CoachLink[];
}

export interface Resource {
  organizationId: string;
  /** Branch the resource belongs to (member's branch, equipment branch …). Undefined = org-level resource. */
  branchId?: string;
  /** For member.* actions: whose data. */
  memberId?: string;
}

// Branch-scoped grants for staff roles (apply when resource.branchId is in the membership's branchIds).
const BRANCH_GRANTS: Partial<Record<Role, ReadonlySet<Action>>> = {
  MANAGER: new Set<Action>([
    'branch.read', 'branch.update', 'branch.dashboard', 'staff.read', 'staff.invite', 'member.basic.read',
    'member.basic.update', 'assignment.read', 'assignment.create', 'coverage.create', 'subscription.read',
    'subscription.write', 'attendance.write', 'equipment.read', 'equipment.write',
  ]),
  HEAD_COACH: new Set<Action>([
    'branch.read', 'staff.read', 'staff.invite', 'member.basic.read', 'member.training.read', 'member.training.write',
    'member.nutrition.read', 'member.health.read', 'member.chat', 'assignment.read', 'assignment.create',
    'coverage.create', 'equipment.read', 'template.approve',
  ]),
  RECEPTION: new Set<Action>([
    'branch.read', 'member.basic.read', 'member.basic.update', 'assignment.read', 'assignment.create',
    'subscription.read', 'subscription.write', 'attendance.write', 'equipment.read',
  ]),
  COACH: new Set<Action>(['branch.read', 'equipment.read']),
  NUTRITIONIST: new Set<Action>(['branch.read', 'equipment.read', 'food.verify']),
};

// Org-wide grants for OWNER (any branch in the org, and org-level resources).
const OWNER_GRANTS = new Set<Action>([
  'org.read', 'org.update', 'org.billing', 'org.audit.read', 'branch.create', 'branch.read', 'branch.update',
  'branch.dashboard', 'staff.read', 'staff.invite', 'member.basic.read', 'member.basic.update', 'assignment.read',
  'assignment.create', 'coverage.create', 'subscription.read', 'subscription.write', 'attendance.write',
  'equipment.read', 'equipment.write', 'template.approve',
]);

// Coach/nutritionist access to an assigned member (requires an active CoachLink in the same org).
const ASSIGNED_GRANTS: Record<'TRAINING' | 'NUTRITION', ReadonlySet<Action>> = {
  TRAINING: new Set<Action>([
    'member.basic.read', 'member.training.read', 'member.training.write', 'member.nutrition.read',
    'member.nutrition.write', 'member.health.read', 'member.health.write', 'member.chat', 'assignment.read',
  ]),
  NUTRITION: new Set<Action>([
    'member.basic.read', 'member.training.read', 'member.nutrition.read', 'member.nutrition.write',
    'member.health.read', 'member.chat', 'assignment.read',
  ]),
};

// A member acting on their own data.
const SELF_GRANTS = new Set<Action>([
  'member.basic.read', 'member.basic.update', 'member.training.read', 'member.training.write',
  'member.nutrition.read', 'member.nutrition.write', 'member.health.read', 'member.health.write', 'member.chat',
  'assignment.read', 'subscription.read', 'equipment.read', 'branch.read',
]);

const PLATFORM_GRANTS = new Set<Action>(['org.create', 'platform.support', 'food.verify']);

/** Actions that touch health / private coaching data — never granted to OWNER, MANAGER, RECEPTION, PLATFORM_ADMIN. */
export const HEALTH_ACTIONS: ReadonlySet<Action> = new Set<Action>([
  'member.health.read', 'member.health.write', 'member.nutrition.read', 'member.nutrition.write',
  'member.training.read', 'member.training.write', 'member.chat',
]);

const MEMBER_ACTION = (a: Action) => a.startsWith('member.') || a === 'assignment.read';

export function isPlatformAdmin(actor: Actor): boolean {
  return actor.memberships.some((m) => m.active && m.role === 'PLATFORM_ADMIN');
}

export function can(actor: Actor, action: Action, resource?: Resource): boolean {
  if (PLATFORM_GRANTS.has(action)) return isPlatformAdmin(actor) || (action === 'food.verify' && !!resource && canInOrg(actor, action, resource));
  if (!resource) return false;
  return canInOrg(actor, action, resource);
}

function canInOrg(actor: Actor, action: Action, res: Resource): boolean {
  const ms = actor.memberships.filter((m) => m.active && m.organizationId === res.organizationId);
  if (!ms.length) return false;

  // Self access (member reading/writing their own data within an org they belong to).
  if (res.memberId && res.memberId === actor.userId && SELF_GRANTS.has(action)) return true;

  for (const m of ms) {
    if (m.role === 'OWNER' && OWNER_GRANTS.has(action)) return true;

    const grants = BRANCH_GRANTS[m.role];
    if (grants?.has(action)) {
      // Branch-scoped roles act only inside their branches; org-level resources (no branchId) are out of scope.
      if (res.branchId && m.branchIds.includes(res.branchId)) return true;
    }

    if ((m.role === 'COACH' || m.role === 'NUTRITIONIST' || m.role === 'HEAD_COACH') && res.memberId && MEMBER_ACTION(action)) {
      const links = actor.coachLinks.filter((l) => l.organizationId === res.organizationId && l.memberId === res.memberId);
      if (links.some((l) => ASSIGNED_GRANTS[l.kind].has(action))) return true;
    }
  }
  return false;
}

/** Which roles a given role may invite (section 6: staff roles only via Invite). */
export const INVITABLE: Partial<Record<Role, readonly Role[]>> = {
  OWNER: ['OWNER', 'MANAGER', 'HEAD_COACH', 'COACH', 'NUTRITIONIST', 'RECEPTION', 'MEMBER'],
  MANAGER: ['COACH', 'NUTRITIONIST', 'RECEPTION', 'MEMBER'],
  HEAD_COACH: ['COACH', 'NUTRITIONIST', 'MEMBER'],
  RECEPTION: ['MEMBER'],
};

/**
 * May `actor` invite someone with `role` into `branchIds` of `organizationId`?
 * Every target branch must be within the inviter's scope (owners: any branch of the org).
 */
export function canInvite(actor: Actor, organizationId: string, role: Role, branchIds: string[]): boolean {
  if (role === 'PLATFORM_ADMIN') return false;
  const ms = actor.memberships.filter((m) => m.active && m.organizationId === organizationId);
  for (const m of ms) {
    if (!INVITABLE[m.role]?.includes(role)) continue;
    if (m.role === 'OWNER') return true;
    if (branchIds.length > 0 && branchIds.every((b) => m.branchIds.includes(b))) return true;
  }
  return false;
}
