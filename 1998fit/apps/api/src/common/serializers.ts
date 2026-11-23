import type { Membership, User } from '@prisma/client';

/** Output whitelists (section 15: never return entities directly). */
export const userOut = (u: User) => ({
  id: u.id,
  phoneE164: u.phoneE164,
  email: u.email,
  displayName: u.displayName,
  locale: u.locale,
  sex: u.sex,
  birthDate: u.birthDate ? u.birthDate.toISOString().slice(0, 10) : null,
  heightCm: u.heightCm,
  units: u.units,
  digitStyle: u.digitStyle,
});

export const membershipOut = (m: Membership & { organization?: { name: unknown; slug: string } }) => ({
  id: m.id,
  organizationId: m.organizationId,
  organization: m.organization ? { name: m.organization.name, slug: m.organization.slug } : undefined,
  role: m.role,
  branchIds: m.branchIds,
  tier: m.tier,
  active: m.active,
});
