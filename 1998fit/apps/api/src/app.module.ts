import { Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { ENV, type AppEnv } from './config/env';
import { AuthGuard } from './common/auth';
import { ProblemFilter } from './common/problem.filter';
import { RateLimitGuard } from './common/rate-limit.guard';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthController } from './modules/health/health.controller';
import { MembersController } from './modules/members/members.controller';
import { OrgsController } from './modules/orgs/orgs.controller';
import { PolicyModule } from './modules/policy/policy.module';
import { PrismaModule } from './modules/prisma/prisma.module';
import { RedisModule } from './modules/redis/redis.module';
import { InvitesService } from './modules/staff/invites.service';
import { StaffController } from './modules/staff/staff.controller';
import { MeController } from './modules/users/me.controller';

@Module({})
export class AppModule {
  static forRoot(env: AppEnv): DynamicModule {
    return {
      module: AppModule,
      global: true,
      imports: [
        LoggerModule.forRoot({
          pinoHttp: {
            level: env.APP_ENV === 'test' ? 'silent' : 'info',
            // Never log tokens, OTP codes or personal data (section 20).
            redact: ['req.headers.authorization', 'req.headers.cookie', 'req.body', 'res.headers["set-cookie"]'],
            autoLogging: env.APP_ENV !== 'test',
          },
        }),
        PrismaModule,
        RedisModule,
        PolicyModule,
        AuditModule,
        AuthModule,
      ],
      controllers: [HealthController, MeController, OrgsController, StaffController, MembersController],
      providers: [
        { provide: ENV, useValue: env },
        InvitesService,
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_GUARD, useClass: RateLimitGuard },
        { provide: APP_FILTER, useClass: ProblemFilter },
      ],
      exports: [ENV],
    };
  }
}
