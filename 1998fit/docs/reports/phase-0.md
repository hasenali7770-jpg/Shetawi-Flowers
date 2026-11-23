# Phase 0 — Foundation: report

**Status: done. All tests, lint and type checks pass.** Stopping here as instructed; Phase 1 has not been started.

## What was built

| Area | Delivered |
|---|---|
| Monorepo | pnpm workspaces + Turborepo (`apps/api`, `apps/web`, `apps/mobile`, `packages/{core,i18n,brand,api-client}`), pinned versions, lockfile |
| Local stack | `infra/docker-compose.yml`: postgres 16, redis 7, MinIO (`public-media`, `private-media` buckets), mailhog, api, web. The fake SMS provider is built into the API and prints codes to its log. Verified with a real `docker compose up`: health OK, phone + email OTP sign-in through the web container, seed imported |
| CI | `.github/workflows/1998fit-ci.yml`: generated-file staleness checks, i18n gate, lint, typecheck, unit tests, API e2e (Testcontainers), build, `pnpm audit`, Flutter analyze/test + debug APK, Docker image builds |
| Design system | `packages/brand/tokens.json` → generated Tailwind v4 `@theme` + Flutter `tokens.g.dart`, plus a Material 3 `AppTheme` (dark default, light, VVIP gold). Contrast checker for every text/background pair. "98" monogram as SVG (logo, 3 app icons, splash) and drawn natively in Flutter. OFL fonts embedded (IBM Plex Sans Arabic, Noto Sans Arabic, Readex Pro) |
| i18n | ICU catalogs ar/en/ckb (62 keys) → ARB + web JSON. CI gate: missing ar/en keys, unused keys, placeholder mismatch, all 6 Arabic plural categories. ckb → ar fallback on web and mobile; Flutter ckb delegates reuse the Arabic framework strings with RTL |
| packages/core | Section 11 in TypeScript (decimal.js): calorie target, adaptive weekly adjustment, food/recipe/portion arithmetic, e1RM, tonnage, weight/dumbbell rounding, deload, session duration, timers. Also the Iraqi phone, YouTube URL and rep-string parsers, Arabic/Kurdish search normaliser, `LocalizedText` (Zod), and locale resolution |
| Dart port | `apps/mobile/lib/core` (exact `Rational` arithmetic) passes **the same** JSON vectors |
| Data model | Full section-7 Prisma schema: 53 tables, relations, back-relations, indexes, timestamps and soft delete on every table. Migration `0001_init` adds a partial unique index for global exercise keys |
| RLS | `prisma/rls.sql` = migration `0002_rls`. Strict tenant isolation on org-scoped tables, global-or-tenant catalogs, append-only audit log, child tables via parent. The `fit_app` role cannot read OTP or refresh-token tables |
| Auth | Phone/email OTP with throttling, lockout and HMAC storage; JWT access tokens; refresh-token rotation with reuse detection; logout and logout-everywhere; adults-only birth-date check |
| Orgs & staff | Orgs (platform admin creates them), branches, invites (single use, bound to phone/email, branch-scoped), memberships, staff and member lists, coach assignments, ending assignments, coverage grants; audit log on every privileged write |
| Policy | Pure `can(actor, action, resource)` + `canInvite`, `ScopeService` (cross-tenant → 404), org-scope Prisma extension (service-layer wall) |
| Seed | `prisma/seed.ts`, idempotent (deterministic ids). Catalog in all environments; the demo org, Baghdad branch, owner, head coach, 2 coaches, 10 members (+964 700 000 00xx), M-01…M-20 and C1–C3 with assignments outside production only. All foods import as `SEED_UNVERIFIED` |
| Web shell | Language switcher (instant RTL/LTR), dark/light theme, offline banner, phone/email OTP sign-in, memberships view |
| Mobile shell | Language picker on first launch (persisted), 5-tab bottom nav, approx badge, offline banner, text scale clamped at 130% |

## How to run

See the [README](../../README.md). Short version:

```bash
pnpm stack:up
```

Then open http://localhost:8080 and sign in as the demo owner `07000000001`; the code appears in `docker compose -f infra/docker-compose.yml logs api`.

## Test results (final run)

