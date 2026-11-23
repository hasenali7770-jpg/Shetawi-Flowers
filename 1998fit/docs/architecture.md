# Architecture (phase 0)

## Request path and tenant isolation

```
client ──Bearer JWT──▶ AuthGuard ─▶ ActorService.load(user)      memberships + active coach links (no cache)
                                  ─▶ RateLimitGuard (Redis)
         controller ─▶ ScopeService (resource → org/branch/member, 404 across tenants)
                    ─▶ PolicyService.can(actor, action, resource)  pure function, section 6
                    ─▶ TenantPrisma.tenant({orgId,userId}, tx => …)
                          ├─ org-scope extension: injects organizationId into every query on org-scoped models,
                          │   refuses writes with a foreign organizationId
                          └─ set_config('app.org_id' / 'app.user_id') → PostgreSQL RLS as role fit_app
                    ─▶ AuditService.record(tx, …) in the same transaction
```

Two connections:

| Connection | Role | Used by |
|---|---|---|
| `DATABASE_URL` | `fit_app` — RLS enforced, no access to OTP/refresh-token tables | every tenant request path |
| `DATABASE_SYSTEM_URL` | schema owner (prod: dedicated BYPASSRLS role) | migrations, auth, invite acceptance, actor loading, seed, jobs |

## Auth

Phone (Iraqi mobile, normalised to E.164) or email OTP → 6-digit CSPRNG code stored as HMAC-SHA256(pepper, target:code),
5-minute expiry, 5 attempts then 15-minute lock, 3 codes / 10 min per target (silent), 10 / hour per IP (429).
Access JWT HS256 15 min (iss/aud/sub/sid); opaque refresh tokens (SHA-256 at rest) rotated on every use; reuse of a
revoked token revokes the family. Staff roles only via single-use invites bound to the invited phone/email.

## Shared logic

`packages/core` (TypeScript, decimal.js) and `apps/mobile/lib/core` (Dart, exact `Rational`) implement the same
functions and load the same JSON vectors. Rounding: half away from zero, 2 dp for storage, integer for display,
totals from stored values rounded once.

## i18n

`packages/i18n/messages/*.json` (ICU) is the only source. `build.mjs` emits Flutter ARB + web JSON; `check.mjs` fails
CI on missing ar/en keys, unused keys, placeholder mismatches and incomplete Arabic plurals. ckb → ar fallback in all
apps; Flutter framework widgets get Arabic Material/Cupertino strings under ckb.
