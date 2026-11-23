# 1998 FIT

Arabic-first gym platform for Iraq: member app (Flutter), coach + owner web app (React), API (NestJS + PostgreSQL).
Languages: العربية (default, RTL) · English · کوردی (Sorani, RTL).

> Status: **Phase 0 — Foundation** complete. See [`docs/reports/phase-0.md`](docs/reports/phase-0.md).

## Layout

```
apps/api        NestJS API — Prisma schema, migrations, RLS, auth (OTP), orgs/branches/invites, policy
apps/web        React + Vite coach/owner web app (Tailwind logical properties, react-i18next)
apps/mobile     Flutter member app (Riverpod, gen-l10n ARB, Dart port of packages/core calculations)
packages/core   Pure TS: calculations (section 11), validators, parsers + shared test-vectors/*.json
packages/i18n   Message catalogs ar/en/ckb (ICU) → generated ARB (Flutter) + JSON (web); CI gate
packages/brand  tokens.json → generated Tailwind theme + Flutter tokens; logo, icons, splash, fonts (OFL)
packages/api-client  openapi.json (typed client generated in phase 1)
infra/          docker-compose stack, Dockerfiles, Postgres init
seed/seed.json  Provided content (47 exercises, 3 programs, 27 foods)
```

## Run everything with Docker (one command)

```bash
pnpm stack:up
```

| What | URL |
|---|---|
| Web app | http://localhost:8080 |
| API + Swagger | http://localhost:3000/v1 · http://localhost:3000/v1/docs |
| Mailhog (email OTP) | http://localhost:8025 |
| MinIO console | http://localhost:9001 (minio / minio-dev-password) |

The API container runs migrations (incl. RLS) and the seed on boot. Phone OTP codes are printed by the fake SMS provider:

```bash
docker compose -f infra/docker-compose.yml logs -f api | grep "OTP for"
```

Demo accounts (dev/staging only): owner `07000000001`, head coach `07000000002`, coaches `07000000003`–`04`, members `07000000010`–`19`.

Behind a TLS-intercepting proxy, build images with an extra CA:
`docker build --secret id=extra_ca,src=/path/ca.pem -f infra/docker/api.Dockerfile .`

## Develop without Docker

Requirements: Node 22, pnpm 10, PostgreSQL 16, Redis 7, Flutter 3.50 (mobile).

```bash
pnpm install
cp apps/api/.env.example apps/api/.env          # then create roles/db, see infra/postgres/init.sql
pnpm --filter @1998fit/api prisma:migrate       # uses DATABASE_SYSTEM_URL
pnpm --filter @1998fit/api prisma:seed
pnpm --filter @1998fit/api build && pnpm --filter @1998fit/api start
pnpm --filter @1998fit/web dev                  # http://localhost:5173 (proxies /v1 → :3000)
cd apps/mobile && flutter run
```

## Checks (same as CI)

```bash
pnpm i18n:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm --filter @1998fit/api test:e2e             # Testcontainers; or set TEST_PG_ADMIN_URL + TEST_REDIS_URL
cd apps/mobile && flutter analyze && flutter test
```

Generated files are committed and checked for staleness in CI: `pnpm tokens:build`, `pnpm i18n:build`,
`flutter gen-l10n`. RLS lives in `apps/api/prisma/rls.sql` and must match the `*_rls` migrations.

## Key rules

- Every calculation is implemented once in `packages/core` and ported to Dart; both pass `packages/core/test-vectors/*.json`.
- Authorization is server-side (`PolicyService` + org-scope Prisma extension) with PostgreSQL RLS as a second wall.
- No hard-coded user-facing strings; ckb strings are a machine draft pending native review.
