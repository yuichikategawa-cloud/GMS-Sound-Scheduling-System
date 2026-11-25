import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle, Layers } from "lucide-react";
import { supabase } from "../../../supabase";
import { fmtDate, shortTime } from "../../../shared/formatters";
import type { ScheduleView } from "../../../types";

type OfferItem = { target_assignment_id: string };
type GroupedOffer = {
  id: string;
  request_id: string;
  response_status: "pending" | "accepted" | "declined";
  target_service_date: string;
  target_location_id: string;
  grouped_swap_offer_items: OfferItem[];
  serving_requests: { details: string | null; requester_servant_id: string; schedule_id: string; assignment_id: string } | null;
};

export default function GroupedSwapOffers({ servantId, schedules, locationNames, onMessage }: {
  servantId: string;
  schedules: ScheduleView[];
  locationNames: Record<string, string>;
  onMessage: (message: string) => void;
}) {
  const [offers, setOffers] = useState<GroupedOffer[]>([]);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!supabase || !servantId) return;
    const { data, error } = await supabase
      .from("grouped_swap_offers")
      .select("id,request_id,response_status,target_service_date,target_location_id,grouped_swap_offer_items(target_assignment_id),serving_requests!inner(details,requester_servant_id,schedule_id,assignment_id)")
      .eq("target_servant_id", servantId)
      .order("created_at", { ascending: false });
    if (error) { onMessage(error.message); return; }
    const next = (data ?? []) as unknown as GroupedOffer[];
    setOffers(next);
    setSelected(current => Object.fromEntries(next.map(offer => [
      offer.id,
      current[offer.id] ?? offer.grouped_swap_offer_items.map(item => item.target_assignment_id),
    ])));
  }, [servantId, onMessage]);

  useEffect(() => { void load(); }, [load]);

  async function respond(offer: GroupedOffer, accept: boolean) {
    if (!supabase) return;
    const assignmentIds = accept ? selected[offer.id] ?? [] : [];
    if (accept && !assignmentIds.length) {
      onMessage("Select at least one service, or decline the offer.");
      return;
    }
    setBusy(offer.id);
    const { error } = await supabase.rpc("respond_grouped_swap_offer", {
      p_offer_id: offer.id,
      p_accept: accept,
      p_selected_assignment_ids: assignmentIds,
    });
    setBusy(null);
    if (error) { onMessage(error.message); return; }
    onMessage(accept
      ? `You accepted ${assignmentIds.length} service(s). The administrator can now review the swap.`
      : "You declined the grouped swap offer. No assignments were changed.");
    await load();
  }

  if (!offers.length) return <section className="requests-content-card"><h3>Grouped swap offers</h3><p className="subtle">No grouped swap offers are waiting for you.</p></section>;
  return <section className="requests-content-card grouped-swap-offers">
    <div className="list-heading"><h3>Grouped swap offers</h3><span>{offers.filter(o => o.response_status === "pending").length} awaiting response</span></div>
    {offers.map(offer => {
      const sourceSchedule = schedules.find(s => s.id === offer.serving_requests?.schedule_id);
      const sourceAssignment = sourceSchedule?.assignments.find(a => a.id === offer.serving_requests?.assignment_id);
      const itemRows = offer.grouped_swap_offer_items.map(item => {
        const schedule = schedules.find(s => s.assignments.some(a => a.id === item.target_assignment_id));
        const assignment = schedule?.assignments.find(a => a.id === item.target_assignment_id);
        return { id: item.target_assignment_id, schedule, assignment };
      }).filter(row => row.schedule && row.assignment);
      const pending = offer.response_status === "pending";
      return <article className="grouped-swap-offer" key={offer.id}>
        <div className="grouped-swap-offer-heading"><Layers size={18}/><b>Swap offer · {itemRows.length} service(s)</b><span className={`status-chip ${offer.response_status}`}>{offer.response_status}</span></div>
        <p>{sourceAssignment?.servant_name ?? "A servant"} offers their {sourceSchedule ? `${fmtDate(sourceSchedule.service_date)} · ${sourceSchedule.location_name} · ${sourceSchedule.service_name}` : "original assignment"} in exchange for your selected services at {locationNames[offer.target_location_id] ?? "the selected church"} on {fmtDate(offer.target_service_date)}.</p>
        <div className="grouped-swap-service-list">
          {itemRows.map(({id,schedule,assignment}) => <label key={id} className="grouped-swap-service-item">
            {pending && <input type="checkbox" checked={(selected[offer.id] ?? []).includes(id)} onChange={event => setSelected(current => ({
              ...current,
              [offer.id]: event.target.checked
                ? [...(current[offer.id] ?? []), id]
                : (current[offer.id] ?? []).filter(value => value !== id),
            }))}/>}
            <span><b>{schedule!.service_name}</b><small>{shortTime(schedule!.start_time)}–{shortTime(schedule!.end_time)} · {assignment!.role}</small></span>
          </label>)}
        </div>
        {offer.serving_requests?.details && <p className="subtle">Note: {offer.serving_requests.details}</p>}
        {pending && <div className="grouped-swap-actions">
          <button type="button" className="btn primary" disabled={busy === offer.id || !(selected[offer.id] ?? []).length} onClick={() => void respond(offer, true)}><CheckCircle2 size={16}/> Accept selected ({(selected[offer.id] ?? []).length})</button>
          <button type="button" className="btn secondary" disabled={busy === offer.id} onClick={() => void respond(offer, false)}><XCircle size={16}/> Decline</button>
        </div>}
        {offer.response_status === "accepted" && <p className="subtle">You accepted {(selected[offer.id] ?? []).length || itemRows.length} service(s). Waiting for administrator review.</p>}
      </article>;
    })}
  </section>;
}
