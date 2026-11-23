import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { ENV, type AppEnv } from '../../config/env';
import { orgScope } from './org-scope.extension';

export type Tx = Prisma.TransactionClient;
export interface TenantCtx {
  orgId: string;
  userId: string;
}

/**
 * Tenant connection (role fit_app, RLS enforced). Every org-scoped read/write goes through `tenant()`,
 * which sets app.org_id / app.user_id for the transaction AND applies the org-scope query extension.
 */
@Injectable()
export class TenantPrisma extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(ENV) env: AppEnv) {
    super({ datasourceUrl: env.DATABASE_URL });
  }

  async tenant<T>(ctx: TenantCtx, fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.$extends(orgScope(ctx.orgId)).$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.org_id', ${ctx.orgId}, true), set_config('app.user_id', ${ctx.userId}, true)`;
      return fn(tx as unknown as Tx);
    });
  }

  /** User-only context (no org): sees only the caller's own memberships and their organizations. */
  async asUser<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.user_id', ${userId}, true)`;
      return fn(tx);
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

/** Schema-owner connection: auth, invites acceptance, seed, jobs. Not subject to RLS — use sparingly. */
@Injectable()
export class SystemPrisma extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(ENV) env: AppEnv) {
    super({ datasourceUrl: env.DATABASE_SYSTEM_URL });
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
