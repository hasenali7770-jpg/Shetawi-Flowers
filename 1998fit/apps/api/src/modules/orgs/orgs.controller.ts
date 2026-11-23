import { Body, Controller, Get, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { normalizeEmail, normalizeIraqiPhone } from '@1998fit/core';
import { ClientIp, CurrentActor } from '../../common/auth';
import { conflict, Problem } from '../../common/errors';
import { toLocalized } from '../../common/localized.dto';
import { page, pageArgs, PageQuery } from '../../common/pagination';
import { AuditService } from '../audit/audit.service';
import type { Actor } from '../policy/policy';
import { PolicyService } from '../policy/policy.service';
import { ScopeService } from '../policy/scope.service';
import { SystemPrisma, TenantPrisma } from '../prisma/prisma.service';
import { InvitesService } from '../staff/invites.service';
import { CreateBranchDto, CreateOrgDto, PatchBranchDto, PatchOrgDto } from './orgs.dto';

const orgOut = (o: { id: string; name: unknown; slug: string; defaultLocale: string; logoKey: string | null }) => ({
  id: o.id, name: o.name, slug: o.slug, defaultLocale: o.defaultLocale, logoKey: o.logoKey,
});
const branchOut = (b: { id: string; organizationId: string; name: unknown; city: string; address: unknown; vvipSeatLimit: number; timezone: string }) => ({
  id: b.id, organizationId: b.organizationId, name: b.name, city: b.city, address: b.address, vvipSeatLimit: b.vvipSeatLimit, timezone: b.timezone,
});

@ApiTags('orgs')
@ApiBearerAuth()
@Controller()
export class OrgsController {
  constructor(
    private readonly db: TenantPrisma,
    private readonly sys: SystemPrisma,
    private readonly policy: PolicyService,
    private readonly scope: ScopeService,
    private readonly audit: AuditService,
    private readonly invites: InvitesService,
  ) {}

  /** Organizations the caller belongs to (RLS restricts the tenant connection to them). */
  @Get('orgs')
  async list(@CurrentActor() actor: Actor) {
    const orgs = await this.db.asUser(actor.userId, (tx) => tx.organization.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'asc' } }));
    return { items: orgs.map(orgOut), nextCursor: null };
  }

  /** Platform admins onboard a gym: creates the org and an OWNER invite for the given phone/email. */
  @Post('orgs')
  async create(@CurrentActor() actor: Actor, @Body() dto: CreateOrgDto, @ClientIp() ip: string) {
    this.policy.assert(actor, 'org.create');
    const phone = dto.ownerPhone ? normalizeIraqiPhone(dto.ownerPhone) : null;
    const email = dto.ownerEmail ? normalizeEmail(dto.ownerEmail) : null;
    if (!phone && !email) throw new Problem('VALIDATION', HttpStatus.UNPROCESSABLE_ENTITY, { errors: ['ownerPhone or ownerEmail is invalid'] });
    if (await this.sys.organization.findUnique({ where: { slug: dto.slug } })) throw conflict();
    return this.sys.$transaction(async (tx) => {
      const org = await tx.organization.create({ data: { name: toLocalized(dto.name), slug: dto.slug, defaultLocale: dto.defaultLocale ?? 'ar' } });
      await this.audit.record(tx, { organizationId: org.id, actorId: actor.userId, action: 'org.created', resourceType: 'Organization', resourceId: org.id, after: orgOut(org), ip });
      const invite = await this.invites.createIn(tx, actor, { organizationId: org.id, role: 'OWNER', branchIds: [], phoneE164: phone, email }, ip);
      return { organization: orgOut(org), ownerInvite: invite };
    });
  }

  @Get('orgs/:id')
  async get(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    this.scope.org(actor, id);
    const org = await this.db.tenant({ orgId: id, userId: actor.userId }, (tx) => tx.organization.findFirstOrThrow({ where: { id, deletedAt: null } }));
    return orgOut(org);
  }

  @Patch('orgs/:id')
  async patch(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PatchOrgDto, @ClientIp() ip: string) {
    this.policy.assert(actor, 'org.update', this.scope.org(actor, id));
    return this.db.tenant({ orgId: id, userId: actor.userId }, async (tx) => {
      const before = await tx.organization.findFirstOrThrow({ where: { id } });
      const org = await tx.organization.update({ where: { id }, data: { name: dto.name ? toLocalized(dto.name) : undefined, defaultLocale: dto.defaultLocale } });
      await this.audit.record(tx, { organizationId: id, actorId: actor.userId, action: 'org.updated', resourceType: 'Organization', resourceId: id, before: orgOut(before), after: orgOut(org), ip });
      return orgOut(org);
    });
  }

  @Get('orgs/:id/branches')
  async branches(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Query() q: PageQuery) {
    this.scope.org(actor, id);
    const rows = await this.db.tenant({ orgId: id, userId: actor.userId }, (tx) => tx.branch.findMany({ where: { deletedAt: null }, ...pageArgs(q) }));
    const p = page(rows, q);
    return { items: p.items.map(branchOut), nextCursor: p.nextCursor };
  }

  @Post('orgs/:id/branches')
  async createBranch(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateBranchDto, @ClientIp() ip: string) {
    this.policy.assert(actor, 'branch.create', this.scope.org(actor, id));
    return this.db.tenant({ orgId: id, userId: actor.userId }, async (tx) => {
      const b = await tx.branch.create({
        data: { organizationId: id, name: toLocalized(dto.name), city: dto.city, address: dto.address ? toLocalized(dto.address) : undefined, vvipSeatLimit: dto.vvipSeatLimit },
      });
      await this.audit.record(tx, { organizationId: id, actorId: actor.userId, action: 'branch.created', resourceType: 'Branch', resourceId: b.id, after: branchOut(b), ip });
      return branchOut(b);
    });
  }

  @Patch('branches/:id')
  async patchBranch(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PatchBranchDto, @ClientIp() ip: string) {
    const res = await this.scope.branch(actor, id);
    this.policy.assert(actor, 'branch.update', res);
    return this.db.tenant({ orgId: res.organizationId, userId: actor.userId }, async (tx) => {
      const before = await tx.branch.findFirstOrThrow({ where: { id } });
      const b = await tx.branch.update({
        where: { id },
        data: { name: dto.name ? toLocalized(dto.name) : undefined, city: dto.city, address: dto.address ? toLocalized(dto.address) : undefined, vvipSeatLimit: dto.vvipSeatLimit },
      });
      await this.audit.record(tx, { organizationId: res.organizationId, actorId: actor.userId, action: 'branch.updated', resourceType: 'Branch', resourceId: id, before: branchOut(before), after: branchOut(b), ip });
      return branchOut(b);
    });
  }
}
