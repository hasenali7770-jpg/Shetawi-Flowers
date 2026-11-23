import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Role } from '@1998fit/core';
import { Prisma } from '@prisma/client';
import { ENV, type AppEnv } from '../../config/env';
import { forbidden, Problem } from '../../common/errors';
import { randomToken } from '../../common/ids';
import { AuditService } from '../audit/audit.service';
import { sha256 } from '../auth/crypto';
import type { Actor } from '../policy/policy';
import { PolicyService } from '../policy/policy.service';
import { SystemPrisma } from '../prisma/prisma.service';

export const INVITE_TTL_DAYS = 7;

export interface NewInvite {
  organizationId: string;
  role: Role;
  branchIds: string[];
  phoneE164: string | null;
  email: string | null;
}

@Injectable()
export class InvitesService {
  constructor(
    @Inject(ENV) private readonly env: AppEnv,
    private readonly sys: SystemPrisma,
    private readonly policy: PolicyService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Creates an invite inside `tx`. Authorization (canInvite) is the caller's job, except for OWNER invites
   * created during org onboarding (platform admin) which the caller has already authorized.
   * The raw token is returned once and only its SHA-256 is stored.
   */
  async createIn(tx: Prisma.TransactionClient, actor: Actor, inv: NewInvite, ip: string) {
    const token = randomToken(24);
    const row = await tx.invite.create({
      data: {
        organizationId: inv.organizationId,
        role: inv.role,
        branchIds: inv.branchIds,
        phoneE164: inv.phoneE164,
        email: inv.email,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 86_400_000),
        createdById: actor.userId,
      },
    });
    await this.audit.record(tx, {
      organizationId: inv.organizationId, actorId: actor.userId, action: 'invite.created', resourceType: 'Invite', resourceId: row.id,
      after: { role: inv.role, branchIds: inv.branchIds, channel: inv.phoneE164 ? 'sms' : 'email' }, ip,
    });
    return {
      id: row.id,
      role: row.role,
      branchIds: row.branchIds,
      expiresAt: row.expiresAt,
      token,
      url: `${this.env.PUBLIC_APP_URL}/invite/${token}`,
    };
  }

  /** Accept: the signed-in user's verified phone/email must equal the invite target. */
  async accept(actor: Actor, token: string, ip: string) {
    return this.sys.$transaction(async (tx) => {
      const inv = await tx.invite.findUnique({ where: { tokenHash: sha256(token) } });
      if (!inv || inv.deletedAt || inv.acceptedAt || inv.expiresAt <= new Date()) throw new Problem('INVITE_INVALID', HttpStatus.GONE);
      const org = await tx.organization.findFirst({ where: { id: inv.organizationId, deletedAt: null } });
      if (!org) throw new Problem('INVITE_INVALID', HttpStatus.GONE);
      const user = await tx.user.findUniqueOrThrow({ where: { id: actor.userId } });
      const matches = (inv.phoneE164 && inv.phoneE164 === user.phoneE164) || (inv.email && inv.email === user.email);
      if (!matches) throw new Problem('INVITE_MISMATCH', HttpStatus.FORBIDDEN);

      // Single use, race-safe.
      const claimed = await tx.invite.updateMany({ where: { id: inv.id, acceptedAt: null }, data: { acceptedAt: new Date(), acceptedById: user.id } });
      if (claimed.count !== 1) throw new Problem('INVITE_INVALID', HttpStatus.GONE);

      const existing = await tx.membership.findUnique({ where: { userId_organizationId_role: { userId: user.id, organizationId: inv.organizationId, role: inv.role } } });
      const membership = existing
        ? await tx.membership.update({
            where: { id: existing.id },
            data: { active: true, deletedAt: null, branchIds: [...new Set([...existing.branchIds, ...inv.branchIds])] },
          })
        : await tx.membership.create({ data: { userId: user.id, organizationId: inv.organizationId, role: inv.role, branchIds: inv.branchIds } });
      await this.audit.record(tx, {
        organizationId: inv.organizationId, actorId: user.id, action: existing ? 'membership.updated' : 'membership.created',
        resourceType: 'Membership', resourceId: membership.id,
        before: existing ? { role: existing.role, branchIds: existing.branchIds, active: existing.active } : undefined,
        after: { role: membership.role, branchIds: membership.branchIds, active: membership.active, viaInvite: inv.id }, ip,
      });
      return membership;
    });
  }

  assertCanInvite(actor: Actor, inv: NewInvite) {
    if (!this.policy.canInvite(actor, inv.organizationId, inv.role, inv.branchIds)) throw forbidden();
  }
}
