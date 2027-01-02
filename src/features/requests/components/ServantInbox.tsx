import InboxStatusIcon from "./InboxStatusIcon";
import { useMemo, useState } from "react";
import { Inbox, ListFilter } from "lucide-react";
import PaginationControls from "../../../shared/components/PaginationControls";
import type { ReactNode } from "react";
import "./RequestsInbox.css";
import InboxKindIcon from "./InboxKindIcon";
import { fmtDate, fmtDateTime } from "../../../shared/formatters";
import type { ScheduleView, ServingNotificationRecord } from "../../../types";
import type { ServingRequestReadMarker, ServingRequestRecord } from "../services/requestData";
import GroupedSwapOffers from "./GroupedSwapOffers";
import type { GroupedSwapClient } from "../services/groupedSwapOffers";

type NotificationKind = "assignment" | "swap" | "replacement" | "request" | "availability" | "other";
type HistoryFilter = "all" | NotificationKind;

function getNotificationKind(title: string, body: string, type?: string): NotificationKind {
  const value = `${title} ${body} ${type ?? ""}`.toLowerCase();
  if (value.includes("replacement")) return "replacement";
  if (value.includes("swap") || value.includes("swapped")) return "swap";
  if (value.includes("availability") || value.includes("unavailable")) return "availability";
  if (value.includes("request") || value.includes("approved") || value.includes("declined")) return "request";
  if (value.includes("assignment") || value.includes("serving")) return "assignment";
  return "other";
}
function getNotificationKindLabel(kind: NotificationKind): string {
  return kind === "replacement" ? "Replacement" : kind === "swap" ? "Swap" : kind === "request" ? "Request" : kind === "availability" ? "Availability" : kind === "assignment" ? "Assignment" : "Other";
}

type HistoryItem =
  | { key: string; kind: "notification"; date: string; notification: ServingNotificationRecord; groupedNotifications: ServingNotificationRecord[] }
  | { key: string; kind: "request"; date: string; request: ServingRequestRecord };

function getHistoryItemKind(item: HistoryItem): NotificationKind {
  if (item.kind === "request") return item.request.request_type === "swap" ? "swap" : "replacement";
  return getNotificationKind(item.notification.title, item.notification.body, item.notification.notification_type);
}

