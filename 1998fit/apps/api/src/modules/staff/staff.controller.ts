import { Body, Controller, Get, HttpStatus, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { normalizeEmail, normalizeIraqiPhone } from '@1998fit/core';
import { ClientIp, CurrentActor } from '../../common/auth';
import { notFound, Problem } from '../../common/errors';
import { membershipOut } from '../../common/serializers';
import { page, pageArgs, PageQuery } from '../../common/pagination';
import type { Actor } from '../policy/policy';
import { PolicyService } from '../policy/policy.service';
import { ScopeService } from '../policy/scope.service';
import { TenantPrisma } from '../prisma/prisma.service';
import { CreateInviteDto } from './staff.dto';
import { InvitesService } from './invites.service';

const personOut = (m: { id: string; role: string; branchIds: string[]; tier: string; user: { id: string; displayName: string } }) => ({
  membershipId: m.id, userId: m.user.id, displayName: m.user.displayName, role: m.role, branchIds: m.branchIds, tier: m.tier,
});

@ApiTags('staff')
@ApiBearerAuth()
@Controller()
export class StaffController {
  constructor(
    private readonly db: TenantPrisma,
    private readonly policy: PolicyService,
    private readonly scope: ScopeService,
    private readonly invites: InvitesService,
  ) {}

  @Post('invites')
  async create(@CurrentActor() actor: Actor, @Body() dto: CreateInviteDto, @ClientIp() ip: string) {
    this.scope.org(actor, dto.organizationId);
    const phoneE164 = dto.phone ? normalizeIraqiPhone(dto.phone) : null;
    const email = dto.email ? normalizeEmail(dto.email) : null;
    if (!phoneE164 && !email) throw new Problem('VALIDATION', HttpStatus.UNPROCESSABLE_ENTITY, { errors: ['phone or email is invalid'] });
    const inv = { organizationId: dto.organizationId, role: dto.role, branchIds: [...new Set(dto.branchIds)], phoneE164, email };
    this.invites.assertCanInvite(actor, inv);
    return this.db.tenant({ orgId: dto.organizationId, userId: actor.userId }, async (tx) => {
      // Every branch must exist in this org (the org-scope extension + RLS make other orgs' branches invisible).
      const n = await tx.branch.count({ where: { id: { in: inv.branchIds }, deletedAt: null } });
      if (n !== inv.branchIds.length) throw notFound();
      if (inv.role !== 'OWNER' && inv.branchIds.length === 0)
        throw new Problem('VALIDATION', HttpStatus.UNPROCESSABLE_ENTITY, { errors: ['branchIds must not be empty'] });
      return this.invites.createIn(tx, actor, inv, ip);
    });
  }

  @Post('invites/:token/accept')
  async accept(@CurrentActor() actor: Actor, @Param('token') token: string, @ClientIp() ip: string) {
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) throw new Problem('INVITE_INVALID', HttpStatus.GONE);
    return membershipOut(await this.invites.accept(actor, token, ip));
  }

  @Get('branches/:id/staff')
  async staff(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Query() q: PageQuery) {
    const res = await this.scope.branch(actor, id);
    this.policy.assert(actor, 'staff.read', res);
    const rows = await this.db.tenant({ orgId: res.organizationId, userId: actor.userId }, (tx) =>
      tx.membership.findMany({
        where: { active: true, deletedAt: null, role: { notIn: ['MEMBER', 'PLATFORM_ADMIN'] }, OR: [{ branchIds: { has: id } }, { role: 'OWNER' }] },
        include: { user: { select: { id: true, displayName: true } } },
        ...pageArgs(q),
      }),
    );
    const p = page(rows, q);
    return { items: p.items.map(personOut), nextCursor: p.nextCursor };
  }

  /** Basic member list (names + tier) — no health, training or nutrition data (section 6). */
  @Get('branches/:id/members')
  async members(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Query() q: PageQuery) {
    const res = await this.scope.branch(actor, id);
    this.policy.assert(actor, 'member.basic.read', res);
    const rows = await this.db.tenant({ orgId: res.organizationId, userId: actor.userId }, (tx) =>
      tx.membership.findMany({
        where: { active: true, deletedAt: null, role: 'MEMBER', branchIds: { has: id } },
        include: { user: { select: { id: true, displayName: true } } },
        ...pageArgs(q),
      }),
    );
    const p = page(rows, q);
    return { items: p.items.map(personOut), nextCursor: p.nextCursor };
  }
}
