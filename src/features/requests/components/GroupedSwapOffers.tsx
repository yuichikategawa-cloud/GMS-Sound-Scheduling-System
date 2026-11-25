import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle, Layers, ArrowLeftRight } from "lucide-react";
import { loadRecipientGroupedSwapOffers, respondToGroupedSwapOffer, type GroupedSwapOffer, type GroupedSwapClient } from "../services/groupedSwapOffers";
import { fmtDate, shortTime } from "../../../shared/formatters";
import type { ScheduleView } from "../../../types";


export default function GroupedSwapOffers({ client, servantId, schedules, locationNames, onMessage }: {
  client: GroupedSwapClient;
  servantId: string;
  schedules: ScheduleView[];
  locationNames: Record<string, string>;
  onMessage: (message: string) => void;
}) {
  const [offers, setOffers] = useState<GroupedSwapOffer[]>([]);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!servantId) return;
    const { data: next, error } = await loadRecipientGroupedSwapOffers(client, servantId);
    if (error) { onMessage(error.message); return; }
    setOffers(next);
    setSelected(current => Object.fromEntries(next.map(offer => [
      offer.id,
      current[offer.id] ?? (offer.response_status === "accepted" ? offer.selected_assignment_ids : offer.grouped_swap_offer_items.map(item => item.target_assignment_id)),
    ])));
  }, [client, servantId, onMessage]);

  useEffect(() => {
    void load();
    const refresh = () => { void load(); };
    window.addEventListener("focus", refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => { window.removeEventListener("focus", refresh); window.clearInterval(interval); };
  }, [load]);

  async function respond(offer: GroupedSwapOffer, accept: boolean, selectedOverride?: string[]) {
    const assignmentIds = accept ? selectedOverride ?? selected[offer.id] ?? [] : [];
    if (accept && !assignmentIds.length) {
      onMessage("Select at least one service, or decline the offer.");
      return;
    }
    setBusy(offer.id);
    const { error } = await respondToGroupedSwapOffer(client, offer.id, accept, assignmentIds);
    setBusy(null);
    if (error) { onMessage(error.message); return; }
    onMessage(accept
      ? `You accepted ${assignmentIds.length} service(s). The administrator can now review the swap.`
      : "You declined the grouped swap offer. No assignments were changed.");
    await load();
  }

  const activeOffers = offers.filter(offer => offer.serving_requests?.status === "pending" && offer.response_status !== "declined");
  const pastOffers = offers.filter(offer => offer.serving_requests?.status !== "pending" || offer.response_status === "declined");
  if (!offers.length) return <section className="requests-content-card"><h3>Grouped swap offers</h3><p className="subtle">No grouped swap offers yet.</p></section>;
  return <section className="requests-content-card grouped-swap-offers">
    <div className="list-heading"><h3>Grouped swap offers</h3><span>{offers.filter(o => o.response_status === "pending").length} awaiting response</span></div>
    {activeOffers.map(offer => {
      const sourceIds = offer.source_assignment_ids?.length ? offer.source_assignment_ids : [offer.serving_requests?.assignment_id ?? ""];
      const sourceRows = sourceIds.map(id => { const schedule = schedules.find(s => s.assignments.some(a => a.id === id)); const assignment = schedule?.assignments.find(a => a.id === id); return { schedule, assignment }; }).filter(row => row.schedule && row.assignment);
      const itemRows = offer.grouped_swap_offer_items.map(item => {
        const schedule = schedules.find(s => s.assignments.some(a => a.id === item.target_assignment_id));
        const assignment = schedule?.assignments.find(a => a.id === item.target_assignment_id);
        return { id: item.target_assignment_id, schedule, assignment };
      }).filter(row => row.schedule && row.assignment).sort((a,b) => a.schedule!.start_time.localeCompare(b.schedule!.start_time));
      const pending = offer.response_status === "pending";
      return <article className="grouped-swap-offer" key={offer.id}>
        <div className="grouped-swap-offer-heading"><Layers size={18}/><b>Swap offer · {itemRows.length} service(s)</b><span className={`status-chip ${offer.response_status}`}>{offer.response_status}</span></div>
        <div className="grouped-swap-exchange">
          <div className="grouped-swap-side"><b>You receive</b>{sourceRows.map((row,index)=><div className="grouped-swap-service" key={sourceIds[index]??index}><strong>{row.schedule!.service_name}</strong><small>{fmtDate(row.schedule!.service_date)} · {row.schedule!.location_name}</small></div>)}</div>
          <div className="grouped-swap-direction" aria-hidden="true"><ArrowLeftRight size={18}/></div>
          <div className="grouped-swap-side"><b>You give</b><small>{locationNames[offer.target_location_id]??"Selected church"} · {fmtDate(offer.target_service_date)}</small>{itemRows.map(({id,schedule,assignment})=><div className="grouped-swap-service" key={id}><strong>{schedule?.service_name??"Service unavailable"}</strong><small>{schedule?fmtDate(schedule.service_date)+" · "+schedule.location_name:"Unavailable"}{assignment?" · "+assignment.role:""}</small></div>)}</div>
        </div>
        <p className="grouped-swap-exchange-hint">Choose the services you will give. The swap only takes effect after administrator approval.</p><div className="grouped-swap-selection-heading"><b>Select services to give</b><span>{(selected[offer.id] ?? []).length} of {itemRows.length} selected</span></div>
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
          <button type="button" className="btn primary" disabled={busy === offer.id} onClick={() => void respond(offer, true, itemRows.map(row => row.id))}><CheckCircle2 size={16}/> Accept all ({itemRows.length})</button>
          <button type="button" className="btn secondary" disabled={busy === offer.id || !(selected[offer.id] ?? []).length} onClick={() => void respond(offer, true)}><CheckCircle2 size={16}/> Accept selected ({(selected[offer.id] ?? []).length})</button>
          <button type="button" className="btn secondary" disabled={busy === offer.id} onClick={() => void respond(offer, false)}><XCircle size={16}/> Decline offer</button>
        </div>}
        {offer.response_status === "accepted" && <p className="subtle">You accepted {offer.selected_assignment_ids.length} service(s). Waiting for administrator review.</p>}
      </article>;
    })}
    {pastOffers.length > 0 && <details className="grouped-swap-history"><summary>Past offers <span>{pastOffers.length}</span></summary><div className="grouped-swap-history-list">{pastOffers.map(offer => {
      const sourceIds = offer.source_assignment_ids?.length ? offer.source_assignment_ids : [offer.serving_requests?.assignment_id ?? ""];
      const sourceRows = sourceIds.map(id => { const schedule = schedules.find(s => s.assignments.some(a => a.id === id)); const assignment = schedule?.assignments.find(a => a.id === id); return { schedule, assignment }; }).filter(row => row.schedule && row.assignment);
      const itemRows = offer.grouped_swap_offer_items.map(item => { const schedule = schedules.find(s => s.assignments.some(a => a.id === item.target_assignment_id)); const assignment = schedule?.assignments.find(a => a.id === item.target_assignment_id); return { id: item.target_assignment_id, schedule, assignment }; }).filter(row => row.schedule && row.assignment).sort((a,b) => a.schedule!.start_time.localeCompare(b.schedule!.start_time));
      return <article className="grouped-swap-history-item" key={offer.id}><div><b>{offer.serving_requests?.status === "approved" ? "Completed" : offer.serving_requests?.status === "declined" ? "Declined by admin" : offer.response_status === "accepted" ? "Accepted" : "Declined"} · {itemRows.length} service(s)</b><span>{fmtDate(offer.target_service_date)} · {locationNames[offer.target_location_id] ?? "Church"}</span></div><small>You receive: {sourceRows.map(row => row.schedule!.service_name).join(", ") || "Service details unavailable"}</small><small>You give: {itemRows.map(row => row.schedule!.service_name).join(", ") || "Service details unavailable"}</small>{offer.serving_requests?.status === "approved" ? <small className="swap-history-completed">Swap completed · Approved by administrator</small> : offer.serving_requests?.status === "declined" ? <small>Declined by administrator</small> : offer.response_status === "declined" ? <small>Declined by you</small> : offer.response_status === "accepted" ? <small>Accepted · Waiting for administrator review</small> : null}</article>;
    })}</div></details>}
  </section>;
}
