import { formatNotificationBody, formatNotificationTitle } from "../../../shared/utils/notificationPresentation";
import InboxStatusIcon from "./InboxStatusIcon";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AlertTriangle, Bell, UsersRound, ArrowLeftRight, ListFilter } from "lucide-react";
import PaginationControls from "../../../shared/components/PaginationControls";
import "./RequestsInbox.css";
import InboxKindIcon from "./InboxKindIcon";
import { fmtDate, fmtDateTime } from "../../../shared/formatters";
import type { ScheduleView, Servant, ServingNotificationRecord } from "../../../types";
import type { ServingRequestRecord } from "../services/requestData";
import { loadAdminGroupedSwapOffers, type GroupedSwapOffer, type GroupedSwapClient } from "../services/groupedSwapOffers";
import { findCrossLocationAssignmentConflict } from "../services/swapValidation";

type RequestsSection = "coverage" | "swaps" | "notifications";

type NotificationKind = "replacement" | "swap" | "availability" | "assignment" | "other";
type NotificationFilter = "all" | NotificationKind;
function getNotificationKind(notification:ServingNotificationRecord):NotificationKind{
 const type=String(notification.notification_type??"").toLowerCase();
 const value=`${notification.title} ${notification.body} ${type}`.toLowerCase();
 if(type.includes("availability") || value.includes("availability") || value.includes("unavailable")) return "availability";
 if(type.includes("replacement") || value.includes("replacement")) return "replacement";
 if(type.includes("swap") || value.includes("swap") || value.includes("swapped")) return "swap";
 if(type.includes("assignment") || type.includes("schedule") || value.includes("auto-confirmed") || value.includes("automatically confirmed")) return "assignment";
 return "other";
}
function getNotificationKindLabel(kind:NotificationKind):string{
 return kind==="replacement"?"Replacement":kind==="swap"?"Swap":kind==="availability"?"Availability":kind==="assignment"?"Assignment":"Other";
}

