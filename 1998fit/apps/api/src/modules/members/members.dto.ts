import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsISO8601, IsOptional, IsUUID } from 'class-validator';

export class OrgQuery {
  @ApiProperty() @IsUUID() organizationId: string;
}

export class CreateAssignmentDto {
  @ApiProperty() @IsUUID() organizationId: string;
  @ApiProperty() @IsUUID() branchId: string;
  @ApiProperty() @IsUUID() coachId: string;
  @ApiProperty({ enum: ['TRAINING', 'NUTRITION'], required: false }) @IsOptional() @IsIn(['TRAINING', 'NUTRITION']) kind?: 'TRAINING' | 'NUTRITION';
  @ApiProperty({ required: false }) @IsOptional() @IsISO8601() startsAt?: string;
}

export class CreateCoverageGrantDto {
  @ApiProperty() @IsUUID() organizationId: string;
  @ApiProperty() @IsUUID() fromCoachId: string;
  @ApiProperty() @IsUUID() toCoachId: string;
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMinSize(1) @ArrayMaxSize(200) @IsUUID('all', { each: true }) memberIds: string[];
  @ApiProperty({ description: 'ISO timestamp, at most 30 days ahead' }) @IsISO8601() expiresAt: string;
}
