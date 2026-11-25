import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle, Layers, ArrowLeftRight } from "lucide-react";
import { loadRecipientGroupedSwapOffers, respondToGroupedSwapOffer, type GroupedSwapOffer, type GroupedSwapClient } from "../services/groupedSwapOffers";
import { fmtDate } from "../../../shared/formatters";
import type { ScheduleView } from "../../../types";


export default function GroupedSwapOffers({ client, servantId, schedules, locationNames, onMessage }: {
  client: GroupedSwapClient;
  servantId: string;
  schedules: ScheduleView[];
  locationNames: Record<string, string>;
  onMessage: (message: string) => void;
}) {
  const [offers, setOffers] = useState<GroupedSwapOffer[]>([]);
  const [selectedAssignments, setSelectedAssignments] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!servantId) return;
    const { data: next, error } = await loadRecipientGroupedSwapOffers(client, servantId);
    if (error) { onMessage(error.message); return; }
    setOffers(next);
  }, [client, servantId, onMessage]);

  useEffect(() => {
    void load();
    const refresh = () => { void load(); };
    window.addEventListener("focus", refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => { window.removeEventListener("focus", refresh); window.clearInterval(interval); };
  }, [load]);

  async function respond(offer: GroupedSwapOffer, accept: boolean, selectedIds: string[] = []) {
    const assignmentIds = accept ? selectedIds : [];
    if (accept && !assignmentIds.length) {
      onMessage("This offer has no valid services to accept. Please contact an administrator.");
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
      }).sort((a,b) => (a.schedule?.start_time ?? "").localeCompare(b.schedule?.start_time ?? ""));
      const pending = offer.response_status === "pending";
      const availableIds = itemRows.filter(row => row.schedule && row.assignment).map(row => row.id);
      const selectedIds = selectedAssignments[offer.id] ?? (pending ? availableIds : offer.selected_assignment_ids ?? []);
      const toggleSelected = (id: string) => setSelectedAssignments(current => {
        const currentIds = current[offer.id] ?? availableIds;
        const nextIds = currentIds.includes(id) ? currentIds.filter(value => value !== id) : [...currentIds, id];
        return { ...current, [offer.id]: nextIds };
      });
      return <article className="grouped-swap-offer" key={offer.id}>
        <div className="grouped-swap-offer-heading"><Layers size={18}/><b>Swap offer · {itemRows.length} service(s)</b><span className={`status-chip ${offer.response_status}`}>{offer.response_status}</span></div>
        <div className="grouped-swap-exchange">
          <div className="grouped-swap-side"><b>You receive</b>{sourceRows.map((row,index)=><div className="grouped-swap-service" key={sourceIds[index]??index}><strong>{row.schedule!.service_name}</strong><small>{fmtDate(row.schedule!.service_date)} · {row.schedule!.location_name}</small></div>)}</div>
          <div className="grouped-swap-direction" aria-hidden="true"><ArrowLeftRight size={18}/></div>
          <div className="grouped-swap-side"><b>You give</b><small>{locationNames[offer.target_location_id]??"Selected church"} · {fmtDate(offer.target_service_date)}</small>{itemRows.map(({id,schedule,assignment})=>pending?<label className="grouped-swap-service-item" key={id}><input type="checkbox" checked={Boolean(schedule&&assignment&&selectedIds.includes(id))} disabled={!schedule||!assignment} onChange={()=>toggleSelected(id)}/><span className="grouped-swap-service"><strong>{schedule?.service_name??"Service unavailable"}</strong><small>{schedule?fmtDate(schedule.service_date)+" · "+schedule.location_name:"Unavailable"}{assignment?" · "+assignment.role:""}</small></span></label>:<div className="grouped-swap-service" key={id}><strong>{selectedIds.includes(id)?"✓ ":""}{schedule?.service_name??"Service unavailable"}</strong><small>{schedule?fmtDate(schedule.service_date)+" · "+schedule.location_name:"Unavailable"}{assignment?" · "+assignment.role:""}</small></div>)}</div>
        </div>
        <p className="grouped-swap-exchange-hint">Select one or more services you want to exchange. The administrator reviews the selected services before the swap takes effect.</p>
        {offer.serving_requests?.details && <p className="subtle">Note: {offer.serving_requests.details}</p>}
        {pending && <div className="grouped-swap-actions">
          <button type="button" className="btn primary" disabled={busy === offer.id || selectedIds.length === 0} onClick={() => void respond(offer, true, selectedIds)}><CheckCircle2 size={16}/> Accept {selectedIds.length} selected service{selectedIds.length === 1 ? "" : "s"}</button>
          <button type="button" className="btn danger grouped-swap-decline" disabled={busy === offer.id} onClick={() => void respond(offer, false)}><XCircle size={16}/> Decline offer</button>
        </div>}
        {offer.response_status === "accepted" && <p className="subtle">You accepted {offer.selected_assignment_ids.length} service(s). Waiting for administrator review.</p>}
      </article>;
    })}
    {pastOffers.length > 0 && <details className="grouped-swap-history"><summary><span>Past offers <span className="grouped-swap-history-count">{pastOffers.length}</span></span></summary><div className="grouped-swap-history-list">{pastOffers.map(offer => {
      const snapshot = offer.transaction_snapshot as { requester_name?: string; recipient_name?: string; source_services?: Array<{service_name?:string;location_name?:string;service_date?:string;start_time?:string;end_time?:string;role?:string}>; recipient_services?: Array<{service_name?:string;location_name?:string;service_date?:string;start_time?:string;end_time?:string;role?:string}> } | null;
      const sourceDetails = snapshot?.source_services ?? [];
      const targetDetails = snapshot?.recipient_services ?? [];
      const detailLine = (item: {service_name?:string;location_name?:string;service_date?:string;start_time?:string;end_time?:string;role?:string}) => [item.service_name ?? "Service", item.location_name ?? "Church unavailable", item.service_date ? fmtDate(item.service_date) : "Date unavailable", item.start_time && item.end_time ? item.start_time.slice(0,5)+"–"+item.end_time.slice(0,5) : "Time unavailable", item.role].filter(Boolean).join(" · ");
      return <article className="grouped-swap-history-item" key={offer.id}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:8,marginBottom:10}}><b>{offer.serving_requests?.status === "approved" ? "Completed" : offer.serving_requests?.status === "declined" ? "Declined by admin" : offer.response_status === "accepted" ? "Accepted" : "Declined"} · {targetDetails.length} service(s)</b></div><div aria-label="Original swap participants" className="grouped-swap-history-participants" style={{display:"inline-flex",alignItems:"center",justifyContent:"flex-start",gap:8,flexWrap:"wrap",width:"fit-content",maxWidth:"100%",padding:"5px 9px",margin:"3px 0 8px",borderRadius:6,background:"var(--surface-strong, rgba(255,255,255,.07))",border:"1px solid var(--border, rgba(255,255,255,.12))",fontSize:12,fontWeight:700,lineHeight:1.35}}><span>{snapshot?.requester_name ?? "Requester"}</span><span aria-hidden="true" className="grouped-swap-history-exchange" style={{fontSize:15,fontWeight:800,color:"var(--accent, #9b8cff)"}}>⇄</span><span>{snapshot?.recipient_name ?? "Recipient"}</span></div><small>You receive:</small>{sourceDetails.length ? sourceDetails.map((item,index)=><small key={"receive-"+index}>{detailLine(item)}</small>) : <small>Original service details unavailable</small>}<small>You give:</small>{targetDetails.length ? targetDetails.map((item,index)=><small key={"give-"+index}>{detailLine(item)}</small>) : <small>Original service details unavailable</small>}{offer.serving_requests?.status === "approved" ? <small className="swap-history-completed">Swap completed · Approved by administrator</small> : offer.serving_requests?.status === "declined" ? <small>Declined by administrator</small> : offer.response_status === "declined" ? <small>Declined by you</small> : offer.response_status === "accepted" ? <small>Accepted · Waiting for administrator review</small> : null}</article>;
    })}</div></details>}
  </section>;
}
