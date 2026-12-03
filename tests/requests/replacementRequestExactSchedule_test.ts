/// <reference lib="deno.ns" />

async function readRepoFile(path: string): Promise<string> {
  return Deno.readTextFile(new URL("../../" + path, import.meta.url));
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("replacement requests bind the clicked schedule to the requester's assignment block", async () => {
  const [actions, persistence, migration] = await Promise.all([
    readRepoFile("src/features/requests/hooks/useRequestActions.ts"),
    readRepoFile("src/features/requests/services/requestPersistence.ts"),
    readRepoFile("supabase/migrations/20261204100000_gms_replacement_request_exact_schedule_guard.sql"),
  ]);

  assert(actions.includes("scheduleId: schedule.id"),
    "The UI must send the exact schedule whose replacement button was clicked.");
  assert(persistence.includes("p_schedule_id: payload.scheduleId"),
    "The persistence boundary must forward the selected schedule ID to the database.");
  assert(migration.includes("selected.schedule_id = p_schedule_id"),
    "The database must verify that the clicked schedule is represented by one of the submitted assignments.");
  assert(migration.includes("selected.servant_id = v_requester_id"),
    "The database must verify that the selected assignment belongs to the signed-in servant.");
  assert(migration.includes("v_schedule.service_date IS DISTINCT FROM"),
    "The database must reject assignment groups spanning a different service date.");
  assert(migration.includes("v_schedule.location_id IS DISTINCT FROM"),
    "The database must reject assignment groups spanning a different church.");
  assert(migration.includes("serving_requests_guard_replacement_assignment"),
    "Admin approval must run the replacement assignment consistency guard.");
  assert(migration.includes("v_assignment.servant_id IS DISTINCT FROM NEW.requester_servant_id"),
    "Admin approval must reject an assignment that no longer belongs to the requester.");
  assert(migration.includes("v_schedule.id IS DISTINCT FROM NEW.schedule_id"),
    "Admin approval must reject a request whose schedule ID differs from the original assignment schedule.");
});