export default function ServantInbox({ client, requests, schedules, reads, onRead, notifications, onNotificationRead, notificationSettings, servantId, locationNames, onMessage }: {
  requests: ServingRequestRecord[];
  schedules: ScheduleView[];
  reads: ServingRequestReadMarker[];
  onRead: (id: string) => void;
  notifications: ServingNotificationRecord[];
  onNotificationRead: (id: string) => void;
  notificationSettings: ReactNode;
  client: GroupedSwapClient;
  servantId: string;
  locationNames: Record<string, string>;
  onMessage: (message: string) => void;
}) {
  const unread = notifications.filter(notification => !notification.is_read).length;
  const [historyPage, setHistoryPage] = useState(1);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const pageSize = 5;
  const historyItems = useMemo<HistoryItem[]>(() => {
    const grouped = new Map<string, ServingNotificationRecord[]>();
    for (const notification of notifications) {
      const schedule = schedules.find(item => item.id === notification.schedule_id);
      const kind = getNotificationKind(notification.title, notification.body, notification.notification_type);
      const isScheduleChange = kind === "assignment" && Boolean(schedule);
      const minute = notification.created_at.slice(0, 16);
      const groupKey = isScheduleChange
        ? `schedule-change:${notification.title}:${schedule!.service_date}:${schedule!.location_id}:${minute}`
        : `notification:${notification.id}`;
      grouped.set(groupKey, [...(grouped.get(groupKey) ?? []), notification]);
    }
    const notificationItems: HistoryItem[] = [...grouped.entries()].map(([key, items]) => ({
      key,
      kind: "notification",
      date: items[0].created_at,
      notification: items[0],
      groupedNotifications: items,
    }));
    const requestItems: HistoryItem[] = requests.map(request => ({
      key: `request:${request.id}`, kind: "request", date: request.reviewed_at ?? request.created_at, request,
    }));
    return [...notificationItems, ...requestItems].sort((a, b) => b.date.localeCompare(a.date));
  }, [notifications, requests, schedules]);
  const counts = useMemo(() => ({
    all: historyItems.length,
    assignment: historyItems.filter(item => getHistoryItemKind(item) === "assignment").length,
    swap: historyItems.filter(item => getHistoryItemKind(item) === "swap").length,
    replacement: historyItems.filter(item => getHistoryItemKind(item) === "replacement").length,
    request: historyItems.filter(item => getHistoryItemKind(item) === "request").length,
    availability: historyItems.filter(item => getHistoryItemKind(item) === "availability").length,
    other: historyItems.filter(item => getHistoryItemKind(item) === "other").length,
  }), [historyItems]);
  const filteredItems = historyFilter === "all" ? historyItems : historyItems.filter(item => getHistoryItemKind(item) === historyFilter);
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(historyPage, pageCount);
  const visibleItems = filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize);
  const selectFilter = (filter: HistoryFilter) => { setHistoryFilter(filter); setHistoryPage(1); };

  return <section className="servant-inbox">
    <div className="inbox-intro"><span className="inbox-unread-count">{unread} unread</span></div>
    {notificationSettings}
    <GroupedSwapOffers client={client} servantId={servantId} schedules={schedules} locationNames={locationNames} onMessage={onMessage}/>
    <div className="list-heading"><h3>Notifications</h3><span>{historyFilter === "all" ? `${historyItems.length} notifications` : `${filteredItems.length} of ${historyItems.length}`}</span></div>
    <details className="inbox-filter-disclosure">
      <summary><ListFilter size={16} strokeWidth={1.75} aria-hidden="true"/> Filter <span>{historyFilter==="all"?"All categories":getNotificationKindLabel(historyFilter)}</span></summary>
      <nav className="servant-inbox-filters" aria-label="Filter Inbox history">
      {(["all","assignment","swap","replacement","request","availability","other"] as HistoryFilter[]).map(filter=><button key={filter} type="button" className={historyFilter===filter?"selected":""} aria-pressed={historyFilter===filter} onClick={()=>selectFilter(filter)}>
        {filter==="all"?"All":getNotificationKindLabel(filter)} <span>{counts[filter]}</span>
      </button>)}
    </nav>
    </details>
    {filteredItems.length > pageSize && <PaginationControls className="notification-pagination notification-pagination-top" page={safePage} pageCount={pageCount} onPageChange={setHistoryPage} summary={`${(safePage-1)*pageSize+1}–${Math.min(safePage*pageSize,filteredItems.length)} of ${filteredItems.length}`} label="Notification history pages" />}
    {visibleItems.map(item => {
      if (item.kind === "notification") {
        const notification = item.notification;
        const kind = getNotificationKind(notification.title, notification.body, notification.notification_type);
        const linkedRequest = notification.request_id
          ? requests.find(request => request.id === notification.request_id)
          : undefined;
        const linkedAssignmentIds = linkedRequest?.assignment_ids?.length
          ? linkedRequest.assignment_ids
          : linkedRequest?.assignment_id ? [linkedRequest.assignment_id] : [];
        const linkedSchedules = linkedAssignmentIds
          .map(assignmentId => schedules.find(candidate => candidate.assignments.some(assignment => assignment.id === assignmentId)))
          .filter((candidate): candidate is ScheduleView => Boolean(candidate));
        const linkedServiceNames = [...new Set(linkedSchedules.map(candidate => candidate.service_name))];
        const linkedSchedule = linkedSchedules[0] ?? schedules.find(candidate => candidate.id === (linkedRequest?.schedule_id ?? notification.schedule_id));
        const linkedLocation = linkedSchedules[0]?.location_name ?? linkedSchedule?.location_name;
        const linkedDate = linkedSchedules[0]?.service_date ?? linkedSchedule?.service_date;
        const notificationBody = linkedRequest?.request_type === "replacement" && linkedServiceNames.length > 0
          ? `Your replacement request for ${linkedServiceNames.join(" • ")} at ${linkedLocation ?? "your church"} on ${linkedDate ? fmtDate(linkedDate) : "the scheduled date"} was ${linkedRequest.status} by the administrator.`
          : item.groupedNotifications.length > 1
            ? `${[...new Set(item.groupedNotifications.map(entry => schedules.find(schedule => schedule.id === entry.schedule_id)?.service_name ?? "Service"))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).join(", ")} · ${schedules.find(schedule => schedule.id === notification.schedule_id)?.location_name ?? "Church unavailable"}.`
            : notification.body.replace(/^Your swap request for (.+) on (\d{4}-\d{2}-\d{2}) was (approved|declined) by the administrator\.$/, (_, service, date, status) => `${service} · ${fmtDate(date)}. ${status === "approved" ? "Approved" : "Declined"} by administrator.`).replace(/^Your serving assignments were updated across the selected services\. (\d+) service\(s\) currently include you\. Open GMS to review your roles and confirm\.$/, (_, count) => count === "0" ? "No remaining assignments in the affected services." : `${count} ${count === "1" ? "service includes" : "services include"} you. Review your roles and confirm.`).replace(/^Your accepted swap was completed\. Review all updated assignments in your schedule\.$/, "Your schedule has been updated.").replace(/^Your serving schedule has been published with (\d+) service assignment\(s\)\. Open GMS to review all dates, locations and roles\.$/, (_, count) => `${count} serving ${count === "1" ? "assignment" : "assignments"}.`);
        return <article className={`inbox-item ${notification.is_read ? "read" : "unread"}`} key={item.key} role="button" tabIndex={0}
          onClick={() => item.groupedNotifications.forEach(entry => onNotificationRead(entry.id))}
          onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); item.groupedNotifications.forEach(entry => onNotificationRead(entry.id)); } }}>
          <div className="inbox-item-icon"><InboxKindIcon kind={kind} /></div>
          <div className="inbox-item-body">
            <div className="inbox-item-title"><b>{notification.title === "Serving schedule published" ? "Schedule published" : notification.title === "Assignment automatically confirmed" ? "Auto-confirmed assignments" : notification.title === "Serving assignments updated" ? "Assignments updated" : notification.title === "Grouped swap completed" ? "Swap completed" : notification.title === "Request approved" && kind === "swap" ? "Swap approved" : notification.title === "Request declined" && kind === "swap" ? "Swap declined" : notification.title === "New serving assignment" && item.groupedNotifications.length > 1 ? "New assignments" : notification.title === "Serving assignment changed" && item.groupedNotifications.length > 1 ? "Assignments changed" : notification.title}</b><span className={`inbox-read-state ${notification.is_read ? "read" : "unread"}`}>{notification.is_read ? "Read" : "New"}</span></div>
            <p>{notificationBody}</p>{linkedRequest?.request_type === "replacement" && <small><b>Replacement date:</b> {linkedDate ? fmtDate(linkedDate) : "Date unavailable"}</small>}{linkedRequest?.request_type === "replacement" && linkedRequest.details && <small><b>Reason:</b> {linkedRequest.details}</small>}<small>{fmtDateTime(notification.created_at)}</small>
          </div>
        </article>;
      }
      const request = item.request;
      const requestAssignmentIds = request.assignment_ids?.length
        ? request.assignment_ids
        : request.assignment_id ? [request.assignment_id] : [];
      const requestSchedules = requestAssignmentIds
        .map(assignmentId => schedules.find(candidate => candidate.assignments.some(assignment => assignment.id === assignmentId)))
        .filter((candidate): candidate is ScheduleView => Boolean(candidate));
      const schedule = requestSchedules[0] ?? schedules.find(candidate => candidate.id === request.schedule_id);
      const replacementDate = requestSchedules[0]?.service_date ?? schedule?.service_date;
      const serviceNames = [...new Set(requestSchedules.map(candidate => candidate.service_name))];
      const churchName = requestSchedules[0]?.location_name ?? schedule?.location_name;
      const status = String(request.status ?? "").toLowerCase();
      const reviewed = ["approved", "declined", "rejected"].includes(status);
      const approved = status === "approved";
      const wasRequester = request.requester_servant_id === servantId;
      const isRead = reads.some(marker => marker.request_id === request.id);
      return <article className={`inbox-item ${isRead ? "read" : "unread"}`} key={item.key} role="button" tabIndex={0}
        onClick={() => onRead(request.id)}
        onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onRead(request.id); } }}>
        <div className="inbox-item-icon"><InboxKindIcon kind={request.request_type === "swap" ? "swap" : "replacement"} /></div>
        <div className="inbox-item-body">
          <div className="inbox-item-title"><b>{request.request_type === "swap" ? "Swap request" : "Replacement request"}</b><span className={`inbox-status ${reviewed ? approved ? "approved" : "rejected" : "pending inbox-awaiting-admin"}`} aria-label={reviewed ? approved ? "Approved" : "Declined" : "Awaiting administrator approval"}><InboxStatusIcon state={reviewed ? approved ? "approved" : "declined" : "pending"} />{reviewed ? approved ? "Approved" : "Declined" : "Pending approval"}</span></div>
          {reviewed && !approved && !wasRequester && <p>Declined by you.</p>}
          {replacementDate && <small>{fmtDate(replacementDate)}</small>}
          {churchName && <small>{churchName}</small>}
          {serviceNames.length > 0
            ? <small>{serviceNames.slice().sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).join(" · ")}</small>
            : schedule && <small>{schedule.service_name}</small>}
          {!replacementDate && !schedule && <small>Schedule details unavailable</small>}
          {request.details && <small><b>Reason:</b> {request.details}</small>}
        </div>
      </article>;
    })}
    {filteredItems.length === 0 && <div className="empty-state"><Inbox size={24} strokeWidth={1.75} aria-hidden="true"/><b>{historyItems.length===0?"No notifications yet":"No matching notifications"}</b>{historyItems.length===0&&<p>You’ll be notified when assignments or requests change.</p>}</div>}
  </section>;
}
