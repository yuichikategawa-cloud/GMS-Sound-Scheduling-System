/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("servant Inbox provides category filters and paginates the filtered history", async () => {
  const source = await Deno.readTextFile(new URL("../../src/features/requests/components/ServantInbox.tsx", import.meta.url));
  for (const category of ['"assignment"','"swap"','"replacement"','"request"','"availability"','"other"']) {
    assert(source.includes(category), "Missing Inbox category " + category);
  }
  assert(source.includes("filteredItems.slice"), "Pagination must be applied after category filtering.");
  assert(source.includes("setHistoryPage(1)"), "Changing a category must reset pagination.");
});

Deno.test("availability overview prevents duplicate removal requests and shows their pending state", async () => {
  const source = await Deno.readTextFile(new URL("../../src/features/availability/components/AvailabilityWorkspace.tsx", import.meta.url));
  assert(source.includes('request.availability_id===record.id&&request.status==="pending"'),
    "Existing pending requests must be detected by availability record.");
  assert(source.includes("disabled={pending||removalBusy===record.id}"),
    "The request action must stay disabled after the first successful submission.");
  assert(source.includes('pending?"Removal requested":"Request removal"'),
    "The action must clearly show the pending state.");
});


Deno.test("availability removal RPC hardening preserves public invoker wrappers and private definer implementations", async () => {
  const migration = await Deno.readTextFile(new URL("../../supabase/migrations/20261214043447_availability_removal_security_definer_hardening.sql", import.meta.url));
  const required = [
    "CREATE OR REPLACE FUNCTION gms_internal.request_availability_removal",
    "CREATE OR REPLACE FUNCTION gms_internal.admin_review_availability_removal",
    "SECURITY DEFINER",
    "SET search_path TO pg_catalog",
    "PERFORM gms_internal.acquire_scheduling_write_mutex();",
    "CREATE OR REPLACE FUNCTION public.request_availability_removal",
    "CREATE OR REPLACE FUNCTION public.admin_review_availability_removal",
    "SECURITY INVOKER",
    "REVOKE ALL ON FUNCTION gms_internal.request_availability_removal(uuid)",
    "REVOKE ALL ON FUNCTION gms_internal.admin_review_availability_removal(uuid, boolean)",
    "GRANT EXECUTE ON FUNCTION gms_internal.request_availability_removal(uuid)",
    "GRANT EXECUTE ON FUNCTION gms_internal.admin_review_availability_removal(uuid, boolean)",
    "GRANT EXECUTE ON FUNCTION public.request_availability_removal(uuid)",
    "GRANT EXECUTE ON FUNCTION public.admin_review_availability_removal(uuid, boolean)",
    "NOTIFY pgrst, 'reload schema'",
  ];
  for (const fragment of required) {
    assert(migration.includes(fragment), "Availability-removal hardening migration is missing: " + fragment);
  }
});
