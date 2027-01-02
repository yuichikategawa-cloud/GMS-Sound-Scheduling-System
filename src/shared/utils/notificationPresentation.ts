/** Presentation only: exact legacy templates; unknown messages remain unchanged. */
export function formatNotificationBody(body: string, fmtDate: (date: string) => string): string {
  return body.replace(/^Your swap request for (.+) on (\d{4}-\d{2}-\d{2}) was (approved|declined) by the administrator\.$/, (_, service, date, status) => `${service} · ${fmtDate(date)}. ${status === "approved" ? "Approved" : "Declined"} by administrator.`).replace(/^Your serving assignments were updated across the selected services\. (\d+) service\(s\) currently include you\. Open GMS to review your roles and confirm\.$/, (_, count) => count === "0" ? "No remaining assignments in the affected services." : `${count} ${count === "1" ? "service includes" : "services include"} you. Review your roles and confirm.`).replace(/^Your accepted swap was completed\. Review all updated assignments in your schedule\.$/, "Your schedule has been updated.").replace(/^Your serving schedule has been published with (\d+) service assignment\(s\)\. Open GMS to review all dates, locations and roles\.$/, (_, count) => `${count} serving ${count === "1" ? "assignment" : "assignments"}.`)
    .replace(/^Your assignment for (.+) on (\d{4}-\d{2}-\d{2}) has changed\. Please review your updated schedule\.$/, (_, service, date) => `${service} · ${fmtDate(date)}. Review your schedule.`)
    .replace(/^You have been assigned to (.+) at (\d{4}-\d{2}-\d{2}) \(([^)]+)\)\. Please review and confirm\.$/, (_, service, date, time) => `${service} · ${fmtDate(date)} · ${time}. Review and confirm.`)
    .replace(/^A servant has offered a complete grouped service exchange for (\d{4}-\d{2}-\d{2})\. Open your Inbox to accept the entire offer or decline it\.$/, (_, date) => `${fmtDate(date)}. Accept all services or decline.`)
    .replace(/^Your published schedule has been updated\. (\d+) service assignment\(s\) are now drafts\. Open GMS to review\.$/, (_, count) => `${count} ${count === "1" ? "assignment is" : "assignments are"} now in draft.`)
    .replace(/^Your assignment for (.+) on (\d{4}-\d{2}-\d{2}) has been changed\. Please review the updated schedule\.$/, (_, service, date) => `${service} · ${fmtDate(date)}. Review your schedule.`)
    .replace(/^The schedule for (.+) at (\d{4}-\d{2}-\d{2}) is now published\. Please review your assignment\.$/, (_, service, date) => `${service} · ${fmtDate(date)}. Review your assignment.`)
    .replace(/^The schedule for (.+) at (\d{4}-\d{2}-\d{2}) has been moved back to draft and is no longer final\.$/, (_, service, date) => `${service} · ${fmtDate(date)}. Schedule returned to draft.`)
    .replace(/^Your assignment for (.+) at (\d{4}-\d{2}-\d{2}) has been covered by (.+)\.$/, (_, service, date, name) => `${service} · ${fmtDate(date)}. Covered by ${name}.`)
    .replace(/^You have been assigned as replacement for (.+) in (.+) at (\d{4}-\d{2}-\d{2})\. Please confirm your assignment\.$/, (_, name, service, date) => `${service} · ${fmtDate(date)}. Replacing ${name}. Please confirm.`)
    .replace(/^The availability submission deadline is in (\d+) day\(s\)\. Please update your availability if needed\.$/, (_, count) => `Availability deadline in ${count} ${count === "1" ? "day" : "days"}. Update if needed.`)
    .replace(/^Today is the availability submission deadline\. Please update your availability if needed\.$/, "Availability deadline today. Update if needed.")
    .replace(/^Your request to remove the administrator-set availability entry for (\d{2} [A-Za-z]{3} \d{4}) was approved\. The availability entry has been removed\.$/, (_, date) => `${date} · Administrator-set availability removed.`)
    .replace(/^Your request to remove the administrator-set availability entry for (\d{2} [A-Za-z]{3} \d{4}) was declined\. The availability entry remains on your schedule\.$/, (_, date) => `${date} · Administrator-set availability remains unchanged.`)
    .replace(/^(\d+) pending assignment\(s\) were automatically confirmed for services tomorrow\.$/, (_, count) => `${count} pending ${count === "1" ? "assignment was" : "assignments were"} auto-confirmed for the following day.`)
    .replace(/^Your (.+?) assignment for (.+?) at (.+) on (\d{4}-\d{2}-\d{2}) was automatically confirmed at the D-1 checkpoint\.$/, (_, role, service, location, date) => `${service} · ${location} · ${fmtDate(date)} · ${role}. Auto-confirmed one day before service.`)
    .replace(/^(.+) submitted a swap request for (.+) on (\d{4}-\d{2}-\d{2})\.$/, (_, name, service, date) => `${name} · ${service} · ${fmtDate(date)}`)
    .replace(/^(.+) submitted (Unavailable|Available|Prefer not to serve) for (\d+) dates from (\d{2} [A-Za-z]{3} \d{4}) to (\d{2} [A-Za-z]{3} \d{4})\.$/, (_, name, status, count, start, end) => `${name} · ${status} · ${count} ${count === "1" ? "date" : "dates"} · ${start} – ${end}`);
}

/** Keep title normalization identical in administrator and servant history. */
export function formatNotificationTitle(title: string, kind: string, groupedCount = 1): string {
  switch (title) {
    case "Serving schedule published": return "Schedule published";
    case "Serving schedule unpublished": return "Schedule unpublished";
    case "Assignment automatically confirmed": return groupedCount > 1 ? "Auto-confirmed assignments" : "Auto-confirmed assignment";
    case "D-1 assignments automatically confirmed": return "Auto-confirmed assignments";
    case "Serving assignments updated": return "Assignments updated";
    case "Grouped swap completed": return "Swap completed";
    case "Grouped swap offer received": return "Swap offer received";
    case "Servant availability updated": return "Availability updated";
    case "Request approved": return kind === "swap" ? "Swap approved" : kind === "replacement" ? "Replacement approved" : title;
    case "Request declined": return kind === "swap" ? "Swap declined" : kind === "replacement" ? "Replacement declined" : title;
    case "New serving assignment": return groupedCount > 1 ? "New assignments" : "New assignment";
    case "Serving assignment changed": return groupedCount > 1 ? "Assignments changed" : "Assignment changed";
    default: return title;
  }
}
