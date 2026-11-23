import { ApiProperty } from '@nestjs/swagger';
import { LocalizedText } from '@1998fit/core';
import { registerDecorator, ValidationOptions } from 'class-validator';

export class LocalizedTextDto {
  @ApiProperty() ar: string;
  @ApiProperty({ nullable: true, required: false }) en?: string | null;
  @ApiProperty({ nullable: true, required: false }) ckb?: string | null;
}

/** Validates a property against the shared Zod LocalizedText schema (packages/core). */
export function IsLocalizedText(opts?: ValidationOptions) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'isLocalizedText',
      target: object.constructor,
      propertyName,
      options: { message: `${propertyName} must be { ar: string, en?: string|null, ckb?: string|null }`, ...opts },
      validator: { validate: (v: unknown) => LocalizedText.safeParse(v).success },
    });
}

export const toLocalized = (v: unknown) => LocalizedText.parse(v);
