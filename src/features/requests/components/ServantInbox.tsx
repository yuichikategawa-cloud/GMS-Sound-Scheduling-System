import { useMemo, useState } from "react";
import { ClipboardCheck, ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import "./RequestsInbox.css";
import { fmtDate, fmtDateTime } from "../../../shared/formatters";
import type { ScheduleView, ServingNotificationRecord } from "../../../types";
import type { ServingRequestReadMarker, ServingRequestRecord } from "../services/requestData";
import GroupedSwapOffers from "./GroupedSwapOffers";
import type { GroupedSwapClient } from "../services/groupedSwapOffers";

type NotificationKind = "assignment" | "swap" | "replacement" | "request" | "other";
type HistoryFilter = "all" | NotificationKind;
function getNotificationKind(title: string, body: string): NotificationKind {
  const value = `${title} ${body}`.toLowerCase();
  if (value.includes("replacement")) return "replacement";
  if (value.includes("swap") || value.includes("swapped")) return "swap";
  if (value.includes("availability") || value.includes("unavailable")) return "availability";
  return "assignment";
}
function getNotificationKindLabel(title: string, body: string): string {
  const kind = getNotificationKind(title, body);
  return kind === "replacement" ? "Replacement" : kind === "swap" ? "Swap" : kind === "availability" ? "Availability" : "Assignment";
}

type HistoryItem =
  | { key: string; kind: "notification"; date: string; notification: ServingNotificationRecord }
  | { key: string; kind: "request"; date: string; request: ServingRequestRecord };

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
  const pageSize = 5;
  const historyItems = useMemo<HistoryItem[]>(() => {
    const notificationItems: HistoryItem[] = notifications.map(notification => ({
      key: `notification:${notification.id}`,
      kind: "notification",
      date: notification.created_at,
      notification,
    }));
    const requestItems: HistoryItem[] = requests.map(request => ({
      key: `request:${request.id}`,
      kind: "request",
      date: request.reviewed_at ?? request.created_at,
      request,
    }));
    return [...notificationItems, ...requestItems].sort((a, b) => b.date.localeCompare(a.date));
  }, [notifications, requests]);
  const pageCount = Math.max(1, Math.ceil(historyItems.length / pageSize));
  const safePage = Math.min(historyPage, pageCount);
  const visibleItems = historyItems.slice((safePage - 1) * pageSize, safePage * pageSize);

  return <section className="servant-inbox">
    <div className="inbox-intro"><div><h2>Inbox</h2><p className="subtle">Assignment confirmations and replacement updates.</p></div><span className="inbox-unread-count">{unread} unread</span></div>
    {notificationSettings}
    <GroupedSwapOffers client={client} servantId={servantId} schedules={schedules} locationNames={locationNames} onMessage={onMessage}/>
    <div className="list-heading"><h3>Notification history</h3><span>{filteredItems.length} of {historyItems.length} recent</span></div>
    <nav className="servant-inbox-filters" aria-label="Filter Inbox history">
      {(["all","assignment","swap","replacement","request","other"] as HistoryFilter[]).map(filter=><button key={filter} type="button" className={historyFilter===filter?"selected":""} aria-pressed={historyFilter===filter} onClick={()=>selectFilter(filter)}>
        {filter==="all"?"All":getNotificationKindLabel(filter)} <span>{counts[filter]}</span>
      </button>)}
    </nav>
    {filteredItems.length > pageSize && <nav className="notification-pagination notification-pagination-top" aria-label="Notification history pages">
      <span>{`Showing ${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filteredItems.length)} of ${filteredItems.length} records`}</span>
      <div>
        <button type="button" disabled={safePage === 1} onClick={() => setHistoryPage(current => Math.max(1, current - 1))}><ChevronLeft size={14}/> Previous</button>
        <button type="button" className="notification-page-indicator" disabled aria-live="polite">Page {safePage} of {pageCount}</button>
        <button type="button" disabled={safePage === pageCount} onClick={() => setHistoryPage(current => Math.min(pageCount, current + 1))}>Next <ChevronRight size={14}/></button>
      </div>
    </nav>}
    {visibleItems.map(item => {
      if (item.kind === "notification") {
        const notification = item.notification;
        return <article className={`inbox-item ${notification.is_read ? "read" : "unread"}`} key={item.key} role="button" tabIndex={0}
          onClick={() => onNotificationRead(notification.id)}
          onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onNotificationRead(notification.id); } }}>
          <div className="inbox-item-icon"><ClipboardCheck size={19}/></div>
          <div className="inbox-item-body">
            <div className="inbox-item-title"><b>{notification.title}</b><span className={`notification-kind-pill ${getNotificationKind(notification.title, notification.body)}`}>{getNotificationKindLabel(notification.title, notification.body)}</span><span className={`inbox-status ${notification.is_read ? "approved" : "pending"}`}>{notification.is_read ? "Read" : "New"}</span></div>
            <p>{notification.body}</p><small>{fmtDateTime(notification.created_at)}</small>
          </div>
        </article>;
      }
      const request = item.request;
      const schedule = schedules.find(candidate => candidate.id === request.schedule_id);
      const status = String(request.status ?? "").toLowerCase();
      const reviewed = ["approved", "declined", "rejected"].includes(status);
      const approved = status === "approved";
      const wasRequester = request.requester_servant_id === servantId;
      const isRead = reads.some(marker => marker.request_id === request.id);
      return <article className={`inbox-item ${isRead ? "read" : "unread"}`} key={item.key}
        role="button" tabIndex={0}
        onClick={() => onRead(request.id)}
        onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onRead(request.id); } }}>
        <div className="inbox-item-icon"><ClipboardCheck size={19}/></div>
        <div className="inbox-item-body">
          <div className="inbox-item-title"><b>{request.request_type === "swap" ? "Swap request" : "Replacement request"}</b><span className={`inbox-status ${reviewed ? approved ? "approved" : "rejected" : "pending"}`}>{reviewed ? approved ? "Approved" : "Rejected" : "Pending"}</span></div>
          <p>{reviewed ? approved ? "Your swap request was approved by the administrator." : wasRequester ? "Your swap request was declined by the other servant." : "You declined this swap request." : "Your request is waiting for administrator review."}</p>
          <small>{schedule ? `${fmtDate(schedule.service_date)} · ${schedule.location_name} · ${schedule.service_name}` : "Schedule details unavailable"}</small>
          {request.details && <small>{request.details}</small>}
        </div>
      </article>;
    })}
    {filteredItems.length === 0 && <div className="empty-state"><ClipboardCheck size={28}/><b>No notifications yet</b><p>You'll be notified when assignments or requests change.</p></div>}
  </section>;
}
