import { Injectable } from '@nestjs/common';
import type { Role } from '@1998fit/core';
import { SystemPrisma } from '../prisma/prisma.service';
import type { Actor, CoachLink } from './policy';

/**
 * Loads the actor's authorization facts on every request (no cache in phase 0, so revocation is immediate;
 * section 6 allows ≤ 60 s). Uses the system connection because it spans all of the user's organizations.
 */
@Injectable()
export class ActorService {
  constructor(private readonly db: SystemPrisma) {}

  async load(userId: string): Promise<Actor | null> {
    const user = await this.db.user.findFirst({ where: { id: userId, deletedAt: null }, select: { id: true } });
    if (!user) return null;
    const now = new Date();
    const [memberships, assignments, grants] = await Promise.all([
      this.db.membership.findMany({
        where: { userId, active: true, deletedAt: null, organization: { deletedAt: null } },
        select: { organizationId: true, role: true, branchIds: true, active: true },
      }),
      this.db.coachAssignment.findMany({
        where: { coachId: userId, deletedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
        select: { organizationId: true, memberId: true, kind: true },
      }),
      this.db.coverageGrant.findMany({
        where: { toCoachId: userId, deletedAt: null, expiresAt: { gt: now } },
        select: { organizationId: true, memberIds: true },
      }),
    ]);
    const coachLinks: CoachLink[] = [
      ...assignments.map((a) => ({ organizationId: a.organizationId, memberId: a.memberId, kind: a.kind === 'NUTRITION' ? ('NUTRITION' as const) : ('TRAINING' as const) })),
      ...grants.flatMap((g) => g.memberIds.map((memberId) => ({ organizationId: g.organizationId, memberId, kind: 'TRAINING' as const }))),
    ];
    return {
      userId,
      memberships: memberships.map((m) => ({ ...m, role: m.role as Role })),
      coachLinks,
    };
  }
}
