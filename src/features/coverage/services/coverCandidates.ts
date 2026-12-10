import type { ScheduleView, Servant } from "../../../types";
import type { AvailabilityRecord, ServingPreferenceRecord, ServingRequestRecord } from "../../../shared/contracts/scheduling.ts";
import { getAvailabilityStatusForDate } from "../../../shared/scheduling/availabilityStatus";
import { countAssignedUniqueServingDaysForMonth, countUniqueServingDaysForMonth } from "../../../shared/scheduling/servingDayWorkload";

export type CoverCandidate = {
  servant: Servant;
  availability: AvailabilityRecord["status"] | null;
  monthlyServingDays: number;
  projectedServingDays: number;
  notes: string[];
};

function minutes(time: string): number {
  const [hours = "0", mins = "0"] = String(time).slice(0, 5).split(":");
  return Number(hours) * 60 + Number(mins);
}

/** Returns the adjacent calendar dates without depending on the browser timezone. */
function getAdjacentDateKeys(dateKey: string): Set<string> {
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return new Set();
  return new Set([-1, 1].map(offset => {
    const adjacent = new Date(date);
    adjacent.setUTCDate(adjacent.getUTCDate() + offset);
    return adjacent.toISOString().slice(0, 10);
  }));
}

function eligibleForPreference(
  candidateId: string,
  schedule: ScheduleView,
  preferences: readonly ServingPreferenceRecord[],
): boolean {
  const activeRules = preferences.filter(rule =>
    rule.servant_id === candidateId && rule.active !== false,
  );
  const effectiveRules = activeRules.filter(rule =>
    (!rule.effective_from || rule.effective_from <= schedule.service_date) &&
    (!rule.effective_until || rule.effective_until >= schedule.service_date),
  );
  const weekday = new Date(`${schedule.service_date}T12:00:00`).getDay();
  const timeRules = effectiveRules.filter(rule => rule.rule_type === "allowed_time_window");
  const scopeRules = effectiveRules.filter(rule => rule.rule_type === "allowed_service_scope");

  // Match the database resolver: an exact-date rule is an allow-list for its
  // own church/service scope, regardless of the rule's date. If such a rule
  // exists, that scope is allowed only on one of its configured dates. Rules
  // for another church/service must not affect this service.
  const exactDateScopeRules = activeRules.filter(rule =>
    rule.rule_type === "allowed_specific_service_date" &&
    rule.location_id === schedule.location_id &&
    (rule.service_names ?? []).includes(schedule.service_name),
  );

  const timeAllowed = !timeRules.length || timeRules.some(rule =>
    (!rule.days_of_week?.length || rule.days_of_week.includes(weekday)) &&
    schedule.start_time.slice(0, 5) >= String(rule.start_time).slice(0, 5) &&
    schedule.end_time.slice(0, 5) <= String(rule.end_time).slice(0, 5),
  );
  const serviceAllowed = exactDateScopeRules.length
    ? exactDateScopeRules.some(rule => rule.specific_service_date === schedule.service_date)
    : !scopeRules.length || scopeRules.some(rule =>
      rule.location_id === schedule.location_id &&
      (!rule.service_names?.length || rule.service_names.includes(schedule.service_name)),
    );
  return timeAllowed && serviceAllowed;
}

function qualificationMatches(servant: Servant, schedule: ScheduleView, role: string): boolean {
  const locationRoles = servant.qualified_roles_by_location;
  if (locationRoles) {
    return Array.isArray(locationRoles[schedule.location_id]) &&
      locationRoles[schedule.location_id].includes(role as never);
  }
  return !Array.isArray(servant.qualified_roles) || servant.qualified_roles.includes(role as never);
}

/**
 * A replacement request may represent a complete same-day assignment block.
 * Legacy requests without assignment_ids continue to resolve as one service.
 */
export function getReplacementRequestEntries(
  request: ServingRequestRecord,
  schedules: readonly ScheduleView[],
): Array<{ schedule: ScheduleView; assignment: ScheduleView["assignments"][number] }> {
  const assignmentIds = request.assignment_ids?.length
    ? [...request.assignment_ids]
    : request.assignment_id ? [request.assignment_id] : [];
  if (!assignmentIds.length || new Set(assignmentIds).size !== assignmentIds.length) return [];

  const entries = assignmentIds.map(id => {
    for (const schedule of schedules) {
      const assignment = schedule.assignments.find(item => item.id === id);
      if (assignment) return { schedule, assignment };
    }
    return null;
  });

  // Never show candidates for a partial bundle when one requested assignment
  // is absent from the loaded schedule data. The database treats the bundle as
  // atomic, so the admin UI must do the same.
  if (entries.some(entry => entry === null)) return [];
  return entries as Array<{ schedule: ScheduleView; assignment: ScheduleView["assignments"][number] }>;
}