| Suite | Result |
|---|---|
| `packages/core` (vitest): section-11 vectors + parsers + every seed rep string | **127 / 127** |
| Dart (`flutter test`): the same vectors (111) + app/widget tests (16) | **127 / 127** |
| API unit: policy matrix (8 roles × 6 scopes × 31 actions = 1,488 cases), spot checks, invite matrix, env/crypto/age | **1,530 / 1,530** |
| API e2e (real Postgres 16 + Redis, both Testcontainers and local servers): auth, authz/tenant isolation, raw-SQL RLS, seed | **35 / 35** |
| Web (vitest + Testing Library): i18n/direction/plurals, sign-in | **9 / 9** |
| Token contrast (11 pairs ≥ 4.5:1), generated-file staleness, RLS migration sync, i18n gate | pass |
| `pnpm lint`, `pnpm typecheck`, `pnpm build`, `flutter analyze` | clean |
| `pnpm audit --prod --audit-level high` | no known vulnerabilities |

Authorization denials covered end to end: another org (404 on read, write and branch create), another branch (403),
another coach's member (403), member reading another member (403), members/coaches/reception inviting staff (403),
manager inviting into another branch or a manager (403), invite used by the wrong phone (403) or twice (410), coverage
grant granting and expiring access, ending an assignment revoking access on the next request, and raw SQL with a
wrong or missing `app.org_id` returning zero rows.

## Decisions

| # | Decision |
|---|---|
| D-01 | The only repository available is `Shetawi-Flowers`, so the monorepo lives in `1998fit/`, matching the layout in section 4. The existing `IMG_8942.PNG` is untouched. The CI workflow sits at the repo root (the only place GitHub reads workflows) and runs inside `1998fit/` |
| D-02 | **Vector 11.1 #2 carbs:** the table says 236, but (1810 − 432 − 432)/4 = 236.5 → **237** under the spec's own rule (half away from zero; 11.2(a) uses round(242.5) = 243). The vector file uses 237 with a note. Needs confirmation |
| D-03 | Session duration uses the 11.4 formula; 9.2's shorter formula differs, and 11 is the spec |
| D-04 | Two DB connections: the tenant path uses role `fit_app` (RLS enforced); auth, actor loading, invite acceptance, seed and jobs use the owner connection. Production should use a dedicated BYPASSRLS role for the latter |
| D-05 | RLS covers org-scoped tables, catalogs, the audit log and child tables. Member-owned tables without `organizationId` (sessions, meal logs, measurements…) and `User` are service-layer only for now; assignment-aware policies arrive with those modules |
| D-06 | OWNER, MANAGER and RECEPTION are denied individual training and nutrition data as well as health data (the safest reading of sections 1, 2 and 9.14) |
| D-07 | Additive schema fields: `ProgramItem.perSide` (for "10 لكل رجل") and `Invite.acceptedById`; extra indexes. Required field names and types are unchanged |
| D-08 | PLATFORM_ADMIN is a membership in a platform org. Only platform admins create orgs (creating an org must not make a member staff by themselves), and there is no API to become one |
| D-09 | DTO validation runs before authorization (Nest default). Cross-tenant ids still return 404, so nothing leaks |
| D-10 | Auth rate limits are configurable only outside production (env validation refuses overrides in production). The fixture-heavy e2e suite raises them; `auth.e2e-spec` tests the real limits |
| D-11 | `i18next-icu` silently does nothing with i18next 25, so it is replaced by a ~30-line `intl-messageformat` adapter (section 0: no dependency for ~20 lines) |
| D-12 | Flutter 3.50 moved localizations into `material_ui`/`cupertino_ui`, and gen-l10n's delegate list is stale. The app uses `appLocalizationsDelegates`; generated l10n files are committed and excluded from analysis |
| D-13 | MinIO's official images are gone from Docker Hub (quay.io is unreachable here), so compose uses `bitnamilegacy/minio:2025.4.22`, which also creates the buckets |
| D-14 | Dockerfiles accept an optional BuildKit secret `extra_ca` for TLS-intercepting proxies (no-op otherwise). The Prisma CLI is a runtime dependency so the image never fetches an unpinned Prisma via `npx`; engine target pinned to `debian-openssl-3.0.x` |
| D-15 | Maintained, well-known majors rather than the newest: Prisma 6.19, NestJS 11, TypeScript 5.9, Vite 7, Zod 4.6 (upgraded from 3 for an advisory), nodemailer 10 (advisory). `effect`/`deepmerge-ts` patched via pnpm overrides |
| D-16 | Web keeps both tokens in memory in phase 0. The httpOnly SameSite=Strict refresh-cookie endpoint is a Phase 1 item |
| D-17 | Seed ids are deterministic UUIDv5 so the seed is idempotent; runtime ids are UUIDv7 |
| D-18 | Exercise classification (muscles from the section-12 taxonomy, difficulty, compound/isolation, equipment types) was authored for the 47 seed exercises in `prisma/exercise-meta.ts`. It is not nutrition data, but a head coach should review it |
| D-19 | Program goal/level/weeks/days come from each seed subtitle. Deload weeks: C1 week 8 ("الأسبوع 8 خفيف"), C2/C3 weeks 5 and 10. Audience/split/intensity text is stored in `ProgramVersion.notes` |
| D-20 | Search normaliser also maps Kurdish ە and ھ → ه, ی → ي, ک → ك, and Arabic-Indic digits → Western |
| D-21 | Adaptive 11.2: "two consecutive checks" applies to the slow/drift rules; the too-fast rules apply immediately. Added vectors: 14-day rule, floor clamp, carbs-then-fat with a 0.6 g/kg minimum, and "a specialist goal already below the floor is never cut" |
| D-22 | Sand text on ember fails contrast (2.7:1), so primary buttons use ink on ember (6.0:1) |
| D-23 | OTP: per-target throttle and lock skip sending silently (identical 202, no enumeration); the per-IP limit returns 429 |
| D-24 | Demo equipment names are placeholders; real inventory comes from each gym |
| D-25 | Phone numbers and the brand inside RTL text are wrapped in LTR isolates (found and fixed through screenshots) |

