const migration = await Deno.readTextFile("supabase/migrations/20261126090000_gms_grouped_cross_date_swap_offers.sql");

Deno.test("grouped swap offers are private to participants and administrators", () => {
  for (const fragment of [
    "ALTER TABLE public.grouped_swap_offers ENABLE ROW LEVEL SECURITY",
    "ALTER TABLE public.grouped_swap_offer_items ENABLE ROW LEVEL SECURITY",
    "public.is_admin()",
    "s.auth_user_id = (SELECT auth.uid())",
    "CREATE OR REPLACE FUNCTION public.respond_grouped_swap_offer",
  ]) {
    if (!migration.includes(fragment)) throw new Error(`Missing grouped offer security contract: ${fragment}`);
  }
});

Deno.test("recipient can accept a subset or decline without mutating assignments", () => {
  const respond = migration.slice(migration.indexOf("CREATE OR REPLACE FUNCTION public.respond_grouped_swap_offer"), migration.indexOf("CREATE OR REPLACE FUNCTION public.admin_execute_grouped_swap_offer"));
  for (const fragment of [
    "p_selected_assignment_ids uuid[]",
    "v_offer.target_servant_id IS DISTINCT FROM v_servant_id",
    "response_status='declined'",
    "response_status='accepted'",
    "Select one or more services from this offer",
  ]) {
    if (!respond.includes(fragment)) throw new Error(`Missing recipient response behavior: ${fragment}`);
  }
  if (respond.includes("UPDATE public.assignments")) throw new Error("Recipient response must not directly mutate assignments.");
});

Deno.test("admin grouped swap execution validates acceptance and performs one atomic assignment exchange", () => {
  const execute = migration.slice(migration.indexOf("CREATE OR REPLACE FUNCTION public.admin_execute_grouped_swap_offer"));
  for (const fragment of [
    "IF NOT public.is_admin()",
    "v_offer.response_status <> 'accepted'",
    "a.servant_id IS DISTINCT FROM v_offer.target_servant_id",
    "UPDATE public.assignments SET servant_id=v_req.requester_servant_id",
    "UPDATE public.assignments SET servant_id=v_offer.target_servant_id",
    "confirmation_status='pending'",
    "UPDATE public.serving_requests SET status='approved'",
  ]) {
    if (!execute.includes(fragment)) throw new Error(`Missing atomic execution safeguard: ${fragment}`);
  }
});
