import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsIn, IsString, IsUUID, ValidateIf } from 'class-validator';

export const INVITE_ROLES = ['OWNER', 'MANAGER', 'HEAD_COACH', 'COACH', 'NUTRITIONIST', 'RECEPTION', 'MEMBER'] as const;

export class CreateInviteDto {
  @ApiProperty() @IsUUID() organizationId: string;
  @ApiProperty({ enum: INVITE_ROLES }) @IsIn(INVITE_ROLES) role: (typeof INVITE_ROLES)[number];
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(50) @IsUUID('all', { each: true }) branchIds: string[];
  @ApiProperty({ required: false }) @ValidateIf((o) => !o.email) @IsString() phone?: string;
  @ApiProperty({ required: false }) @ValidateIf((o) => !o.phone) @IsString() email?: string;
}
