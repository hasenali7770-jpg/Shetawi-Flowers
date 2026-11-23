import { Global, Module } from '@nestjs/common';
import { ENV, type AppEnv } from '../../config/env';
import { AuthController } from './auth.controller';
import { OtpService } from './otp.service';
import { EMAIL_PROVIDER, FakeEmailProvider, FakeSmsProvider, SMS_PROVIDER, SmtpEmailProvider } from './providers';
import { TokenService } from './token.service';

@Global()
@Module({
  controllers: [AuthController],
  providers: [
    OtpService,
    TokenService,
    { provide: SMS_PROVIDER, useClass: FakeSmsProvider },
    {
      provide: EMAIL_PROVIDER,
      inject: [ENV],
      useFactory: (env: AppEnv) => (env.EMAIL_PROVIDER === 'smtp' ? new SmtpEmailProvider(env) : new FakeEmailProvider()),
    },
  ],
  exports: [TokenService, OtpService],
})
export class AuthModule {}
