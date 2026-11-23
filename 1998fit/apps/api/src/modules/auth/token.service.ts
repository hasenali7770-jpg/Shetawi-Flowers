import { Inject, Injectable } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { ENV, type AppEnv } from '../../config/env';
import { unauthorized } from '../../common/errors';
import { randomToken, uuid7 } from '../../common/ids';
import { SystemPrisma } from '../prisma/prisma.service';
import { sha256 } from './crypto';

export const JWT_ISS = '1998fit';
export const JWT_AUD = '1998fit-api';

export interface AccessClaims {
  sub: string;
  sid: string; // refresh-token family
  orgs: string[]; // informational only — authorization always reloads memberships server-side
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
}

@Injectable()
export class TokenService {
  constructor(
    @Inject(ENV) private readonly env: AppEnv,
    private readonly db: SystemPrisma,
  ) {}

  signAccess(claims: AccessClaims): string {
    return jwt.sign({ sid: claims.sid, orgs: claims.orgs }, this.env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: claims.sub,
      issuer: JWT_ISS,
      audience: JWT_AUD,
      expiresIn: this.env.ACCESS_TOKEN_TTL_SEC,
    });
  }

  verifyAccess(token: string): AccessClaims {
    try {
      const p = jwt.verify(token, this.env.JWT_SECRET, { algorithms: ['HS256'], issuer: JWT_ISS, audience: JWT_AUD }) as jwt.JwtPayload;
      if (typeof p.sub !== 'string') throw new Error('no sub');
      return { sub: p.sub, sid: String(p.sid), orgs: Array.isArray(p.orgs) ? p.orgs : [] };
    } catch {
      throw unauthorized();
    }
  }

  private async orgsOf(userId: string): Promise<string[]> {
    const ms = await this.db.membership.findMany({ where: { userId, active: true, deletedAt: null }, select: { organizationId: true } });
    return [...new Set(ms.map((m) => m.organizationId))];
  }

  async issue(userId: string, deviceName: string | null, familyId = uuid7()): Promise<TokenPair> {
    const refreshToken = randomToken(32);
    await this.db.refreshToken.create({
      data: {
        userId,
        familyId,
        deviceName,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + this.env.REFRESH_TOKEN_TTL_DAYS * 86_400_000),
      },
    });
    return {
      accessToken: this.signAccess({ sub: userId, sid: familyId, orgs: await this.orgsOf(userId) }),
      refreshToken,
      accessTokenExpiresIn: this.env.ACCESS_TOKEN_TTL_SEC,
    };
  }

  /** Rotation with reuse detection: presenting a revoked token revokes the whole family (section 15). */
  async rotate(presented: string): Promise<TokenPair & { userId: string }> {
    const row = await this.db.refreshToken.findUnique({ where: { tokenHash: sha256(presented) } });
    if (!row) throw unauthorized();
    if (row.revokedAt) {
      await this.revokeFamily(row.familyId);
      throw unauthorized();
    }
    if (row.expiresAt <= new Date()) throw unauthorized();
    const user = await this.db.user.findFirst({ where: { id: row.userId, deletedAt: null } });
    if (!user) throw unauthorized();
    // Claim the token atomically so two concurrent refreshes cannot both rotate it.
    const claimed = await this.db.refreshToken.updateMany({ where: { id: row.id, revokedAt: null }, data: { revokedAt: new Date() } });
    if (claimed.count !== 1) {
      await this.revokeFamily(row.familyId);
      throw unauthorized();
    }
    const pair = await this.issue(row.userId, row.deviceName, row.familyId);
    const next = await this.db.refreshToken.findUnique({ where: { tokenHash: sha256(pair.refreshToken) } });
    await this.db.refreshToken.update({ where: { id: row.id }, data: { replacedById: next?.id } });
    return { ...pair, userId: row.userId };
  }

  async revokeFamily(familyId: string) {
    await this.db.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async revokeAllForUser(userId: string) {
    await this.db.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }
}
