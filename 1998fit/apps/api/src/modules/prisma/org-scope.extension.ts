import { Prisma } from '@prisma/client';

/** Models whose rows carry a NOT NULL organizationId. Queries on them are auto-filtered to the tenant org. */
export const ORG_SCOPED_MODELS = new Set<string>([
  'Branch', 'Membership', 'Invite', 'CoachAssignment', 'CoverageGrant', 'Subscription', 'Equipment', 'Program',
  'MealPlan', 'Conversation', 'Challenge', 'Payment',
]);

const FILTER_OPS = new Set(['findMany', 'findFirst', 'findFirstOrThrow', 'count', 'aggregate', 'groupBy', 'updateMany', 'deleteMany']);
const UNIQUE_OPS = new Set(['findUnique', 'findUniqueOrThrow', 'update', 'delete']);

export class CrossTenantWriteError extends Error {}

function ensureOrg(data: Record<string, unknown> | undefined, orgId: string) {
  if (!data) return;
  if (data.organizationId !== undefined && data.organizationId !== orgId) {
    throw new CrossTenantWriteError(`organizationId ${String(data.organizationId)} does not match tenant ${orgId}`);
  }
  data.organizationId = orgId;
}

/**
 * Service-layer tenant wall (section 6): injects organizationId into every query on org-scoped models.
 * PostgreSQL RLS (prisma/rls.sql) is the second, independent wall.
 */
export function orgScope(orgId: string) {
  return Prisma.defineExtension({
    name: 'org-scope',
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!ORG_SCOPED_MODELS.has(model)) return query(args);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const a = (args ?? {}) as any;
          if (FILTER_OPS.has(operation)) a.where = { AND: [a.where ?? {}, { organizationId: orgId }] };
          else if (UNIQUE_OPS.has(operation)) a.where = { ...a.where, organizationId: orgId };
          else if (operation === 'create') ensureOrg(a.data, orgId);
          else if (operation === 'createMany' || operation === 'createManyAndReturn')
            for (const d of Array.isArray(a.data) ? a.data : [a.data]) ensureOrg(d, orgId);
          else if (operation === 'upsert') {
            a.where = { ...a.where, organizationId: orgId };
            ensureOrg(a.create, orgId);
          }
          if (a.data && (operation === 'update' || operation === 'updateMany') && a.data.organizationId !== undefined && a.data.organizationId !== orgId)
            throw new CrossTenantWriteError('cannot move rows to another organization');
          return query(a);
        },
      },
    },
  });
}
