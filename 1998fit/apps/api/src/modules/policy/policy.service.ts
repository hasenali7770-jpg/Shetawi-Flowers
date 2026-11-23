import { Injectable } from '@nestjs/common';
import type { Role } from '@1998fit/core';
import { forbidden } from '../../common/errors';
import { can, canInvite, type Action, type Actor, type Resource } from './policy';

/** Thin injectable wrapper so every service method calls the same pure policy. */
@Injectable()
export class PolicyService {
  can(actor: Actor, action: Action, resource?: Resource): boolean {
    return can(actor, action, resource);
  }
  /** Throws 403 problem+json when denied. */
  assert(actor: Actor, action: Action, resource?: Resource): void {
    if (!can(actor, action, resource)) throw forbidden();
  }
  canInvite(actor: Actor, organizationId: string, role: Role, branchIds: string[]) {
    return canInvite(actor, organizationId, role, branchIds);
  }
  /** True if the actor has any active membership in the org (used to hide existence of other orgs → 404). */
  isInOrg(actor: Actor, organizationId: string) {
    return actor.memberships.some((m) => m.active && m.organizationId === organizationId);
  }
}
