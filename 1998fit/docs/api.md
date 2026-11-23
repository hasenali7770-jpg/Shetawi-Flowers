# API (phase 0)

Base path `/v1`. OpenAPI: `packages/api-client/openapi.json` (regenerate with `pnpm --filter @1998fit/api openapi`),
Swagger UI at `/v1/docs` outside production. Errors are RFC 9457 `application/problem+json` with a stable `code`
and a title localized from `Accept-Language` (ar → en fallback).

| Method | Path | Who |
|---|---|---|
| POST | /auth/otp/request · /auth/otp/verify · /auth/refresh · /auth/logout | public (10/min/IP) |
| GET/PATCH | /me | signed in (PATCH blocks under-18 birth dates) |
| GET | /orgs | own organizations |
| POST | /orgs | PLATFORM_ADMIN (creates org + OWNER invite) |
| GET/PATCH | /orgs/{id} | any member / OWNER |
| GET/POST | /orgs/{id}/branches | any member / OWNER |
| PATCH | /branches/{id} | OWNER, MANAGER of branch |
| GET | /branches/{id}/staff · /branches/{id}/members | staff.read / member.basic.read |
| POST | /invites · /invites/{token}/accept | per invite matrix / invited phone or email |
| GET/POST | /members/{id}/assignments?organizationId= | assignment.read / assignment.create |
| POST | /assignments/{id}/end · /coverage-grants | MANAGER, HEAD_COACH, RECEPTION, OWNER (scoped) |
| GET | /health | public |

List endpoints use `?cursor=&limit=` (max 100) and return `{ items, nextCursor }`.
