import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

export class OtpRequestDto {
  @ApiProperty({ enum: ['sms', 'email'] })
  @IsIn(['sms', 'email'])
  channel: 'sms' | 'email';

  @ApiProperty({ example: '07701234567' })
  @IsString()
  @Length(3, 254)
  target: string;
}

export class OtpVerifyDto {
  @ApiProperty({ example: '+9647701234567' })
  @IsString()
  @Length(3, 254)
  target: string;

  @ApiProperty({ example: '123456' })
  @Matches(/^\d{6}$/)
  code: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  deviceName?: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString()
  @Length(20, 200)
  refreshToken: string;
}

export class LogoutDto extends RefreshDto {
  @ApiProperty({ required: false, description: 'Revoke every session of this user ("logout everywhere")' })
  @IsOptional()
  @IsIn([true, false])
  everywhere?: boolean;
}
