/// <reference lib="deno.ns" />

const migration = await Deno.readTextFile(new URL(
  "../../supabase/migrations/20261126010341_gms_remove_legacy_single_assignment_grouped_swap_rpc.sql",
  import.meta.url,
));
const persistence = await Deno.readTextFile(new URL(
  "../../src/features/requests/services/requestPersistence.ts",
  import.meta.url,
));

Deno.test("legacy single-assignment grouped-swap overloads are removed with RESTRICT", () => {
  const publicDrop = "DROP FUNCTION IF EXISTS public.create_grouped_swap_offer(uuid, uuid, date, uuid, text) RESTRICT;";
  const privateDrop = "DROP FUNCTION IF EXISTS gms_internal.create_grouped_swap_offer(uuid, uuid, date, uuid, text) RESTRICT;";
  const publicAt = migration.indexOf(publicDrop);
  const privateAt = migration.indexOf(privateDrop);

  if (publicAt < 0 || privateAt <= publicAt) {
    throw new Error("The public legacy wrapper must be dropped before its private implementation.");
  }
  if (migration.toUpperCase().includes("CASCADE")) {
    throw new Error("Legacy RPC cleanup must never cascade into dependent objects.");
  }
  if (!migration.includes("NOTIFY pgrst, 'reload schema'")) {
    throw new Error("PostgREST must reload its schema cache after the overload is removed.");
  }
});

Deno.test("the supported multi-service grouped-swap RPC remains array-based", () => {
  if (!persistence.includes('client.rpc("create_grouped_swap_offer"')) {
    throw new Error("The current grouped-swap creation call is missing.");
  }
  if (!persistence.includes("p_source_assignment_ids: payload.sourceAssignmentIds")) {
    throw new Error("The current RPC must continue to send the complete source assignment ID array.");
  }
  if (migration.includes("DROP FUNCTION IF EXISTS public.create_grouped_swap_offer(uuid[], uuid, date, uuid, text)")) {
    throw new Error("The supported public array overload must not be dropped.");
  }
  if (migration.includes("DROP FUNCTION IF EXISTS gms_internal.create_grouped_swap_offer(uuid[], uuid, date, uuid, text)")) {
    throw new Error("The supported private array implementation must not be dropped.");
  }
});
