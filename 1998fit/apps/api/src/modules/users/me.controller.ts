import { Body, Controller, Get, HttpStatus, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ClientIp, CurrentActor } from '../../common/auth';
import { Problem } from '../../common/errors';
import { membershipOut, userOut } from '../../common/serializers';
import { AuditService } from '../audit/audit.service';
import type { Actor } from '../policy/policy';
import { SystemPrisma, TenantPrisma } from '../prisma/prisma.service';
import { ageOn, MIN_AGE } from './age';
import { PatchMeDto } from './me.dto';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(
    private readonly sys: SystemPrisma,
    private readonly db: TenantPrisma,
    private readonly audit: AuditService,
  ) {}

  @Get()
  async me(@CurrentActor() actor: Actor) {
    const user = await this.sys.user.findUniqueOrThrow({ where: { id: actor.userId } });
    // Memberships read through the tenant connection in user context (RLS: own memberships only).
    const memberships = await this.db.asUser(actor.userId, (tx) =>
      tx.membership.findMany({
        where: { userId: actor.userId, active: true, deletedAt: null },
        include: { organization: { select: { name: true, slug: true } } },
      }),
    );
    return { user: userOut(user), memberships: memberships.map(membershipOut) };
  }

  @Patch()
  async patch(@CurrentActor() actor: Actor, @Body() dto: PatchMeDto, @ClientIp() ip: string) {
    let birthDate: Date | undefined;
    if (dto.birthDate) {
      birthDate = new Date(`${dto.birthDate.slice(0, 10)}T00:00:00Z`);
      if (ageOn(birthDate) < MIN_AGE) throw new Problem('UNDERAGE', HttpStatus.UNPROCESSABLE_ENTITY); // section 2: adults only in v1
    }
    const user = await this.sys.user.update({ where: { id: actor.userId }, data: { ...dto, birthDate } });
    if (dto.birthDate || dto.sex) {
      await this.audit.record(this.sys, { organizationId: null, actorId: actor.userId, action: 'user.profile.updated', resourceType: 'User', resourceId: actor.userId, ip,
        after: { fields: Object.keys(dto) } }); // field names only: no personal data in audit payloads
    }
    return { user: userOut(user) };
  }
}