/** Finds servants who can cover every service in a replacement bundle. */
export function findCoverCandidates(
  request: ServingRequestRecord,
  schedule: ScheduleView | undefined,
  schedules: readonly ScheduleView[],
  servants: readonly Servant[],
  availability: readonly AvailabilityRecord[],
  preferences: readonly ServingPreferenceRecord[],
): CoverCandidate[] {
  if (!schedule || !request.assignment_id) return [];
  const entries = getReplacementRequestEntries(request, schedules);
  if (!entries.length || !entries.some(entry => entry.assignment.id === request.assignment_id)) return [];
  const sourceDate = entries[0].schedule.service_date;
  const sourceLocation = entries[0].schedule.location_id;
  if (entries.some(({ schedule: item, assignment }) =>
    !assignment.id ||
    assignment.servant_id !== request.requester_servant_id ||
    item.service_date !== sourceDate ||
    item.location_id !== sourceLocation
  )) return [];

  const candidates: CoverCandidate[] = [];
  for (const servant of servants) {
    if (!servant.active || servant.id === request.requester_servant_id) continue;

    const allServicesEligible = entries.every(({ schedule: item, assignment }) => {
      const availabilityStatus = getAvailabilityStatusForDate(servant.id, item.service_date, availability, {
        preferences,
        locationId: item.location_id,
        serviceName: item.service_name,
      });
      return qualificationMatches(servant, item, assignment.role) &&
        eligibleForPreference(servant.id, item, preferences) &&
        availabilityStatus !== "unavailable" &&
        !item.assignments.some(existing =>
          existing.id !== assignment.id && existing.servant_id === servant.id
        );
    });
    if (!allServicesEligible) continue;

    const sameDateAssignments = schedules.filter(item =>
      item.service_date === sourceDate &&
      item.assignments.some(assignment => assignment.servant_id === servant.id)
    );
    if (sameDateAssignments.some(item => item.location_id !== sourceLocation)) continue;
    if (sameDateAssignments.some(item =>
      entries.some(({ schedule: target }) =>
        minutes(target.start_time) < minutes(item.end_time) &&
        minutes(target.end_time) > minutes(item.start_time)
      )
    )) continue;

    // Match the database resolver: a servant may not exceed four distinct
    // services on this date after receiving the complete replacement bundle.
    const sameDayServiceCount = new Set(sameDateAssignments.map(item => item.id)).size;
    const replacementServiceCount = new Set(entries.map(entry => entry.schedule.id)).size;
    if (sameDayServiceCount + replacementServiceCount > 4) continue;

    // The database resolver also rejects a replacement if the selected
    // servant is assigned on the previous or following calendar day.
    const adjacentDates = getAdjacentDateKeys(sourceDate);
    if (schedules.some(item =>
      adjacentDates.has(item.service_date) &&
      item.assignments.some(assignment => assignment.servant_id === servant.id)
    )) continue;

    const assignedDates = schedules
      .filter(item => item.assignments.some(assignment =>
        assignment.servant_id === servant.id && assignment.confirmation_status !== "declined"
      ))
      .map(item => item.service_date);
    const monthlyServingDays = countAssignedUniqueServingDaysForMonth(assignedDates, sourceDate);
    const projectedServingDays = countUniqueServingDaysForMonth(assignedDates, sourceDate);
    const serviceStatuses = entries.map(({ schedule: item }) =>
      getAvailabilityStatusForDate(servant.id, item.service_date, availability, {
        preferences,
        locationId: item.location_id,
        serviceName: item.service_name,
      })
    );
    const availabilityStatus: CoverCandidate["availability"] = serviceStatuses.every(status => status === "available")
      ? "available"
      : serviceStatuses.some(status => status === "prefer_not")
        ? "prefer_not"
        : null;
    const workloadLabel = monthlyServingDays === projectedServingDays
      ? `${monthlyServingDays} scheduled days this month`
      : `${monthlyServingDays} scheduled days → ${projectedServingDays} if assigned`;
    const notes = [
      availabilityStatus === "available" ? "Marked available" :
        availabilityStatus === "prefer_not" ? "Prefers not to serve on this date" :
          "No availability response",
      workloadLabel,
    ];
    const softLimit = servant.monthly_serving_day_soft_limit;
    if (typeof softLimit === "number" && projectedServingDays > softLimit) {
      notes.push(`Soft limit ${projectedServingDays}/${softLimit}`);
    }
    candidates.push({ servant, availability: availabilityStatus, monthlyServingDays, projectedServingDays, notes });
  }

  return candidates.sort((left, right) =>
    (left.availability === "available" ? 0 : left.availability === "prefer_not" ? 2 : 1) -
      (right.availability === "available" ? 0 : right.availability === "prefer_not" ? 2 : 1) ||
    left.projectedServingDays - right.projectedServingDays ||
    left.servant.full_name.localeCompare(right.servant.full_name)
  );
}
