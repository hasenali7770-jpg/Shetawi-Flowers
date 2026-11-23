import { Injectable } from '@nestjs/common';
import { notFound } from '../../common/errors';
import { SystemPrisma } from '../prisma/prisma.service';
import type { Actor, Resource } from './policy';
import { PolicyService } from './policy.service';
import type { Action } from './policy';

/**
 * Resolves the authorization scope (org / branch / member) of a resource from the DB, so controllers can ask the
 * policy *before* touching tenant data. Unknown resources and resources in orgs the actor does not belong to
 * both yield 404 — existence is not leaked across tenants.
 */
@Injectable()
export class ScopeService {
  constructor(
    private readonly db: SystemPrisma,
    private readonly policy: PolicyService,
  ) {}

  async branch(actor: Actor, branchId: string): Promise<Resource> {
    const b = await this.db.branch.findFirst({ where: { id: branchId, deletedAt: null }, select: { organizationId: true } });
    if (!b || !this.policy.isInOrg(actor, b.organizationId)) throw notFound();
    return { organizationId: b.organizationId, branchId };
  }

  org(actor: Actor, organizationId: string): Resource {
    if (!this.policy.isInOrg(actor, organizationId)) throw notFound();
    return { organizationId };
  }

  /** One resource per branch the member belongs to in this org (a member may train in several branches). */
  async member(actor: Actor, organizationId: string, memberId: string): Promise<Resource[]> {
    if (!this.policy.isInOrg(actor, organizationId)) throw notFound();
    const m = await this.db.membership.findFirst({
      where: { userId: memberId, organizationId, role: 'MEMBER', active: true, deletedAt: null },
      select: { branchIds: true },
    });
    if (!m) throw notFound();
    return m.branchIds.length
      ? m.branchIds.map((branchId) => ({ organizationId, branchId, memberId }))
      : [{ organizationId, memberId }];
  }

  /** Allowed if the action is permitted on ANY of the resources. */
  assertAny(actor: Actor, action: Action, resources: Resource[]) {
    if (!resources.some((r) => this.policy.can(actor, action, r))) this.policy.assert(actor, action, resources[0]);
  }
}
