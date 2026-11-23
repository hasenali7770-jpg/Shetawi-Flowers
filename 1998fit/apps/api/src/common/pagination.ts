import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

/** Cursor pagination (section 8): ?cursor=&limit= (max 100). Cursor = id of the last row (UUIDv7 ⇒ time-ordered). */
export class PageQuery {
  @ApiProperty({ required: false }) @IsOptional() @IsString() cursor?: string;
  @ApiProperty({ required: false, default: 50, maximum: 100 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}

export function pageArgs(q: PageQuery) {
  const take = q.limit ?? 50;
  return { take: take + 1, ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}), orderBy: { id: 'asc' as const } };
}

export function page<T extends { id: string }>(rows: T[], q: PageQuery) {
  const take = q.limit ?? 50;
  const items = rows.slice(0, take);
  return { items, nextCursor: rows.length > take ? items[items.length - 1]!.id : null };
}
