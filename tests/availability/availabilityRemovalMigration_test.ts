/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("availability removal migrations preserve creator ownership and admin approval", async () => {
  const [adminNotice, approval, decision] = await Promise.all([
    Deno.readTextFile(new URL("../../supabase/migrations/20261125140000_gms_admin_availability_notifications.sql", import.meta.url)),
    Deno.readTextFile(new URL("../../supabase/migrations/20261125150000_gms_availability_creator_and_removal_approval.sql", import.meta.url)),
    Deno.readTextFile(new URL("../../supabase/migrations/20261125170000_gms_availability_removal_decision_notifications.sql", import.meta.url)),
  ]);
  assert(adminNotice.includes("AFTER INSERT OR UPDATE OF servant_id, service_date, status, notes"), "Availability changes must notify administrators.");
  assert(adminNotice.includes("p.role = 'admin'"), "Notifications must target administrator profiles.");
  assert(approval.includes("ADD COLUMN IF NOT EXISTS created_by"), "Creator tracking must be additive and repeat-safe.");
  assert(approval.includes("NEW.created_by := auth.uid()"), "New records must retain their authenticated creator.");
  assert(approval.includes("OLD.created_by IS DISTINCT FROM auth.uid()"), "Servants must not edit administrator-created records.");
  assert(approval.includes("CREATE TABLE IF NOT EXISTS public.availability_removal_requests"), "Removal requests must have persistent workflow state.");
  assert(approval.includes("request_availability_removal"), "Servants must be able to request removal.");
  assert(approval.includes("admin_review_availability_removal"), "Administrators must review removal requests.");
  assert(approval.includes("IF p_approve THEN") && approval.includes("DELETE FROM public.servant_availability"), "Only approved requests may delete the source record.");
  assert(approval.includes("REVOKE INSERT, UPDATE, DELETE ON public.availability_removal_requests FROM anon, authenticated"), "Clients must not mutate approval records directly.");
  assert(decision.includes("AFTER UPDATE OF status ON public.availability_removal_requests"), "Decision notifications must follow review.");
  assert(decision.includes("NEW.requested_by"), "Decision notification must go to the requesting servant.");
  assert(decision.includes("OLD.status = 'pending'"), "Only pending-to-decision transitions should notify.");
});


Deno.test("authenticated availability inserts cannot spoof created_by", async () => {
  const migration = await Deno.readTextFile(new URL(
    "../../supabase/migrations/20261125180000_gms_enforce_availability_creator_identity.sql",
    import.meta.url,
  ));
  assert(migration.includes("IF TG_OP = 'INSERT'"), "Creator enforcement must run on inserts.");
  assert(migration.includes("IF auth.uid() IS NOT NULL THEN"), "System inserts without a JWT subject must remain supported.");
  assert(migration.includes("NEW.created_by := auth.uid()"), "Authenticated inserts must override a client-supplied creator UUID.");
  assert(migration.includes("OLD.created_by IS DISTINCT FROM auth.uid()"), "Servants must remain blocked from editing administrator-created records.");
  assert(migration.includes("NEW.created_by := OLD.created_by"), "Creator identity must remain immutable on updates.");
  assert(migration.includes("p.role = 'admin'"), "Administrator update permission must remain intact.");
});
