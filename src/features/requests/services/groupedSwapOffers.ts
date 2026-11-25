import { supabase } from "../../../supabase";

export type GroupedSwapOffer = {
  id: string;
  request_id: string;
  response_status: "pending" | "accepted" | "declined";
  target_service_date: string;
  target_location_id: string;
  selected_assignment_ids: string[];
  grouped_swap_offer_items: Array<{ target_assignment_id: string }>;
  serving_requests?: {
    details: string | null;
    requester_servant_id: string;
    schedule_id: string;
    assignment_id: string;
  } | null;
};

export async function loadRecipientGroupedSwapOffers(servantId: string) {
  if (!supabase || !servantId) return { data: [] as GroupedSwapOffer[], error: null };
  const result = await supabase
    .from("grouped_swap_offers")
    .select("id,request_id,response_status,target_service_date,target_location_id,selected_assignment_ids,grouped_swap_offer_items(target_assignment_id),serving_requests!inner(details,requester_servant_id,schedule_id,assignment_id)")
    .eq("target_servant_id", servantId)
    .order("created_at", { ascending: false });
  return { data: (result.data ?? []) as unknown as GroupedSwapOffer[], error: result.error };
}

export async function loadAdminGroupedSwapOffers() {
  if (!supabase) return { data: [] as GroupedSwapOffer[], error: null };
  const result = await supabase
    .from("grouped_swap_offers")
    .select("id,request_id,response_status,selected_assignment_ids,grouped_swap_offer_items(target_assignment_id)");
  return { data: (result.data ?? []) as unknown as GroupedSwapOffer[], error: result.error };
}

export async function respondToGroupedSwapOffer(offerId: string, accept: boolean, assignmentIds: string[]) {
  if (!supabase) return { error: { message: "Database connection is unavailable." } };
  return supabase.rpc("respond_grouped_swap_offer", {
    p_offer_id: offerId,
    p_accept: accept,
    p_selected_assignment_ids: assignmentIds,
  });
}

export async function loadGroupedSwapOfferForRequest(requestId: string) {
  if (!supabase) return { data: null, error: { message: "Database connection is unavailable." } };
  return supabase.from("grouped_swap_offers")
    .select("id,response_status,selected_assignment_ids")
    .eq("request_id", requestId)
    .maybeSingle();
}

export async function executeGroupedSwapOffer(offerId: string) {
  if (!supabase) return { error: { message: "Database connection is unavailable." } };
  return supabase.rpc("admin_execute_grouped_swap_offer", { p_offer_id: offerId });
}
