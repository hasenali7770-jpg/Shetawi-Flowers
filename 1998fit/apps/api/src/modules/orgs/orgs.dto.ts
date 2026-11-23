import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min, ValidateIf } from 'class-validator';
import { IsLocalizedText, LocalizedTextDto } from '../../common/localized.dto';

export class CreateOrgDto {
  @ApiProperty({ type: LocalizedTextDto }) @IsLocalizedText() name: LocalizedTextDto;
  @ApiProperty({ example: 'iron-house' }) @Matches(/^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/) slug: string;
  @ApiProperty({ required: false, enum: ['ar', 'en', 'ckb'] }) @IsOptional() @IsIn(['ar', 'en', 'ckb']) defaultLocale?: 'ar' | 'en' | 'ckb';
  @ApiProperty({ required: false, description: 'Owner phone (Iraqi mobile) — this or ownerEmail' })
  @ValidateIf((o) => !o.ownerEmail) @IsString() ownerPhone?: string;
  @ApiProperty({ required: false }) @ValidateIf((o) => !o.ownerPhone) @IsString() ownerEmail?: string;
}

export class PatchOrgDto {
  @ApiProperty({ type: LocalizedTextDto, required: false }) @IsOptional() @IsLocalizedText() name?: LocalizedTextDto;
  @ApiProperty({ required: false, enum: ['ar', 'en', 'ckb'] }) @IsOptional() @IsIn(['ar', 'en', 'ckb']) defaultLocale?: 'ar' | 'en' | 'ckb';
}

export class CreateBranchDto {
  @ApiProperty({ type: LocalizedTextDto }) @IsLocalizedText() name: LocalizedTextDto;
  @ApiProperty({ example: 'Baghdad' }) @IsString() @Length(2, 80) city: string;
  @ApiProperty({ type: LocalizedTextDto, required: false }) @IsOptional() @IsLocalizedText() address?: LocalizedTextDto;
  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(0) @Max(1000) vvipSeatLimit?: number;
}

export class PatchBranchDto {
  @ApiProperty({ type: LocalizedTextDto, required: false }) @IsOptional() @IsLocalizedText() name?: LocalizedTextDto;
  @ApiProperty({ required: false }) @IsOptional() @IsString() @Length(2, 80) city?: string;
  @ApiProperty({ type: LocalizedTextDto, required: false }) @IsOptional() @IsLocalizedText() address?: LocalizedTextDto;
  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(0) @Max(1000) vvipSeatLimit?: number;
}