## Known gaps (owner: the phase listed)

- Domain modules from Phase 1 onward are not started (equipment, media, programs, sessions, nutrition…). The "manager reading health data → 403" rule is proven by the policy matrix; its e2e test lands with the first health endpoint (Phase 2 readiness).
- RLS for member-owned tables (D-05): Phases 2–3.
- No authz cache: actors are reloaded from the DB on every request, which is correct but costs queries. Redis cache with TTL ≤ 60 s planned for Phase 2.
- Web refresh-token cookie (D-16): Phase 1. Typed `api-client` generation from `openapi.json`: Phase 1.
- Golden tests, PDF glyph coverage, axe, k6: Phases 1 and 6. Inter (Latin fallback) is not embedded yet.
- Android/iOS builds were not run in this environment (no Android SDK). CI builds a debug APK; first real-device run is in Phase 2.
- Prisma warns that `package.json#prisma` is deprecated (move to `prisma.config.ts` before any Prisma 7 upgrade).
- In this sandbox, Docker builds needed `--network host` plus the CA secret. Normal machines and GitHub Actions do not.

## TODO(human)

1. Confirm the D-02 correction (11.1 vector #2 carbs = 237).
2. Native Sorani reviewer for all 62 ckb strings (catalog marked `_status: draft`) and later for exercise/food names (ckb null in seed).
3. Head coach review of the exercise classification (D-18).
4. Licensed nutritionist to verify all 27 foods (all currently `SEED_UNVERIFIED`).
5. Trademark/name check for "1998 FIT" in Iraq, the `1998fit.iq` domain and store names.
6. SMS provider for Iraqi numbers + sender ID (the fake SMS provider is refused in production by config validation).
7. Club media: photos and unlisted YouTube videos per machine and exercise.
8. Merchant accounts and API docs for ZainCash / FIB / Qi Card (Phase 7).
9. Google Play / Apple developer accounts; signing keys in a secret manager.
10. Lawyer review of privacy policy and terms.
11. Final IQD prices per tier and VVIP seat limits per branch.
12. Pilot gym agreement (1 gym, 3 coaches, 20–30 members, 8 weeks).
13. Production DB roles: create `fit_app` (LOGIN, secret password) and a BYPASSRLS system role; set `DATABASE_URL` / `DATABASE_SYSTEM_URL`.
14. Put the master prompt in the repo as `1998fit/BUILD_PROMPT.md` so future phases (and other agents) read the same spec.
