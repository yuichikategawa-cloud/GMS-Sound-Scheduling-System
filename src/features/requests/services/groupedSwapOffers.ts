
export interface GroupedSwapQueryResult {
  data: unknown;
  error: { message: string } | null;
}
export interface GroupedSwapQuery extends PromiseLike<GroupedSwapQueryResult> {
  eq(column: string, value: string): GroupedSwapQuery;
  order(column: string, options: { ascending: boolean }): GroupedSwapQuery;
  maybeSingle(): PromiseLike<GroupedSwapQueryResult>;
}
export interface GroupedSwapClient {
  from(tableName: "grouped_swap_offers"): {
    select(columns: string): GroupedSwapQuery;
  };
  rpc(functionName: string, args: Record<string, unknown>): PromiseLike<GroupedSwapQueryResult>;
}

export type GroupedSwapOffer = {
  id: string;
  request_id: string;
  response_status: "pending" | "accepted" | "declined";
  target_service_date: string;
  target_location_id: string;
  selected_assignment_ids: string[];
  source_assignment_ids: string[];
  transaction_snapshot?: Record<string, unknown> | null;
  grouped_swap_offer_items: Array<{ target_assignment_id: string }>;
  serving_requests?: {
    details: string | null;
    requester_servant_id: string;
    schedule_id: string;
    assignment_id: string;
    status: string;
    reviewed_at?: string | null;
  } | null;
};

export async function loadRecipientGroupedSwapOffers(client: GroupedSwapClient, servantId: string) {
  if (!servantId) return { data: [] as GroupedSwapOffer[], error: null };
  const result = await client
    .from("grouped_swap_offers")
    .select("id,request_id,response_status,target_service_date,target_location_id,selected_assignment_ids,source_assignment_ids,transaction_snapshot,grouped_swap_offer_items(target_assignment_id),serving_requests!inner(details,requester_servant_id,schedule_id,assignment_id,status,reviewed_at)")
    .eq("target_servant_id", servantId)
    .order("created_at", { ascending: false });
  return { data: (result.data ?? []) as unknown as GroupedSwapOffer[], error: result.error };
}

export async function loadAdminGroupedSwapOffers(client: GroupedSwapClient) {
  const result = await client
    .from("grouped_swap_offers")
    .select("id,request_id,response_status,selected_assignment_ids,source_assignment_ids,transaction_snapshot,grouped_swap_offer_items(target_assignment_id)");
  return { data: (result.data ?? []) as unknown as GroupedSwapOffer[], error: result.error };
}

export async function respondToGroupedSwapOffer(client: GroupedSwapClient, offerId: string, accept: boolean, assignmentIds: string[]) {
  return client.rpc("respond_grouped_swap_offer", {
    p_offer_id: offerId,
    p_accept: accept,
    p_selected_assignment_ids: assignmentIds,
  });
}

export type AdminGroupedSwapOffer = {
  id: string;
  response_status: "pending" | "accepted" | "declined";
  selected_assignment_ids: string[];
  source_assignment_ids: string[];
};

export async function loadGroupedSwapOfferForRequest(
  client: GroupedSwapClient,
  requestId: string,
): Promise<{ data: AdminGroupedSwapOffer | null; error: { message: string } | null }> {
  const result = await client.from("grouped_swap_offers")
    .select("id,response_status,selected_assignment_ids,source_assignment_ids")
    .eq("request_id", requestId)
    .maybeSingle();
  return { data: result.data as AdminGroupedSwapOffer | null, error: result.error };
}

export async function executeGroupedSwapOffer(client: GroupedSwapClient, offerId: string) {
  return client.rpc("admin_execute_grouped_swap_offer", { p_offer_id: offerId });
}
