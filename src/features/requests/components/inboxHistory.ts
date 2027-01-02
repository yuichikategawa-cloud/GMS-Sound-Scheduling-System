import type { ScheduleView, ServingNotificationRecord } from "../../../types.ts";
import type { ServingRequestReadMarker, ServingRequestRecord } from "../services/requestData.ts";

export type NotificationKind = "assignment" | "swap" | "replacement" | "request" | "availability" | "other";
export type HistoryFilter = "all" | NotificationKind;

export function getNotificationKind(title: string, body: string, type?: string): NotificationKind {
  const value = `${title} ${body} ${type ?? ""}`.toLowerCase();
  if (value.includes("replacement")) return "replacement";
  if (value.includes("swap") || value.includes("swapped")) return "swap";
  if (value.includes("availability") || value.includes("unavailable")) return "availability";
  if (value.includes("request") || value.includes("approved") || value.includes("declined")) return "request";
  if (value.includes("assignment") || value.includes("serving")) return "assignment";
  return "other";
}
export function getNotificationKindLabel(kind: NotificationKind): string {
  return kind === "replacement" ? "Replacement" : kind === "swap" ? "Swap" : kind === "request" ? "Request" : kind === "availability" ? "Availability" : kind === "assignment" ? "Assignment" : "Other";
}

export type HistoryItem =
  | { key: string; kind: "notification"; date: string; notification: ServingNotificationRecord; groupedNotifications: ServingNotificationRecord[] }
  | { key: string; kind: "request"; date: string; request: ServingRequestRecord };

export function getHistoryItemKind(item: HistoryItem): NotificationKind {
  if (item.kind === "request") return item.request.request_type === "swap" ? "swap" : "replacement";
  return getNotificationKind(item.notification.title, item.notification.body, item.notification.notification_type);
}


export function buildInboxHistory(notifications: ServingNotificationRecord[], requests: ServingRequestRecord[], schedules: ScheduleView[]): HistoryItem[] {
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
}
export function isInboxItemUnread(item: HistoryItem, reads: ServingRequestReadMarker[]): boolean {
  return item.kind === "notification" ? item.groupedNotifications.some(entry => !entry.is_read) : !reads.some(marker => marker.request_id === item.request.id);
}
export function countUnreadInboxItems(notifications: ServingNotificationRecord[], requests: ServingRequestRecord[], schedules: ScheduleView[], reads: ServingRequestReadMarker[]): number {
  return buildInboxHistory(notifications, requests, schedules).filter(item => isInboxItemUnread(item, reads)).length;
}
