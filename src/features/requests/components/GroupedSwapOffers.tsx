import InboxStatusIcon from "./InboxStatusIcon";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle, ArrowLeftRight } from "lucide-react";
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

  async function respond(offer: GroupedSwapOffer, accept: boolean) {
    const assignmentIds = accept ? offer.grouped_swap_offer_items.map(item => item.target_assignment_id) : [];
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
  if (!offers.length) return <section className="requests-content-card"><h3>Swap offers</h3><p className="subtle">No swap offers.</p></section>;
  return <section className="requests-content-card grouped-swap-offers">
    <div className="list-heading"><h3>Swap offers</h3><span>{offers.filter(o => o.response_status === "pending").length} awaiting response</span></div>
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
        <div className="grouped-swap-offer-heading"><ArrowLeftRight size={16} strokeWidth={1.75} aria-hidden="true"/><b>Swap offer · {itemRows.length} {itemRows.length === 1 ? "service" : "services"}</b><span className={`status-chip ${offer.response_status}`}><InboxStatusIcon state="pending" />{offer.response_status === "accepted" ? "Awaiting administrator approval" : "Awaiting your response"}</span></div>
        <div className="grouped-swap-exchange">
          <div className="grouped-swap-side"><b>You receive</b>{sourceRows.map((row,index)=><div className="grouped-swap-service" key={sourceIds[index]??index}><strong>{row.schedule!.service_name}</strong><small>{fmtDate(row.schedule!.service_date)} · {row.schedule!.location_name}</small></div>)}</div>
          <div className="grouped-swap-direction" aria-hidden="true"><ArrowLeftRight size={18}/></div>
          <div className="grouped-swap-side"><b>You give</b><small>{locationNames[offer.target_location_id]??"Selected church"} · {fmtDate(offer.target_service_date)}</small>{itemRows.map(({id,schedule,assignment})=><div className="grouped-swap-service" key={id}><strong>{schedule?.service_name??"Service unavailable"}</strong><small>{schedule?fmtDate(schedule.service_date)+" · "+schedule.location_name:"Unavailable"}{assignment?" · "+assignment.role:""}</small></div>)}</div>
        </div>
        <p className="grouped-swap-exchange-hint">Accept all services or decline. Swaps require administrator approval.</p>
        {offer.serving_requests?.details && <p className="subtle">Note: {offer.serving_requests.details}</p>}
        {pending && <div className="grouped-swap-actions">
          <button type="button" className="btn primary" disabled={busy === offer.id} onClick={() => void respond(offer, true)}><CheckCircle2 size={16}/> Accept offer</button>
          <button type="button" className="btn danger grouped-swap-decline" disabled={busy === offer.id} onClick={() => void respond(offer, false)}><XCircle size={16}/> Decline offer</button>
        </div>}
      </article>;
    })}
    {pastOffers.length > 0 && <details className="grouped-swap-history"><summary>Offer history <span className="grouped-swap-history-count">{pastOffers.length}</span></summary><div className="grouped-swap-history-list">{pastOffers.map(offer => {
      const snapshot = offer.transaction_snapshot as { requester_name?: string; recipient_name?: string; source_services?: Array<{service_name?:string;location_name?:string;service_date?:string;start_time?:string;end_time?:string;role?:string}>; recipient_services?: Array<{service_name?:string;location_name?:string;service_date?:string;start_time?:string;end_time?:string;role?:string}> } | null;
      const sourceDetails = snapshot?.source_services ?? [];
      const targetDetails = snapshot?.recipient_services ?? [];
      const renderSide = (label: string, items: typeof sourceDetails) => {
        const groups = new Map<string, typeof sourceDetails>();
        for (const item of items) {
          const key = JSON.stringify([item.service_date, item.location_name]);
          groups.set(key, [...(groups.get(key) ?? []), item]);
        }
        return <div className="swap-history-side"><b>{label}</b>{items.length ? [...groups.entries()].map(([key, rows]) => <section className="swap-history-day" key={key}><small>{rows[0].service_date ? fmtDate(rows[0].service_date) : "Date unavailable"} · {rows[0].location_name ?? "Church unavailable"}</small>{rows.map((item,index) => <div className="swap-history-service" key={index}><strong>{item.service_name ?? "Service"}</strong><small>{item.start_time && item.end_time ? item.start_time.slice(0,5)+"–"+item.end_time.slice(0,5) : "Time unavailable"}{item.role ? " · "+item.role : ""}</small></div>)}</section>) : <small>Original service details unavailable</small>}</div>;
      };
      return <article className="grouped-swap-history-item" key={offer.id}><div className="swap-history-heading"><b className={`inbox-status ${offer.serving_requests?.status === "approved" ? "approved" : offer.serving_requests?.status === "declined" || offer.response_status === "declined" ? "rejected" : "pending"}`}><InboxStatusIcon state={offer.serving_requests?.status === "approved" ? "approved" : offer.serving_requests?.status === "declined" || offer.response_status === "declined" ? "declined" : "pending"}/>{offer.serving_requests?.status === "approved" ? "Completed" : offer.serving_requests?.status === "declined" || offer.response_status === "declined" ? "Declined" : "Pending approval"}</b><span className="swap-history-count">{targetDetails.length} {targetDetails.length === 1 ? "service" : "services"}</span></div><small>{offer.serving_requests?.status === "approved" ? "Approved by administrator" : offer.serving_requests?.status === "declined" ? "By administrator" : offer.response_status === "declined" ? "By you" : "Accepted · Awaiting administrator approval"}</small><div aria-label="Original swap participants" className="grouped-swap-history-participants"><span>{snapshot?.requester_name ?? "Requester"}</span><span aria-hidden="true" className="grouped-swap-history-exchange">⇄</span><span>{snapshot?.recipient_name ?? "Recipient"}</span></div><div className="swap-history-sides">{renderSide("You receive", sourceDetails)}{renderSide("You give", targetDetails)}</div></article>;
    })}</div></details>}
  </section>;
}
