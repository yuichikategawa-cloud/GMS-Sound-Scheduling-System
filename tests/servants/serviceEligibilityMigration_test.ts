/// <reference lib="deno.ns" />

const migration = Deno.readTextFileSync(
  "supabase/migrations/20261224134234_gms_servant_location_role_service_eligibility.sql",
);

function assertIncludes(source: string, fragment: string, description: string): void {
  if (!source.includes(fragment)) {
    throw new Error("Service eligibility migration is missing " + description + ": " + fragment);
  }
}

Deno.test("service eligibility migration creates an exact servant/church/role allow-list table", () => {
  assertIncludes(migration, "CREATE TABLE IF NOT EXISTS public.servant_location_role_service_eligibility", "the rule table");
  assertIncludes(migration, "PRIMARY KEY (servant_id, location_id, role)", "the composite uniqueness boundary");
  assertIncludes(migration, "allowed_service_names text[] NOT NULL DEFAULT ARRAY[]::text[]", "the exact service allow-list");
  assertIncludes(migration, "CHECK (array_position(allowed_service_names, NULL) IS NULL)", "the non-null service-name constraint");
});

Deno.test("service eligibility migration restricts writes to the admin RPC and allows authenticated reads", () => {
  assertIncludes(migration, "ALTER TABLE public.servant_location_role_service_eligibility ENABLE ROW LEVEL SECURITY", "RLS");
  assertIncludes(migration, "GRANT SELECT ON public.servant_location_role_service_eligibility TO authenticated", "authenticated reads");
  assertIncludes(migration, "IF NOT public.is_admin() THEN", "the administrator guard");
  assertIncludes(migration, "SECURITY DEFINER", "the guarded private implementation");
  assertIncludes(migration, "REVOKE ALL ON FUNCTION gms_internal.admin_set_servant_location_role_service_eligibility(uuid,jsonb)", "private RPC revocation");
  assertIncludes(migration, "GRANT EXECUTE ON FUNCTION public.admin_set_servant_location_role_service_eligibility(uuid,jsonb) TO authenticated", "the public invoker wrapper grant");
});

Deno.test("service eligibility edits and plan application use a consistent table lock order", () => {
  const editTableLock = migration.indexOf(
    "LOCK TABLE public.servant_location_role_service_eligibility IN ROW EXCLUSIVE MODE;",
  );
  const editServantLock = migration.indexOf(
    "PERFORM 1 FROM public.servants WHERE id = p_servant_id FOR UPDATE;",
  );
  const applyTableLock = migration.indexOf(
    "LOCK TABLE public.servant_location_role_service_eligibility IN SHARE MODE;",
  );
  if (editTableLock < 0 || editServantLock < 0 || editTableLock > editServantLock || applyTableLock < 0) {
    throw new Error("Service eligibility edit/apply locking must acquire the eligibility table before servant row locks.");
  }
});

Deno.test("monthly plan enforcement permits only an explicit assignment-scoped service override", () => {
  assertIncludes(migration, "pg_catalog.pg_get_functiondef(v_oid)", "the live private RPC preservation");
  assertIncludes(migration, "service_eligibility_override boolean NOT NULL DEFAULT false", "the default-deny override field");
  assertIncludes(migration, "COALESCE(item.service_eligibility_override, false)", "the false default for omitted payload flags");
  assertIncludes(migration, "f.source = ''proposed''", "the proposed-assignment scope");
  assertIncludes(migration, "AND NOT f.service_eligibility_override", "the explicit override condition");
  assertIncludes(migration, "AND NOT (f.service_name = ANY(e.allowed_service_names))", "the exact service allow-list check");
  assertIncludes(migration, "LOCK TABLE public.servant_location_role_service_eligibility IN SHARE MODE;", "the apply-time eligibility lock");
  assertIncludes(migration, "IF v_count <> 1 THEN RAISE EXCEPTION", "the fail-closed migration anchor checks");
});
