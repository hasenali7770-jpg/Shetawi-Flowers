import { Body, Controller, Headers, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ClientIp, Public } from '../../common/auth';
import { localeFromHeader } from '../../common/i18n';
import { RateLimit } from '../../common/rate-limit.guard';
import { membershipOut, userOut } from '../../common/serializers';
import { unauthorized } from '../../common/errors';
import { SystemPrisma } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LogoutDto, OtpRequestDto, OtpVerifyDto, RefreshDto } from './auth.dto';
import { OtpService } from './otp.service';
import { TokenService } from './token.service';
import { sha256 } from './crypto';

@ApiTags('auth')
@Controller('auth')
@Public()
@RateLimit({ bucket: 'auth', limit: 10, windowSec: 60, by: 'ip' })
export class AuthController {
  constructor(
    private readonly otp: OtpService,
    private readonly tokens: TokenService,
    private readonly db: SystemPrisma,
    private readonly audit: AuditService,
  ) {}

  @Post('otp/request')
  @HttpCode(HttpStatus.ACCEPTED)
  async request(@Body() dto: OtpRequestDto, @ClientIp() ip: string, @Headers('accept-language') lang?: string) {
    await this.otp.request(dto.channel, dto.target, ip, localeFromHeader(lang));
    return { status: 'accepted' };
  }

  @Post('otp/verify')
  async verify(@Body() dto: OtpVerifyDto, @ClientIp() ip: string, @Headers('accept-language') lang?: string) {
    const { target, channel } = await this.otp.verify(dto.target, dto.code);
    const where = channel === 'sms' ? { phoneE164: target } : { email: target };
    let user = await this.db.user.findUnique({ where });
    if (user?.deletedAt) throw unauthorized(); // deleted accounts cannot sign back in during the grace period
    if (!user) {
      user = await this.db.user.create({ data: { ...where, displayName: '', locale: localeFromHeader(lang) } });
      await this.audit.record(this.db, { organizationId: null, actorId: user.id, action: 'user.created', resourceType: 'User', resourceId: user.id, ip });
    }
    const pair = await this.tokens.issue(user.id, dto.deviceName ?? null);
    const memberships = await this.db.membership.findMany({
      where: { userId: user.id, active: true, deletedAt: null },
      include: { organization: { select: { name: true, slug: true } } },
    });
    return { ...pair, user: userOut(user), memberships: memberships.map(membershipOut) };
  }

  @Post('refresh')
  async refresh(@Body() dto: RefreshDto) {
    const { accessToken, refreshToken, accessTokenExpiresIn } = await this.tokens.rotate(dto.refreshToken);
    return { accessToken, refreshToken, accessTokenExpiresIn };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Body() dto: LogoutDto) {
    const row = await this.db.refreshToken.findUnique({ where: { tokenHash: sha256(dto.refreshToken) } });
    if (!row) return;
    if (dto.everywhere) await this.tokens.revokeAllForUser(row.userId);
    else await this.tokens.revokeFamily(row.familyId);
  }
}
