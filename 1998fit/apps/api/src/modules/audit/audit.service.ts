import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Tx } from '../prisma/prisma.service';

export interface AuditEntry {
  organizationId: string | null;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
}

/** Writes an AuditLog row inside the caller's transaction, so the audit and the change commit together. */
@Injectable()
export class AuditService {
  private readonly log = new Logger('Audit');
  async record(tx: Tx | Prisma.TransactionClient, e: AuditEntry) {
    await tx.auditLog.create({
      data: {
        organizationId: e.organizationId,
        actorId: e.actorId,
        action: e.action,
        resourceType: e.resourceType,
        resourceId: e.resourceId,
        before: e.before === undefined ? undefined : (e.before as Prisma.InputJsonValue),
        after: e.after === undefined ? undefined : (e.after as Prisma.InputJsonValue),
        ip: e.ip,
      },
    });
    this.log.log({ action: e.action, resourceType: e.resourceType, resourceId: e.resourceId, actorId: e.actorId });
  }
}
