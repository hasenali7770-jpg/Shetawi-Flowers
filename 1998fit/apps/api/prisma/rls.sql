-- 1998 FIT — Row-Level Security (section 2: "second wall" behind the service-layer checks).
-- Source of truth: apps/api/prisma/rls.sql. Applied verbatim by migration 0002_rls (CI checks they match).
--
-- Model:
--   * The API's request path connects as role fit_app (no BYPASSRLS). Every tenant transaction sets
--       set_config('app.org_id', <org uuid>, true) and set_config('app.user_id', <user uuid>, true).
--   * Unset settings resolve to NULL, so a query outside a tenant context sees zero org-scoped rows (default deny).
--   * Auth, seeding and background jobs use the schema owner connection (DATABASE_SYSTEM_URL), which is not
--     subject to these policies. In production use a dedicated BYPASSRLS role for that, not a superuser.
--   * Member-owned tables without organizationId (sessions, meal logs, measurements …) are protected by the
--     service layer in phase 0; assignment-aware policies arrive with those modules (see phase-0 report).

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'fit_app') THEN
    CREATE ROLE fit_app NOLOGIN; -- ops grants LOGIN + password out of band
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION app_current_org() RETURNS text
  LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.org_id', true), '') $$;
CREATE OR REPLACE FUNCTION app_current_user() RETURNS text
  LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.user_id', true), '') $$;

GRANT USAGE ON SCHEMA public TO fit_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO fit_app;
GRANT EXECUTE ON FUNCTION app_current_org(), app_current_user() TO fit_app;
-- Least privilege: credentials and migrations are never reachable from the tenant connection.
REVOKE ALL ON "OtpChallenge", "RefreshToken", "_prisma_migrations" FROM fit_app;

-- ── Organization: visible if it is the current org or the user holds an active membership in it.
ALTER TABLE "Organization" ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_select ON "Organization" FOR SELECT TO fit_app
  USING (id = app_current_org() OR EXISTS (
    SELECT 1 FROM "Membership" m
    WHERE m."organizationId" = "Organization".id AND m."userId" = app_current_user()
      AND m.active AND m."deletedAt" IS NULL));
CREATE POLICY org_update ON "Organization" FOR UPDATE TO fit_app
  USING (id = app_current_org()) WITH CHECK (id = app_current_org());

-- ── Membership: rows of the current org, plus the caller's own memberships in any org (read only).
ALTER TABLE "Membership" ENABLE ROW LEVEL SECURITY;
CREATE POLICY membership_select ON "Membership" FOR SELECT TO fit_app
  USING ("organizationId" = app_current_org() OR "userId" = app_current_user());
CREATE POLICY membership_write ON "Membership" FOR INSERT TO fit_app WITH CHECK ("organizationId" = app_current_org());
CREATE POLICY membership_update ON "Membership" FOR UPDATE TO fit_app
  USING ("organizationId" = app_current_org()) WITH CHECK ("organizationId" = app_current_org());
CREATE POLICY membership_delete ON "Membership" FOR DELETE TO fit_app USING ("organizationId" = app_current_org());

-- ── Tables with a NOT NULL organizationId: strict tenant isolation.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['Branch','Invite','CoachAssignment','CoverageGrant','Subscription','Equipment',
                           'Program','MealPlan','Conversation','Challenge','Payment']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I FOR ALL TO fit_app
                      USING ("organizationId" = app_current_org())
                      WITH CHECK ("organizationId" = app_current_org())', t);
  END LOOP;
END
$$;

-- ── Global-or-tenant catalogs: global rows (organizationId IS NULL) are readable by everyone,
--    but only the system connection may write them.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['Exercise','Food','Media']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY catalog_select ON %I FOR SELECT TO fit_app
                      USING ("organizationId" IS NULL OR "organizationId" = app_current_org())', t);
    EXECUTE format('CREATE POLICY catalog_insert ON %I FOR INSERT TO fit_app
                      WITH CHECK ("organizationId" = app_current_org())', t);
    EXECUTE format('CREATE POLICY catalog_update ON %I FOR UPDATE TO fit_app
                      USING ("organizationId" = app_current_org()) WITH CHECK ("organizationId" = app_current_org())', t);
    EXECUTE format('CREATE POLICY catalog_delete ON %I FOR DELETE TO fit_app
                      USING ("organizationId" = app_current_org())', t);
  END LOOP;
END
$$;

-- ── Audit log: append from any context; read only within the current org.
ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_select ON "AuditLog" FOR SELECT TO fit_app USING ("organizationId" = app_current_org());
CREATE POLICY audit_insert ON "AuditLog" FOR INSERT TO fit_app
  WITH CHECK ("organizationId" IS NULL OR "organizationId" = app_current_org());
REVOKE UPDATE, DELETE ON "AuditLog" FROM fit_app;

-- ── Child tables inherit visibility from their (RLS-protected) parent.
ALTER TABLE "EquipmentMaintenance" ENABLE ROW LEVEL SECURITY;
CREATE POLICY via_parent ON "EquipmentMaintenance" FOR ALL TO fit_app
  USING (EXISTS (SELECT 1 FROM "Equipment" p WHERE p.id = "equipmentId"))
  WITH CHECK (EXISTS (SELECT 1 FROM "Equipment" p WHERE p.id = "equipmentId"));

ALTER TABLE "ProgramVersion" ENABLE ROW LEVEL SECURITY;
CREATE POLICY via_parent ON "ProgramVersion" FOR ALL TO fit_app
  USING (EXISTS (SELECT 1 FROM "Program" p WHERE p.id = "programId"))
  WITH CHECK (EXISTS (SELECT 1 FROM "Program" p WHERE p.id = "programId"));

ALTER TABLE "ProgramDay" ENABLE ROW LEVEL SECURITY;
CREATE POLICY via_parent ON "ProgramDay" FOR ALL TO fit_app
  USING (EXISTS (SELECT 1 FROM "ProgramVersion" p WHERE p.id = "versionId"))
  WITH CHECK (EXISTS (SELECT 1 FROM "ProgramVersion" p WHERE p.id = "versionId"));

ALTER TABLE "ProgramItem" ENABLE ROW LEVEL SECURITY;
CREATE POLICY via_parent ON "ProgramItem" FOR ALL TO fit_app
  USING (EXISTS (SELECT 1 FROM "ProgramDay" p WHERE p.id = "dayId"))
  WITH CHECK (EXISTS (SELECT 1 FROM "ProgramDay" p WHERE p.id = "dayId"));

ALTER TABLE "MealPlanAssignment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY via_parent ON "MealPlanAssignment" FOR ALL TO fit_app
  USING (EXISTS (SELECT 1 FROM "MealPlan" p WHERE p.id = "mealPlanId"))
  WITH CHECK (EXISTS (SELECT 1 FROM "MealPlan" p WHERE p.id = "mealPlanId"));
