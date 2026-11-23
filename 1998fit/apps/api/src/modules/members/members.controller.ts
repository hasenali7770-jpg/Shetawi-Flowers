import { Body, Controller, Get, HttpStatus, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { CoachAssignment } from '@prisma/client';
import { ClientIp, CurrentActor } from '../../common/auth';
import { notFound, Problem } from '../../common/errors';
import { AuditService } from '../audit/audit.service';
import type { Actor } from '../policy/policy';
import { PolicyService } from '../policy/policy.service';
import { ScopeService } from '../policy/scope.service';
import { SystemPrisma, TenantPrisma } from '../prisma/prisma.service';
import { CreateAssignmentDto, CreateCoverageGrantDto, OrgQuery } from './members.dto';

const COVERAGE_MAX_DAYS = 30;
const assignmentOut = (a: CoachAssignment) => ({
  id: a.id, organizationId: a.organizationId, branchId: a.branchId, coachId: a.coachId, memberId: a.memberId,
  kind: a.kind, startsAt: a.startsAt, endsAt: a.endsAt,
});

@ApiTags('members')
@ApiBearerAuth()
@Controller()
export class MembersController {
  constructor(
    private readonly db: TenantPrisma,
    private readonly sys: SystemPrisma,
    private readonly policy: PolicyService,
    private readonly scope: ScopeService,
    private readonly audit: AuditService,
  ) {}

  @Get('members/:id/assignments')
  async list(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) memberId: string, @Query() q: OrgQuery) {
    const resources = await this.scope.member(actor, q.organizationId, memberId);
    this.scope.assertAny(actor, 'assignment.read', resources);
    const rows = await this.db.tenant({ orgId: q.organizationId, userId: actor.userId }, (tx) =>
      tx.coachAssignment.findMany({ where: { memberId, deletedAt: null }, orderBy: { startsAt: 'desc' } }),
    );
    return { items: rows.map(assignmentOut), nextCursor: null };
  }

  /** Assign a coach (or nutritionist) — ends the member's previous active assignment of the same kind. */
  @Post('members/:id/assignments')
  async assign(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) memberId: string, @Body() dto: CreateAssignmentDto, @ClientIp() ip: string) {
    const resources = await this.scope.member(actor, dto.organizationId, memberId);
    const res = resources.find((r) => r.branchId === dto.branchId);
    if (!res) throw notFound(); // member does not train in that branch
    this.policy.assert(actor, 'assignment.create', res);
    const kind = dto.kind ?? 'TRAINING';
    const staffRoles = kind === 'NUTRITION' ? (['NUTRITIONIST'] as const) : (['COACH', 'HEAD_COACH'] as const);
    const coach = await this.sys.membership.findFirst({
      where: { userId: dto.coachId, organizationId: dto.organizationId, role: { in: [...staffRoles] }, active: true, deletedAt: null, branchIds: { has: dto.branchId } },
    });
    if (!coach) throw new Problem('VALIDATION', HttpStatus.UNPROCESSABLE_ENTITY, { errors: ['coachId is not an active coach of this branch'] });
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : new Date();
    return this.db.tenant({ orgId: dto.organizationId, userId: actor.userId }, async (tx) => {
      const now = new Date();
      await tx.coachAssignment.updateMany({
        where: { memberId, kind, deletedAt: null, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
        data: { endsAt: now },
      });
      const a = await tx.coachAssignment.create({
        data: { organizationId: dto.organizationId, branchId: dto.branchId, coachId: dto.coachId, memberId, kind, startsAt },
      });
      await this.audit.record(tx, { organizationId: dto.organizationId, actorId: actor.userId, action: 'assignment.created', resourceType: 'CoachAssignment', resourceId: a.id, after: assignmentOut(a), ip });
      return assignmentOut(a);
    });
  }

  /** Ends an assignment now. Access stops on the next request (no authz cache in phase 0). */
  @Post('assignments/:id/end')
  async end(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @ClientIp() ip: string) {
    const a = await this.sys.coachAssignment.findFirst({ where: { id, deletedAt: null } });
    if (!a || !this.policy.isInOrg(actor, a.organizationId)) throw notFound();
    this.policy.assert(actor, 'assignment.create', { organizationId: a.organizationId, branchId: a.branchId });
    return this.db.tenant({ orgId: a.organizationId, userId: actor.userId }, async (tx) => {
      const updated = await tx.coachAssignment.update({ where: { id }, data: { endsAt: new Date() } });
      await this.audit.record(tx, { organizationId: a.organizationId, actorId: actor.userId, action: 'assignment.ended', resourceType: 'CoachAssignment', resourceId: id, before: assignmentOut(a), after: assignmentOut(updated), ip });
      return assignmentOut(updated);
    });
  }

  /** Time-boxed cover: toCoach may act for fromCoach's assigned members until expiresAt. */
  @Post('coverage-grants')
  async coverage(@CurrentActor() actor: Actor, @Body() dto: CreateCoverageGrantDto, @ClientIp() ip: string) {
    const expiresAt = new Date(dto.expiresAt);
    const now = Date.now();
    if (expiresAt.getTime() <= now || expiresAt.getTime() > now + COVERAGE_MAX_DAYS * 86_400_000)
      throw new Problem('VALIDATION', HttpStatus.UNPROCESSABLE_ENTITY, { errors: [`expiresAt must be within ${COVERAGE_MAX_DAYS} days`] });
    const memberIds = [...new Set(dto.memberIds)];
    for (const m of memberIds) this.scope.assertAny(actor, 'coverage.create', await this.scope.member(actor, dto.organizationId, m));
    const assigned = await this.sys.coachAssignment.findMany({
      where: { organizationId: dto.organizationId, coachId: dto.fromCoachId, memberId: { in: memberIds }, deletedAt: null, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
      select: { memberId: true },
    });
    if (new Set(assigned.map((a) => a.memberId)).size !== memberIds.length)
      throw new Problem('VALIDATION', HttpStatus.UNPROCESSABLE_ENTITY, { errors: ['every member must be actively assigned to fromCoachId'] });
    const to = await this.sys.membership.findFirst({
      where: { userId: dto.toCoachId, organizationId: dto.organizationId, role: { in: ['COACH', 'HEAD_COACH'] }, active: true, deletedAt: null },
    });
    if (!to) throw new Problem('VALIDATION', HttpStatus.UNPROCESSABLE_ENTITY, { errors: ['toCoachId is not an active coach'] });
    return this.db.tenant({ orgId: dto.organizationId, userId: actor.userId }, async (tx) => {
      const g = await tx.coverageGrant.create({
        data: { organizationId: dto.organizationId, fromCoachId: dto.fromCoachId, toCoachId: dto.toCoachId, memberIds, expiresAt, createdById: actor.userId },
      });
      await this.audit.record(tx, { organizationId: dto.organizationId, actorId: actor.userId, action: 'coverage.created', resourceType: 'CoverageGrant', resourceId: g.id, after: { toCoachId: g.toCoachId, memberIds, expiresAt }, ip });
      return { id: g.id, fromCoachId: g.fromCoachId, toCoachId: g.toCoachId, memberIds: g.memberIds, expiresAt: g.expiresAt };
    });
  }
}
