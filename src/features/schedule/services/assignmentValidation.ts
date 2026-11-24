import type { ScheduleView } from "../../../types.ts";
import {
  validateScheduleEligibility,
  type ScheduleRoleSelection,
  type ServingPreferenceRule
} from "./eligibility.ts";

export type AssignmentAvailabilityEntry = {
  servant_id: string;
  service_date: string;
  status: string;
  /** Virtual rows expanded from recurring availability rules. */
  is_recurring?: boolean;
  service_scope_mode?: "all" | "only" | "except";
  service_names?: string[] | null;
};

export type ResolvedAvailabilityStatus = "available" | "unavailable" | "prefer_not" | "unknown";

export type ServiceScopedAvailabilityOverride = {
  preferences: readonly ServingPreferenceRule[];
  locationId: string;
  serviceName: string;
};

/**
 * Explicit date submissions take precedence over virtual recurrence rows.
 * An exact-date allowed church/service preference can also override a
 * recurring Unavailable rule, but only for that exact service. An explicit
 * date-specific Unavailable submission remains a hard block.
 */
export function getAvailabilityStatusForDate(
  servantId: string,
  serviceDate: string,
  availability: readonly AssignmentAvailabilityEntry[],
  serviceScope?: ServiceScopedAvailabilityOverride,
): ResolvedAvailabilityStatus {
  const matching = availability.filter(entry => {
    if (entry.servant_id !== servantId || entry.service_date !== serviceDate) return false;
    if (entry.is_recurring !== true) return true;
    const mode = entry.service_scope_mode ?? "all";
    const names = entry.service_names ?? [];
    if (mode === "only") return !!serviceScope && names.includes(serviceScope.serviceName);
    if (mode === "except") return !serviceScope || !names.includes(serviceScope.serviceName);
    return true;
  });
  const dated = matching.filter(entry => entry.is_recurring !== true);

  if (dated.some(entry => entry.status === "available")) return "available";
  if (dated.some(entry => entry.status === "unavailable")) return "unavailable";

  const hasRecurringUnavailable = matching.some(entry =>
    entry.is_recurring === true && entry.status === "unavailable"
  );
  if (hasRecurringUnavailable) {
    const exactServiceException = serviceScope?.preferences.some(rule =>
      rule.servant_id === servantId &&
      rule.active !== false &&
      rule.rule_type === "allowed_specific_service_date" &&
      rule.specific_service_date === serviceDate &&
      rule.location_id === serviceScope.locationId &&
      (rule.service_names ?? []).includes(serviceScope.serviceName)
    ) ?? false;
    if (exactServiceException) {
      return dated.some(entry => entry.status === "prefer_not") ? "prefer_not" : "available";
    }
    return "unavailable";
  }

  if (dated.some(entry => entry.status === "prefer_not")) return "prefer_not";
  if (matching.some(entry => entry.status === "prefer_not")) return "prefer_not";
  return "unknown";
}
export type ScheduleAssignmentConflict = { servantId: string; schedule: ScheduleView };
export type HighWorkloadWarning = { servantId: string; days: number };
export type ScheduleAssignmentValidationInput = {
  selected: ScheduleRoleSelection[];
  serviceDate: string;
  locationId: string;
  serviceName: string;
  startTime: string;
  endTime: string;
  schedules: ScheduleView[];
  availability: AssignmentAvailabilityEntry[];
  preferences: ServingPreferenceRule[];
  editingScheduleId?: string | null;
};
export type ScheduleAssignmentValidationResult = {
  duplicateServantId: string | null;
  blockedServantIds: string[];
  crossChurchConflicts: ScheduleAssignmentConflict[];
  overlappingConflicts: ScheduleAssignmentConflict[];
  unavailableServantIds: string[];
  preferNotServantIds: string[];
  highWorkload: HighWorkloadWarning[];
};
function toMinutes(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}
function getThirtyDayCutoff(serviceDate: string): string {
  return new Date(new Date(`${serviceDate}T12:00:00`).getTime() - 30 * 86400000).toLocaleDateString("en-CA");
}
export function validateScheduleAssignment(input: ScheduleAssignmentValidationInput): ScheduleAssignmentValidationResult {
  const eligibility = validateScheduleEligibility({
    selected: input.selected, serviceDate: input.serviceDate, locationId: input.locationId,
    serviceName: input.serviceName, startTime: input.startTime, endTime: input.endTime,
    preferences: input.preferences
  });
  const crossChurchConflicts = input.selected.flatMap(entry => {
    const other = input.schedules.find(schedule =>
      schedule.service_date === input.serviceDate && schedule.location_id !== input.locationId &&
      schedule.id !== input.editingScheduleId &&
      schedule.assignments.some(assignment => assignment.servant_id === entry.id));
    return other ? [{ servantId: entry.id, schedule: other }] : [];
  });
  const overlappingConflicts = input.selected.flatMap(entry => {
    const other = input.schedules.find(schedule =>
      schedule.service_date === input.serviceDate && schedule.location_id === input.locationId &&
      schedule.id !== input.editingScheduleId &&
      schedule.assignments.some(assignment => assignment.servant_id === entry.id) &&
      toMinutes(input.startTime) < toMinutes(schedule.end_time) &&
      toMinutes(input.endTime) > toMinutes(schedule.start_time));
    return other ? [{ servantId: entry.id, schedule: other }] : [];
  });
  const unavailableServantIds = input.selected.filter(entry =>
    getAvailabilityStatusForDate(entry.id, input.serviceDate, input.availability, {
      preferences: input.preferences,
      locationId: input.locationId,
      serviceName: input.serviceName,
    }) === "unavailable"
  ).map(entry => entry.id);
  const preferNotServantIds = input.selected.filter(entry =>
    getAvailabilityStatusForDate(entry.id, input.serviceDate, input.availability, {
      preferences: input.preferences,
      locationId: input.locationId,
      serviceName: input.serviceName,
    }) === "prefer_not"
  ).map(entry => entry.id);
  const thirtyDayCutoff = getThirtyDayCutoff(input.serviceDate);
  const highWorkload = input.selected.flatMap(entry => {
    const days = new Set(input.schedules.filter(schedule =>
      schedule.service_date < input.serviceDate && schedule.service_date >= thirtyDayCutoff &&
      schedule.assignments.some(assignment => assignment.servant_id === entry.id)
    ).map(schedule => schedule.service_date)).size;
    return days >= 5 ? [{ servantId: entry.id, days }] : [];
  });
  return { duplicateServantId: eligibility.duplicateServantId, blockedServantIds: eligibility.blockedServantIds,
    crossChurchConflicts, overlappingConflicts, unavailableServantIds, preferNotServantIds, highWorkload };
}
