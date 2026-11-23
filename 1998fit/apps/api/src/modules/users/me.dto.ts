import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class PatchMeDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString() @Length(1, 80) displayName?: string;
  @ApiProperty({ required: false, enum: ['ar', 'en', 'ckb'] }) @IsOptional() @IsIn(['ar', 'en', 'ckb']) locale?: 'ar' | 'en' | 'ckb';
  @ApiProperty({ required: false, enum: ['metric'] }) @IsOptional() @IsIn(['metric']) units?: 'metric';
  @ApiProperty({ required: false, enum: ['western', 'arabic-indic'] }) @IsOptional() @IsIn(['western', 'arabic-indic']) digitStyle?: string;
  @ApiProperty({ required: false, enum: ['MALE', 'FEMALE'] }) @IsOptional() @IsIn(['MALE', 'FEMALE']) sex?: 'MALE' | 'FEMALE';
  @ApiProperty({ required: false, example: '1998-01-31' }) @IsOptional() @IsISO8601({ strict: true }) birthDate?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(100) @Max(250) heightCm?: number;
}