export default function RequestsPanel({
  requests,
  client,
  schedules,
  servants,
  focusedRequestId,
  coverageContent,
  onReview,
  notifications,
  onNotificationRead,
  notificationSettings,
}: {
  requests: ServingRequestRecord[];
  client: GroupedSwapClient;
  schedules: ScheduleView[];
  servants: Servant[];
  focusedRequestId: string | null;
  coverageContent: ReactNode;
  onReview: (request: ServingRequestRecord, approve: boolean) => void;
  notifications: ServingNotificationRecord[];
  onNotificationRead: (id: string) => void;
  notificationSettings:ReactNode;
}) {
  const [section, setSection] = useState<RequestsSection>("coverage");
  const [groupedOffers, setGroupedOffers] = useState<GroupedSwapOffer[]>([]);
  const [notificationFilter,setNotificationFilter]=useState<NotificationFilter>("all");
  const [notificationPage,setNotificationPage]=useState(1);
  const notificationPageSize=5;
  const filteredNotifications=useMemo(
    ()=>notificationFilter==="all"?notifications:notifications.filter(item=>getNotificationKind(item)===notificationFilter),
    [notifications,notificationFilter],
  );
  const notificationPageCount=Math.max(1,Math.ceil(filteredNotifications.length/notificationPageSize));
  const visibleNotifications=useMemo(
    ()=>filteredNotifications.slice((notificationPage-1)*notificationPageSize,notificationPage*notificationPageSize),
    [filteredNotifications,notificationPage],
  );
  const notificationCounts=useMemo(()=>({
    all:notifications.length,
    availability:notifications.filter(item=>getNotificationKind(item)==="availability").length,
    replacement:notifications.filter(item=>getNotificationKind(item)==="replacement").length,
    swap:notifications.filter(item=>getNotificationKind(item)==="swap").length,
    assignment:notifications.filter(item=>getNotificationKind(item)==="assignment").length,
    other:notifications.filter(item=>getNotificationKind(item)==="other").length,
  }),[notifications]);
  function changeNotificationFilter(filter:NotificationFilter){
    setNotificationFilter(filter);
    setNotificationPage(1);
  }
  const pendingCoverage = requests.filter(request => request.request_type === "replacement" && request.status === "pending").length;
  const pendingSwaps = requests.filter(request => request.request_type === "swap" && request.status === "pending").length;
  const unreadNotifications = notifications.filter(notification => !notification.is_read).length;
  const swaps = requests.filter(request => request.request_type === "swap");
  const activeSwaps = swaps.filter(request => request.status === "pending");
  const pastSwaps = swaps.filter(request => request.status !== "pending");

  useEffect(() => {
    if (focusedRequestId) setSection("coverage");
  }, [focusedRequestId]);

  useEffect(() => {
    let active = true;
    void loadAdminGroupedSwapOffers(client).then(({ data, error }) => {
      if (!active) return;
      if (error) { console.warn("Could not load grouped swap offer details:", error.message); return; }
      setGroupedOffers(data);
    });
    return () => { active = false; };
  }, [client, requests]);

  return (
    <section className="requests-panel">

      <div className="requests-center-tabs" role="group" aria-label="Requests and notifications">
        <button type="button" aria-pressed={section === "coverage"} className={section === "coverage" ? "selected" : ""} onClick={() => setSection("coverage")}>
          <span className="requests-tab-metric"><UsersRound size={16} strokeWidth={1.75} aria-hidden="true"/> <span>{pendingCoverage}</span></span><b>Coverage</b>
        </button>
        <button type="button" aria-pressed={section === "swaps"} className={section === "swaps" ? "selected" : ""} onClick={() => setSection("swaps")}>
          <span className="requests-tab-metric"><ArrowLeftRight size={16} strokeWidth={1.75} aria-hidden="true"/> <span>{pendingSwaps}</span></span><b>Swaps</b>
        </button>
        <button type="button" aria-label="Notifications" aria-pressed={section === "notifications"} className={section === "notifications" ? "selected" : ""} onClick={() => setSection("notifications")}>
          <span className="requests-tab-metric"><Bell size={16} strokeWidth={1.75} aria-hidden="true"/> <span>{unreadNotifications}</span></span><b>Alerts</b>
        </button>
      </div>

      {section === "coverage" && coverageContent}

      {section === "swaps" && (
        <section className="requests-content-card servant-requests-section">
          <div className="list-heading requests-content-heading">
            <h2>Swap requests</h2>
            <span>{pendingSwaps} pending</span>
          </div>
          {swaps.length === 0 ? (
            <div className="requests-empty-note">No swap requests yet.</div>
          ) : (
            <>
            <div className="people-list">
              {[...activeSwaps].sort((a,b)=>String(b.created_at??"").localeCompare(String(a.created_at??""))).map(request => {
                const sourceSchedule = schedules.find(schedule => schedule.id === request.schedule_id);
                const groupedOffer = groupedOffers.find(offer => offer.request_id === request.id);
                const sourceIds = groupedOffer?.source_assignment_ids?.length ? groupedOffer.source_assignment_ids : [request.assignment_id ?? ""];
                const sourceRows = sourceIds.map(id => { const schedule = schedules.find(candidate => candidate.assignments.some(assignment => assignment.id === id)); const assignment = schedule?.assignments.find(candidate => candidate.id === id); return { schedule, assignment }; }).filter(row => row.schedule && row.assignment);
                const requester = servants.find(servant => servant.id === request.requester_servant_id);
                const targetSchedule = request.target_schedule_id ? schedules.find(schedule => schedule.id === request.target_schedule_id) : undefined;
                const targetAssignment = targetSchedule?.assignments.find(assignment => assignment.id === request.target_assignment_id);
                const legacyTargetIsReviewable = Boolean(
                  sourceSchedule?.status === "published" && targetSchedule?.status === "published" && targetAssignment &&
                  targetAssignment.servant_id === request.target_servant_id && targetAssignment.servant_id !== request.requester_servant_id,
                );
                const groupedItems = groupedOffer?.grouped_swap_offer_items.map(item => {
                  const schedule = schedules.find(candidate => candidate.assignments.some(assignment => assignment.id === item.target_assignment_id));
                  const assignment = schedule?.assignments.find(candidate => candidate.id === item.target_assignment_id);
                  return { schedule, assignment, id: item.target_assignment_id };
                }) ?? [];
                const groupedItemsValid = groupedItems.length > 0 && groupedItems.every(item =>
                  item.schedule?.status === "published" && item.assignment?.servant_id === request.target_servant_id
                );
                const sourceCrossChurchConflict = sourceSchedule ? findCrossLocationAssignmentConflict(schedules, request.requester_servant_id, sourceSchedule.service_date, sourceSchedule.location_id, [sourceSchedule.id]) : null;
                const targetCrossChurchConflict = targetSchedule ? findCrossLocationAssignmentConflict(schedules, request.target_servant_id ?? "", targetSchedule.service_date, targetSchedule.location_id, [targetSchedule.id]) : null;
                const groupedCrossChurchConflict = groupedOffer ? (sourceCrossChurchConflict || targetCrossChurchConflict) : null;
                const targetIsReviewable = groupedOffer
                  ? sourceSchedule?.status === "published" && groupedOffer.response_status === "accepted" && groupedItemsValid && !groupedCrossChurchConflict
                  : legacyTargetIsReviewable;

                return (
                  <div className="request-row" key={request.id}>
                    <div className="request-main">
                      <b>Swap request</b>
                      <div className="admin-swap-exchange">
                        <div className="admin-swap-side"><span className="admin-swap-side-label">Requester gives · {requester?.full_name ?? "Unknown servant"}</span>{sourceRows.map(row=><div className="admin-swap-service" key={row.assignment!.id}><strong>{row.schedule!.service_name}</strong><small>{fmtDate(row.schedule!.service_date)} · {row.schedule!.location_name} · {row.assignment!.role}</small></div>)}</div>
                        <div className="admin-swap-direction" aria-hidden="true"><ArrowLeftRight size={18}/></div>
                        <div className="admin-swap-side"><span className="admin-swap-side-label">Recipient gives · {servants.find(person => person.id === request.target_servant_id)?.full_name ?? "Unknown servant"}</span>{groupedOffer ? groupedItems.map(item=><div className={`admin-swap-service ${groupedOffer.response_status === "accepted" && groupedOffer.selected_assignment_ids.includes(item.id) ? "selected" : ""}`} key={item.id}><strong>{item.schedule?.service_name ?? "Service unavailable"}{groupedOffer.response_status === "accepted" ? groupedOffer.selected_assignment_ids.includes(item.id) ? " · Selected" : " · Not selected" : ""}</strong><small>{item.schedule ? `${fmtDate(item.schedule.service_date)} · ${item.schedule.location_name}` : "Unavailable"}{item.assignment ? ` · ${item.assignment.servant_name} · ${item.assignment.role}` : ""}</small></div>) : targetSchedule && targetAssignment ? <div className="admin-swap-service"><strong>{targetSchedule.service_name}</strong><small>{fmtDate(targetSchedule.service_date)} · {targetSchedule.location_name} · {targetAssignment.servant_name} · {targetAssignment.role}</small></div> : <small role="status">Target assignment unavailable</small>}</div>
                      </div>
                      {groupedCrossChurchConflict&&<div className="admin-swap-validation" role="alert"><AlertTriangle size={15}/><span>Invalid swap: a servant already has a same-day assignment at {groupedCrossChurchConflict.location_name}. This offer cannot be approved.</span></div>}
                      <div className="admin-swap-footer">
                        <div className="admin-swap-status">
                        <span className={`status-chip ${request.status}`}><InboxStatusIcon state={request.status === "approved" ? "approved" : request.status === "pending" ? "pending" : "declined"} />{request.status === "pending" ? (groupedOffer && groupedOffer.response_status !== "accepted" ? "Pending" : "Awaiting administrator approval") : request.status === "approved" ? "Approved" : "Declined"}</span>
                        {groupedOffer && groupedOffer.response_status !== "accepted" && (
                          <span className={`admin-swap-response-note ${groupedOffer.response_status === "declined" ? "admin-swap-response-declined" : ""}`} role="status">
                            {groupedOffer.response_status === "declined" ? "Recipient declined" : "Awaiting recipient"}
                          </span>
                        )}
                        </div>
                        {request.status === "pending" && <div className="request-actions">
                          {(!groupedOffer || groupedOffer.response_status === "accepted") && (
                            <button type="button" className="btn tiny primary" disabled={!targetIsReviewable} onClick={() => onReview(request, true)}>{groupedOffer ? "Approve accepted swap" : "Approve swap"}</button>
                          )}
                          <button type="button" className="btn tiny secondary" onClick={() => onReview(request, false)}>Decline</button>
                        </div>}
                        {request.details&&<small>Note: {request.details}</small>}
                      </div>
                    </div>
                    
                  </div>
                );
              })}
            </div>
            {pastSwaps.length > 0 && <details className="grouped-swap-history admin-grouped-swap-history">
              <summary>Swap history <span>{pastSwaps.length}</span></summary>
              <div className="people-list">
                {[...pastSwaps].sort((a,b)=>String(b.created_at??"").localeCompare(String(a.created_at??""))).map(request => {
                  const requester = servants.find(servant => servant.id === request.requester_servant_id);
                  const offer = groupedOffers.find(item => item.request_id === request.id);
                  const snapshot = offer?.transaction_snapshot as any;
                  const source = snapshot?.source_services ?? [];
                  const target = snapshot?.recipient_services ?? [];
                  const renderHistorySide = (label: string, items: typeof source) => {
                    const groups = new Map<string, typeof source>();
                    for (const item of items) { const key = JSON.stringify([item.service_date, item.location_name]); groups.set(key, [...(groups.get(key) ?? []), item]); }
                    return <section className="admin-swap-side"><span className="admin-swap-side-label">{label}</span>{groups.size ? [...groups.entries()].map(([key, rows]) => <div className="admin-swap-service" key={key}><strong>{rows[0].location_name ?? "Church unavailable"}</strong><small>{rows[0].service_date ? fmtDate(rows[0].service_date) : "Date unavailable"}</small>{rows.map((item: any, index: number) => <small key={index}>{item.service_name} · {item.start_time && item.end_time ? `${item.start_time.slice(0,5)}–${item.end_time.slice(0,5)}` : "Time unavailable"}{item.role ? ` · ${item.role}` : ""}</small>)}</div>) : <small>Original details unavailable</small>}</section>;
                  };
                  return <article className="grouped-swap-history-item admin-swap-history-record" key={request.id}>
                    <div className="swap-history-heading"><b className={`inbox-status ${request.status === "approved" ? "approved" : request.status === "declined" ? "rejected" : "pending"}`}><InboxStatusIcon state={request.status === "approved" ? "approved" : request.status === "declined" ? "declined" : "pending"}/>{request.status === "approved" ? "Completed" : request.status === "declined" ? "Declined" : request.status}</b></div>
                    <div className="grouped-swap-history-participants" aria-label="Original swap participants"><span>{snapshot?.requester_name ?? requester?.full_name ?? "Unknown"}</span><span className="grouped-swap-history-exchange" aria-hidden="true">⇄</span><span>{snapshot?.recipient_name ?? "Unknown"}</span></div>
                    <div className="swap-history-sides">{renderHistorySide("Requester gave", source)}{renderHistorySide("Recipient gave", target)}</div>
                    {request.status === "approved" && <small className="swap-history-completed">Approved by administrator</small>}
                  </article>;
                })}
              </div>
            </details>}
            </>
          )}
        </section>
      )}

      {section === "notifications" && <>
        {notificationSettings}
        <section className="requests-content-card notification-history-section">
          <div className="list-heading requests-content-heading">
            <h2>Notifications</h2>
            <span>Last 30 days</span>
          </div>
          <details className="inbox-filter-disclosure">
      <summary><ListFilter size={16} strokeWidth={1.75} aria-hidden="true"/> Filter <span>{notificationFilter==="all"?"All categories":getNotificationKindLabel(notificationFilter)}</span></summary>
      <nav className="notification-kind-filters" aria-label="Filter notification history">
            {(["all","availability","replacement","swap","assignment","other"] as NotificationFilter[]).map(filter=><button type="button" key={filter} className={notificationFilter===filter?"selected":""} aria-pressed={notificationFilter===filter} onClick={()=>changeNotificationFilter(filter)}>
              {filter==="all"?"All":getNotificationKindLabel(filter)} <span>{notificationCounts[filter]}</span>
            </button>)}
          </nav>
    </details>
          {filteredNotifications.length>notificationPageSize&&<PaginationControls className="notification-pagination notification-pagination-top" page={notificationPage} pageCount={notificationPageCount} onPageChange={setNotificationPage} summary={`${(notificationPage-1)*notificationPageSize+1}–${Math.min(notificationPage*notificationPageSize,filteredNotifications.length)} of ${filteredNotifications.length}`} label="Notification history pages" />}
          {filteredNotifications.length === 0 ? <div className="requests-empty-note">{notifications.length===0?"No notifications in the last 30 days.":"No matching notifications."}</div> : (
            <div className="notification-history-list">
              {visibleNotifications.map(notification => {
                const linkedRequest = requests.find(request => request.id === notification.request_id);
                const linkedIds = linkedRequest?.assignment_ids?.length ? linkedRequest.assignment_ids : linkedRequest?.assignment_id ? [linkedRequest.assignment_id] : [];
                const linkedServices = linkedIds.map(id => { const schedule = schedules.find(item => item.assignments.some(assignment => assignment.id === id)); const assignment = schedule?.assignments.find(item => item.id === id); return schedule && assignment ? { schedule, assignment } : null; }).filter((entry): entry is { schedule: ScheduleView; assignment: ScheduleView["assignments"][number] } => Boolean(entry));
                const notificationSchedule = schedules.find(schedule => schedule.id === notification.schedule_id);
                const replacementSchedule = linkedServices[0]?.schedule ?? notificationSchedule;
                const replacementSummary = linkedRequest?.request_type === "replacement" || getNotificationKind(notification) === "replacement"
                  ? [
                      linkedServices.length > 0 ? [...new Set(linkedServices.map(entry => entry.schedule.service_name))].join(", ") : null,
                      (linkedServices[0]?.schedule.location_name ?? notificationSchedule?.location_name)
                        ? `${linkedServices[0]?.schedule.location_name ?? notificationSchedule?.location_name}` : null,
                      replacementSchedule?.service_date ? fmtDate(replacementSchedule.service_date) : null,
                      linkedRequest?.details?.trim() ? `Reason: ${linkedRequest.details.trim()}` : null,
                    ].filter(Boolean).join(" · ") || formatNotificationBody(notification.body, fmtDate)
                  : formatNotificationBody(notification.body, fmtDate);
                return <article
                className={`inbox-item admin-notification-item ${notification.is_read ? "read" : "unread"}`}
                key={notification.id}
                role="button"
                tabIndex={0}
                onClick={() => onNotificationRead(notification.id)}
                onKeyDown={event => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onNotificationRead(notification.id);
                  }
                }}
              >
                <div className="inbox-item-icon"><InboxKindIcon kind={getNotificationKind(notification)} /></div>
                <div className="inbox-item-body">
                  <div className="inbox-item-title"><b>{notification.title === "New servant request" && getNotificationKind(notification) === "replacement" ? "Replacement requested" : notification.title === "New servant request" && getNotificationKind(notification) === "swap" ? "Swap requested" : formatNotificationTitle(notification.title, getNotificationKind(notification))}</b><span className={`admin-notification-state ${notification.is_read ? "read" : "unread"}`} role="img" aria-label={notification.is_read ? "Read" : "Unread"}/></div>
                  <p>{replacementSummary}</p>
                  <small>{fmtDateTime(notification.created_at)}</small>
                </div>

              </article>;
              })}
            </div>
          )}

        </section>
      </>}
    </section>
  );
}
