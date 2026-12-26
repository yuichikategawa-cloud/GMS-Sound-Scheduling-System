import type { Role, ScheduleView, Servant } from "../../../types.ts";
import type { AssignmentAvailabilityEntry } from "./assignmentValidation.ts";
import {
  buildAvailabilityStatusIndex,
  getAvailabilityStatusForDateFromIndex,
  type AvailabilityStatusIndex,
} from "../../../shared/scheduling/availabilityStatus.ts";
import type { ServingPreferenceRule } from "./eligibility.ts";
import type { MonthlyScheduleSlot } from "./monthlyScheduleGeneration.ts";
import { countUniqueServingDaysForMonth } from "./servingDayWorkload.ts";

export type MonthlyHistoricalServantProfile = {
  servant_id: string;
  primary_role?: Role | null;
  role_counts?: Partial<Record<Role, number>>;
  historical_assignments?: number;
  historical_serving_days?: number;
  history_as_of?: string;
};

export type MonthlyGeneratedAssignment = {
  schedule_key: string;
  schedule_id: string | null;
  service_date: string;
  location_id: string;
  service_name: string;
  start_time: string;
  end_time: string;
  role: Role;
  servant_id: string;
  servant_name: string;
  preview_manual?: boolean;
  preview_team?: boolean;
  preview_service_eligibility_override?: boolean;
};

export type MonthlyUnfilledPositionReason =
  | "published_service"
  | "pending_request"
  | "preexisting_conflict"
  | "declined_assignment"
  | "no_active_servants"
  | "no_auto_assignable_servants"
  | "unavailable"
  | "serving_preference"
  | "cross_church_conflict"
  | "consecutive_day_conflict"
  | "daily_service_limit"
  | "service_sequence_gap"
  | "overlapping_service"
  | "serving_restriction"
  | "no_eligible_candidate"
  | "role_not_qualified"
  | "service_not_allowed";

export type MonthlyUnfilledPosition = {
  schedule_key: string;
  schedule_id: string | null;
  service_date: string;
  location_id: string;
  service_name: string;
  role: Role;
  required: boolean;
  reason: MonthlyUnfilledPositionReason;
  blocked_candidate_count: number;
};

export type MonthlyServantWorkload = {
  servant_id: string;
  servant_name: string;
  existing_assignments: number;
  generated_assignments: number;
  total_assignments: number;
  serving_days: number;
  eligible_opportunities: number;
  utilization: number;
  monthly_serving_day_soft_limit?: number | null;
  recent_60_day_assignments: number;
  recent_60_day_days: number;
  historical_assignments: number;
  historical_serving_days: number;
  role_counts: Record<Role, number>;
  prefer_not_assignments: number;
};

export type MonthlyAssignmentOptimizerInput = {
  slots: readonly MonthlyScheduleSlot[];
  servants: readonly Servant[];
  availability: readonly AssignmentAvailabilityEntry[];
  preferences: readonly ServingPreferenceRule[];
  schedules: readonly ScheduleView[];
  historicalProfiles?: readonly MonthlyHistoricalServantProfile[];
  includeAssistant?: boolean;
  dataErrors?: readonly string[];
  autoAssignmentExcludedServantIds?: readonly string[];
};

export type MonthlyAssignmentOptimizerResult =
  | {
      ok: true;
      assignments: MonthlyGeneratedAssignment[];
      unfilledPositions: MonthlyUnfilledPosition[];
      workloads: MonthlyServantWorkload[];
      warnings: string[];
      preferNotWarnings: string[];
      lockedAssignmentCount: number;
      generatedAssignmentCount: number;
      requiredPositionCount: number;
      filledRequiredPositionCount: number;
      unfilledRequiredPositionCount: number;
      generatedAssistantCount: number;
      unfilledOptionalAssistantCount: number;
      skippedServiceCount: number;
      frozenScheduleKeys: string[];
      declinedAssignmentCount: number;
    }
  | {
      ok: false;
      reason: "data_unavailable" | "no_service_slots" | "final_validation_failed";
      errors?: string[];
    };

type AssignmentCommitment = {
  slot_key: string;
  schedule_id: string | null;
  service_date: string;
  location_id: string;
  service_name: string;
  start_time: string;
  end_time: string;
  role: Role;
  servant_id: string;
  confirmation_status?: string;
  source: "existing" | "generated" | "preview_manual" | "preview_team";
};

type RolePosition = {
  slot: MonthlyScheduleSlot;
  role: Role;
  required: boolean;
};

type BlockReason =
  | "inactive"
  | "unavailable"
  | "serving_preference"
  | "already_in_service"
  | "cross_church"
  | "overlap"
  | "consecutive_day"
  | "daily_service_limit"
  | "service_sequence_gap"
  | "role_not_qualified"
  | "service_not_allowed";

const REQUIRED_ROLES: Role[] = ["FOH", "Monitor"];
export const MAX_SERVICES_PER_DAY = 4;
const ALL_ROLES: Role[] = ["FOH", "Monitor", "Assistant"];

function dateMinusDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(year, month - 1, day, 12, 0, 0, 0);
  value.setDate(value.getDate() - days);
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0"),
  ].join("-");
}

function toMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value ?? "").trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

function intervalsOverlap(
  firstStart: string,
  firstEnd: string,
  secondStart: string,
  secondEnd: string,
): boolean {
  const a = toMinutes(firstStart);
  const b = toMinutes(firstEnd);
  const c = toMinutes(secondStart);
  const d = toMinutes(secondEnd);
  return a !== null && b !== null && c !== null && d !== null && a < d && b > c;
}

function dateWeekStart(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(year, month - 1, day, 12, 0, 0, 0);
  const weekday = value.getDay();
  value.setDate(value.getDate() - (weekday === 0 ? 1 : 0));
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0"),
  ].join("-");
}

function addCommitment(
  target: Map<string, AssignmentCommitment>,
  commitment: AssignmentCommitment,
): void {
  const slotIdentifier = commitment.schedule_id
    ? "schedule:" + commitment.schedule_id
    : "slot:" + commitment.slot_key;
  const key = slotIdentifier + "|" + commitment.servant_id + "|" + commitment.role;
  if (!target.has(key)) target.set(key, commitment);
}

function buildExistingCommitments(
  input: MonthlyAssignmentOptimizerInput,
): AssignmentCommitment[] {
  const commitments = new Map<string, AssignmentCommitment>();

  for (const schedule of input.schedules) {
    for (const assignment of schedule.assignments) {
      if (!assignment.servant_id) continue;
      addCommitment(commitments, {
        slot_key: schedule.service_date + "|" + schedule.location_id + "|" + schedule.service_name,
        schedule_id: schedule.id,
        service_date: schedule.service_date,
        location_id: schedule.location_id,
        service_name: schedule.service_name,
        start_time: schedule.start_time,
        end_time: schedule.end_time,
        role: assignment.role,
        servant_id: assignment.servant_id,
        confirmation_status: assignment.confirmation_status,
        source: "existing",
      });
    }
  }

  for (const slot of input.slots) {
    for (const assignment of slot.assignments) {
      if (!assignment.servant_id) continue;
      addCommitment(commitments, {
        slot_key: slot.key,
        schedule_id: slot.schedule_id,
        service_date: slot.service_date,
        location_id: slot.location_id,
        service_name: slot.service_name,
        start_time: slot.start_time,
        end_time: slot.end_time,
        role: assignment.role,
        servant_id: assignment.servant_id,
        confirmation_status: assignment.confirmation_status,
        source: assignment.preview_team ? "preview_team" : assignment.preview_manual ? "preview_manual" : "existing",
      });
    }
  }

  return [...commitments.values()];
}

function activePreferences(
  servantId: string,
  serviceDate: string,
  preferences: readonly ServingPreferenceRule[],
): ServingPreferenceRule[] {
  return preferences.filter((rule) =>
    rule.servant_id === servantId &&
    rule.active !== false &&
    (!rule.effective_from || rule.effective_from <= serviceDate) &&
    (!rule.effective_until || rule.effective_until >= serviceDate)
  );
}

function hasPreferenceRestriction(
  servantId: string,
  slot: MonthlyScheduleSlot,
  preferences: readonly ServingPreferenceRule[],
): boolean {
  const applicable = activePreferences(servantId, slot.service_date, preferences);
  const weekday = new Date(slot.service_date + "T12:00:00").getDay();
  const timeRules = applicable.filter((rule) => rule.rule_type === "allowed_time_window");
  const serviceRules = applicable.filter((rule) => rule.rule_type === "allowed_service_scope");

  const timeAllowed = !timeRules.length || timeRules.some((rule) => {
    const start = rule.start_time ? String(rule.start_time).slice(0, 5) : "";
    const end = rule.end_time ? String(rule.end_time).slice(0, 5) : "";
    return Boolean(start && end) &&
      (!rule.days_of_week?.length || rule.days_of_week.includes(weekday)) &&
      slot.start_time.slice(0, 5) >= start &&
      slot.end_time.slice(0, 5) <= end;
  });

  const specificDateRules = preferences.filter((rule) =>
    rule.servant_id === servantId &&
    rule.active !== false &&
    rule.rule_type === "allowed_specific_service_date" &&
    rule.location_id === slot.location_id &&
    (rule.service_names?.length ? rule.service_names.includes(slot.service_name) : false)
  );

  const serviceAllowed = specificDateRules.length
    ? specificDateRules.some((rule) => rule.specific_service_date === slot.service_date)
    : !serviceRules.length || serviceRules.some((rule) =>
        rule.location_id === slot.location_id &&
        (!rule.service_names?.length || rule.service_names.includes(slot.service_name))
      );

  return !timeAllowed || !serviceAllowed;
}

function availabilityStatus(
  servantId: string,
  serviceDate: string,
  availabilityIndex: AvailabilityStatusIndex,
  preferences: readonly ServingPreferenceRule[],
  locationId: string,
  serviceName: string,
): "unavailable" | "prefer_not" | "available" | "unknown" {
  return getAvailabilityStatusForDateFromIndex(servantId, serviceDate, availabilityIndex, {
    preferences,
    locationId,
    serviceName,
  });
}

function isRoleQualified(servant: Servant, role: Role, locationId: string): boolean {
  const byLocation = servant.qualified_roles_by_location;
  if (byLocation) {
    // An explicit empty/missing church entry is a hard "not qualified" result.
    const qualifiedAtLocation = byLocation[locationId];
    return Array.isArray(qualifiedAtLocation) && qualifiedAtLocation.includes(role);
  }
  const legacyRoles = servant.qualified_roles;
  // Preserve the old global behavior only for legacy/test inputs that have not
  // been hydrated with the church-specific role matrix.
  return !Array.isArray(legacyRoles) || legacyRoles.includes(role);
}

/** Missing service rules are unrestricted; an explicit empty list permits none. */
export function isServantAllowedForRoleService(
  servant: Servant,
  role: Role,
  locationId: string,
  serviceName: string,
): boolean {
  const roleRules = servant.service_eligibility_by_location_role?.[locationId];
  if (!roleRules || !Object.prototype.hasOwnProperty.call(roleRules, role)) return true;
  return roleRules[role]?.includes(serviceName) ?? false;
}

function numberedServiceIndex(serviceName: string): number | null {
  const match = /(?:^| - )Service ([1-9]\d*)$/i.exec(serviceName.trim());
  return match ? Number(match[1]) : null;
}

function createsServiceSequenceGap(
  servantId: string,
  slot: MonthlyScheduleSlot,
  commitments: readonly AssignmentCommitment[],
): boolean {
  const candidateNumber = numberedServiceIndex(slot.service_name);
  if (candidateNumber === null) return false;

  const assignedNumbers = new Set<number>();
  for (const commitment of commitments) {
    if (
      commitment.servant_id !== servantId ||
      commitment.service_date !== slot.service_date ||
      commitment.location_id !== slot.location_id ||
      commitment.confirmation_status === "declined"
    ) continue;
    const number = numberedServiceIndex(commitment.service_name);
    if (number !== null) assignedNumbers.add(number);
  }

  assignedNumbers.add(candidateNumber);
  const ordered = [...assignedNumbers].sort((first, second) => first - second);
  return ordered.some((number, index) =>
    index > 0 && number - ordered[index - 1] > 1
  );
}

function commitmentServiceKey(commitment: AssignmentCommitment): string {
  return commitment.schedule_id
    ? "schedule:" + commitment.schedule_id
    : "slot:" + commitment.slot_key;
}

function getBlockReasons(
  servant: Servant,
  slot: MonthlyScheduleSlot,
  commitments: readonly AssignmentCommitment[],
  availabilityIndex: AvailabilityStatusIndex,
  preferences: readonly ServingPreferenceRule[],
  role?: Role,
): BlockReason[] {
  const reasons: BlockReason[] = [];
  if (servant.active !== true) reasons.push("inactive");
  if (role && !isRoleQualified(servant, role, slot.location_id)) reasons.push("role_not_qualified");
  // Service allow-lists describe recurring template services only. One-off and
  // special schedule instances remain eligible for automatic assignment, while
  // church qualification, availability and conflict checks still apply.
  if (
    role &&
    slot.template_id !== null &&
    slot.is_special !== true &&
    !isServantAllowedForRoleService(servant, role, slot.location_id, slot.service_name)
  ) {
    reasons.push("service_not_allowed");
  }

  if (availabilityStatus(servant.id, slot.service_date, availabilityIndex, preferences, slot.location_id, slot.service_name) === "unavailable") {
    reasons.push("unavailable");
  }

  if (hasPreferenceRestriction(servant.id, slot, preferences)) {
    reasons.push("serving_preference");
  }

  const previousDay = dateMinusDays(slot.service_date, 1);
  const nextDay = dateMinusDays(slot.service_date, -1);
  const servedOnAdjacentDay = commitments.some((commitment) =>
    commitment.servant_id === servant.id &&
    commitment.confirmation_status !== "declined" &&
    (commitment.service_date === previousDay || commitment.service_date === nextDay)
  );
  if (servedOnAdjacentDay) reasons.push("consecutive_day");

  const sameDayServiceKeys = new Set(
    commitments
      .filter((commitment) =>
        commitment.servant_id === servant.id &&
        commitment.service_date === slot.service_date &&
        commitment.confirmation_status !== "declined"
      )
      .map(commitmentServiceKey),
  );
  if (
    !sameDayServiceKeys.has(
      slot.schedule_id ? "schedule:" + slot.schedule_id : "slot:" + slot.key
    ) &&
    sameDayServiceKeys.size >= MAX_SERVICES_PER_DAY
  ) {
    reasons.push("daily_service_limit");
  }

  if (createsServiceSequenceGap(servant.id, slot, commitments)) {
    reasons.push("service_sequence_gap");
  }

  for (const commitment of commitments) {
    if (commitment.servant_id !== servant.id) continue;

    const sameSlot = (slot.schedule_id && commitment.schedule_id === slot.schedule_id) ||
      commitment.slot_key === slot.key;
    if (sameSlot) {
      reasons.push("already_in_service");
      continue;
    }

    if (commitment.service_date !== slot.service_date) continue;

    if (commitment.location_id !== slot.location_id) {
      reasons.push("cross_church");
      continue;
    }

    if (intervalsOverlap(
      slot.start_time,
      slot.end_time,
      commitment.start_time,
      commitment.end_time,
    )) {
      reasons.push("overlap");
    }
  }

  return [...new Set(reasons)];
}

function roleProfileFor(
  servantId: string,
  inputProfiles: ReadonlyMap<string, MonthlyHistoricalServantProfile>,
  derivedRoleCounts: ReadonlyMap<string, Record<Role, number>>,
): MonthlyHistoricalServantProfile {
  const supplied = inputProfiles.get(servantId);
  const suppliedRoleCounts = supplied?.role_counts ?? {};
  const currentRoleCounts = derivedRoleCounts.get(servantId) ?? { FOH: 0, Monitor: 0, Assistant: 0 };
  const roleCounts: Record<Role, number> = {
    FOH: Math.max(suppliedRoleCounts.FOH ?? 0, currentRoleCounts.FOH),
    Monitor: Math.max(suppliedRoleCounts.Monitor ?? 0, currentRoleCounts.Monitor),
    Assistant: Math.max(suppliedRoleCounts.Assistant ?? 0, currentRoleCounts.Assistant),
  };
  const primaryRole = supplied?.primary_role ??
    ALL_ROLES
      .filter((role) => (roleCounts[role] ?? 0) > 0)
      .sort((first, second) =>
        (roleCounts[second] ?? 0) - (roleCounts[first] ?? 0) ||
        ALL_ROLES.indexOf(first) - ALL_ROLES.indexOf(second)
      )[0] ??
    null;

  return {
    servant_id: servantId,
    primary_role: primaryRole,
    role_counts: roleCounts,
    historical_assignments: supplied?.historical_assignments ?? 0,
    historical_serving_days: supplied?.historical_serving_days ?? 0,
    history_as_of: supplied?.history_as_of,
  };
}

function deriveRecentRoleCounts(
  schedules: readonly ScheduleView[],
  monthStart: string,
): Map<string, Record<Role, number>> {
  const cutoff = dateMinusDays(monthStart, 180);
  const result = new Map<string, Record<Role, number>>();

  for (const schedule of schedules) {
    if (schedule.service_date < cutoff || schedule.service_date >= monthStart) continue;
    for (const assignment of schedule.assignments) {
      if (!assignment.servant_id || assignment.confirmation_status === "declined") continue;
      const counts = result.get(assignment.servant_id) ?? { FOH: 0, Monitor: 0, Assistant: 0 };
      counts[assignment.role] += 1;
      result.set(assignment.servant_id, counts);
    }
  }

  return result;
}

function calculateConsecutiveWeekends(
  servantId: string,
  currentDate: string,
  commitments: readonly AssignmentCommitment[],
): number {
  const servedWeekends = new Set(
    commitments
      .filter((item) => item.servant_id === servantId && item.service_date < currentDate)
      .map((item) => dateWeekStart(item.service_date)),
  );

  let streak = 0;
  let cursor = dateWeekStart(currentDate);
  for (let index = 0; index < 12; index += 1) {
    cursor = dateMinusDays(cursor, 7);
    if (!servedWeekends.has(cursor)) break;
    streak += 1;
  }
  return streak;
}

function scoreCandidate(
  servant: Servant,
  position: RolePosition,
  commitments: readonly AssignmentCommitment[],
  opportunities: ReadonlyMap<string, Set<string>>,
  profiles: ReadonlyMap<string, MonthlyHistoricalServantProfile>,
  derivedRoleCounts: ReadonlyMap<string, Record<Role, number>>,
  availabilityIndex: AvailabilityStatusIndex,
  preferences: readonly ServingPreferenceRule[],
  month: string,
): number {
  const workloadCommitments = commitments.filter((item) => item.confirmation_status !== "declined");
  const monthCommitments = workloadCommitments.filter((item) =>
    item.servant_id === servant.id && item.service_date.startsWith(month)
  );
  const monthAssignments = monthCommitments.length;
  const monthServingDays = countUniqueServingDaysForMonth(
    monthCommitments.map((item) => item.service_date),
    position.slot.service_date,
  );
  const opportunityCount = Math.max(1, opportunities.get(servant.id)?.size ?? 0);
  const utilization = monthAssignments / opportunityCount;
  const sameDayAssignments = workloadCommitments.filter((item) =>
    item.servant_id === servant.id && item.service_date === position.slot.service_date
  ).length;
  const currentWeekendAssignments = workloadCommitments.filter((item) =>
    item.servant_id === servant.id &&
    item.service_date !== position.slot.service_date &&
    dateWeekStart(item.service_date) === dateWeekStart(position.slot.service_date)
  ).length;
  const consecutiveWeekends = calculateConsecutiveWeekends(
    servant.id, position.slot.service_date, workloadCommitments,
  );
  const profile = roleProfileFor(servant.id, profiles, derivedRoleCounts);
  const roleHistoryCount = profile.role_counts?.[position.role] ?? 0;
  const roleExperiencePenalty = roleHistoryCount > 0 ? 0 : 2.5;
  const primaryRolePenalty = profile.primary_role && profile.primary_role !== position.role ? 2 : 0;
  const longTermHistoryPenalty = Math.min(
    3,
    (profile.historical_assignments ?? 0) / 80 +
      (profile.historical_serving_days ?? 0) / 80,
  );
  const preferNotPenalty = availabilityStatus(
    servant.id, position.slot.service_date, availabilityIndex, preferences,
    position.slot.location_id, position.slot.service_name,
  ) === "prefer_not" ? 30 : 0;
  const configuredSoftLimit = servant.monthly_serving_day_soft_limit;
  const projectedServingDays = monthServingDays +
    (monthCommitments.some((item) => item.service_date === position.slot.service_date) ? 0 : 1);
  const softLimitPenalty = typeof configuredSoftLimit === "number" && configuredSoftLimit >= 1
    ? Math.max(0, projectedServingDays - configuredSoftLimit) * 75
    : 0;
  return utilization * 100 +
    monthServingDays * 1.4 +
    sameDayAssignments * 9 +
    currentWeekendAssignments * 6 +
    consecutiveWeekends * 4 +
    roleExperiencePenalty +
    primaryRolePenalty +
    longTermHistoryPenalty +
    preferNotPenalty +
    softLimitPenalty;
}

function unfilledReason(
  assignableServants: readonly Servant[],
  allActiveServants: readonly Servant[],
  slot: MonthlyScheduleSlot,
  role: Role,
  baseCommitments: readonly AssignmentCommitment[],
  availabilityIndex: AvailabilityStatusIndex,
  preferences: readonly ServingPreferenceRule[],
): MonthlyUnfilledPositionReason {
  if (slot.blocked_reason === "published") return "published_service";
  if (slot.blocked_reason === "pending_request") return "pending_request";
  if (slot.blocked_reason === "preexisting_conflict") return "preexisting_conflict";
  if (!allActiveServants.length) return "no_active_servants";
  if (!assignableServants.length) return "no_auto_assignable_servants";

  const reasonCounts: Record<BlockReason, number> = {
    inactive: 0,
    unavailable: 0,
    serving_preference: 0,
    already_in_service: 0,
    cross_church: 0,
    overlap: 0,
    consecutive_day: 0,
    daily_service_limit: 0,
    service_sequence_gap: 0,
    role_not_qualified: 0,
    service_not_allowed: 0,
  };

  for (const servant of assignableServants) {
    for (const reason of getBlockReasons(
      servant,
      slot,
      baseCommitments,
      availabilityIndex,
      preferences,
      role,
    )) {
      reasonCounts[reason] += 1;
    }
  }

  if (reasonCounts.role_not_qualified === assignableServants.length) return "role_not_qualified";
  if (reasonCounts.service_not_allowed === assignableServants.length) return "service_not_allowed";
  if (reasonCounts.unavailable === assignableServants.length) return "unavailable";
  if (reasonCounts.serving_preference === assignableServants.length) return "serving_preference";
  if (reasonCounts.cross_church === assignableServants.length) return "cross_church_conflict";
  if (reasonCounts.consecutive_day === assignableServants.length) return "consecutive_day_conflict";
  if (reasonCounts.daily_service_limit === assignableServants.length) return "daily_service_limit";
  if (reasonCounts.service_sequence_gap === assignableServants.length) return "service_sequence_gap";
  if (reasonCounts.overlap === assignableServants.length) return "overlapping_service";
  if (
    reasonCounts.serving_preference + reasonCounts.unavailable === assignableServants.length &&
    reasonCounts.serving_preference > 0
  ) return "serving_restriction";

  return "no_eligible_candidate";
}

function countBlockedCandidates(
  activeServants: readonly Servant[],
  slot: MonthlyScheduleSlot,
  role: Role,
  commitments: readonly AssignmentCommitment[],
  availabilityIndex: AvailabilityStatusIndex,
  preferences: readonly ServingPreferenceRule[],
): number {
  return activeServants.filter((servant) =>
    getBlockReasons(servant, slot, commitments, availabilityIndex, preferences, role).length > 0
  ).length;
}

/**
 * Returns current live candidates for one vacant role in the preview.
 * The position's own current selection is removed from conflict state before
 * evaluating alternatives; all other locked assignments and manual preview
 * edits remain in force. Automatic proposals are intentionally recalculated
 * after a manual selection rather than treated as commitments here.
 */
function listMonthlyAssignmentCandidates(
  input: MonthlyAssignmentOptimizerInput,
  slot: MonthlyScheduleSlot,
  role: Role,
  allowServiceEligibilityOverride: boolean,
  suppliedAvailabilityIndex?: AvailabilityStatusIndex,
): Servant[] {
  if (input.dataErrors?.some(Boolean) || slot.blocked_reason) return [];

  const availabilityIndex = suppliedAvailabilityIndex ?? buildAvailabilityStatusIndex(input.availability);
  const excludedServantIds = new Set(input.autoAssignmentExcludedServantIds ?? []);
  const activeServants = input.servants.filter((servant) =>
    servant.active === true && !excludedServantIds.has(servant.id)
  );
  const commitments = buildExistingCommitments(input).filter((item) =>
    !(item.slot_key === slot.key && item.role === role)
  );

  return activeServants
    .filter((servant) => {
      const blockers = getBlockReasons(
        servant,
        slot,
        commitments,
        availabilityIndex,
        input.preferences,
        role,
      );
      return allowServiceEligibilityOverride
        ? blockers.every((reason) => reason === "service_not_allowed")
        : blockers.length === 0;
    })
    .sort((first, second) =>
      first.full_name.localeCompare(second.full_name) || first.id.localeCompare(second.id)
    );
}

/** Strict candidates for automatic assignment and shared-team grouping. */
export function getMonthlyAssignmentCandidates(
  input: MonthlyAssignmentOptimizerInput,
  slot: MonthlyScheduleSlot,
  role: Role,
  availabilityIndex?: AvailabilityStatusIndex,
): Servant[] {
  return listMonthlyAssignmentCandidates(input, slot, role, false, availabilityIndex);
}

/**
 * Manual admin candidates. Only the saved service allow-list may be bypassed;
 * church-role qualification, availability and all conflict rules remain hard.
 */
export function getMonthlyManualAssignmentCandidates(
  input: MonthlyAssignmentOptimizerInput,
  slot: MonthlyScheduleSlot,
  role: Role,
  availabilityIndex?: AvailabilityStatusIndex,
): Servant[] {
  return listMonthlyAssignmentCandidates(input, slot, role, true, availabilityIndex);
}

/**
 * Allocates vacant FOH and Monitor positions first, then optional Assistant
 * positions. Existing assignments are never removed or replaced.
 *
 * Missing availability is eligible. Unavailability and saved serving
 * restrictions are hard constraints; prefer_not is a strong soft penalty.
 * All conflict checks run against every supplied schedule, including
 * non-selected churches, so same-day cross-church conflicts remain blocked.
 */
export function optimizeMonthlyAssignments(
  input: MonthlyAssignmentOptimizerInput,
): MonthlyAssignmentOptimizerResult {
  const errors = (input.dataErrors ?? []).filter(Boolean);
  if (errors.length) return { ok: false, reason: "data_unavailable", errors };
  if (!input.slots.length) return { ok: false, reason: "no_service_slots" };

  // Build once per optimizer run; all blocker and score lookups reuse it.
  const availabilityIndex = buildAvailabilityStatusIndex(input.availability);
  const excludedServantIds = new Set(input.autoAssignmentExcludedServantIds ?? []);
  const allActiveServants = input.servants.filter((servant) => servant.active === true);
  const activeServants = allActiveServants.filter((servant) =>
    !excludedServantIds.has(servant.id)
  );
  const month = input.slots[0].service_date.slice(0, 7);
  const baseCommitments = buildExistingCommitments(input);
  const generatedCommitments: AssignmentCommitment[] = [];
  const generatedAssignments: MonthlyGeneratedAssignment[] = input.slots.flatMap((slot) =>
    slot.assignments
      .filter((assignment) => assignment.preview_manual || assignment.preview_team)
      .map((assignment) => ({
        schedule_key: slot.key,
        schedule_id: slot.schedule_id,
        service_date: slot.service_date,
        location_id: slot.location_id,
        service_name: slot.service_name,
        start_time: slot.start_time,
        end_time: slot.end_time,
        role: assignment.role,
        servant_id: assignment.servant_id,
        servant_name: assignment.servant_name,
        ...(assignment.preview_manual ? { preview_manual: true } : {}),
        ...(assignment.preview_team ? { preview_team: true } : {}),
        ...(assignment.preview_service_eligibility_override ? { preview_service_eligibility_override: true } : {}),
      }))
  );
  const preexistingConflictSlots = new Map<string, string[]>();
  const unfilledPositions: MonthlyUnfilledPosition[] = [];
  const warnings: string[] = [];
  const preferNotWarnings: string[] = [];
  const positionList: RolePosition[] = [];
  const lockedAssignmentCount = input.slots.reduce(
    (count, slot) => count + slot.assignments.filter((assignment) => !assignment.preview_manual && !assignment.preview_team).length,
    0,
  );
  const includeAssistant = input.includeAssistant !== false;
  const servantDirectory = new Map(input.servants.map((servant) => [servant.id, servant]));

  for (const slot of input.slots) {
    if (slot.blocked_reason) continue;
    const conflicts: string[] = [];
    for (const assignment of slot.assignments) {
      const servant = servantDirectory.get(assignment.servant_id);
      if (!servant || servant.active !== true) {
        conflicts.push(assignment.servant_name + " is inactive or missing from the active servant directory.");
        continue;
      }
      const selfCommitment = baseCommitments.find((item) =>
        item.servant_id === assignment.servant_id &&
        item.role === assignment.role &&
        (slot.schedule_id
          ? item.schedule_id === slot.schedule_id
          : item.slot_key === slot.key)
      );
      const otherCommitments = baseCommitments.filter((item) => item !== selfCommitment);
      const isPreviewSelection = assignment.preview_manual || assignment.preview_team;
      const reasons = getBlockReasons(
        servant,
        slot,
        otherCommitments,
        availabilityIndex,
        input.preferences,
        isPreviewSelection ? assignment.role : undefined,
      ).filter((reason) => !(
        assignment.preview_manual &&
        assignment.preview_service_eligibility_override &&
        reason === "service_not_allowed"
      ));
      if (!isRoleQualified(servant, assignment.role, slot.location_id)) {
        conflicts.push(assignment.servant_name + " is not currently qualified for " + assignment.role + ".");
      }
      if (reasons.length) {
        conflicts.push(
          assignment.servant_name + " has an existing " + reasons.join(", ") + " conflict."
        );
      }
    }
    if (conflicts.length) preexistingConflictSlots.set(slot.key, conflicts);
  }

  for (const slot of input.slots) {
    const roles = includeAssistant ? ALL_ROLES : REQUIRED_ROLES;
    for (const role of roles) {
      const existingAssignment = slot.assignments.find((assignment) => assignment.role === role);
      if (existingAssignment) {
        if (existingAssignment.confirmation_status === "declined") {
          unfilledPositions.push({
            schedule_key: slot.key,
            schedule_id: slot.schedule_id,
            service_date: slot.service_date,
            location_id: slot.location_id,
            service_name: slot.service_name,
            role,
            required: role !== "Assistant",
            reason: "declined_assignment",
            blocked_candidate_count: 0,
          });
        }
        continue;
      }

      const effectiveBlockReason = slot.blocked_reason ??
        (preexistingConflictSlots.has(slot.key) ? "preexisting_conflict" : null);
      if (effectiveBlockReason) {
        unfilledPositions.push({
          schedule_key: slot.key,
          schedule_id: slot.schedule_id,
          service_date: slot.service_date,
          location_id: slot.location_id,
          service_name: slot.service_name,
          role,
          required: role !== "Assistant",
          reason: effectiveBlockReason === "published"
            ? "published_service"
            : effectiveBlockReason === "pending_request"
            ? "pending_request"
            : "preexisting_conflict",
          blocked_candidate_count: 0,
        });
        continue;
      }

      positionList.push({ slot, role, required: role !== "Assistant" });
    }
  }

  if (preexistingConflictSlots.size) {
    warnings.push(preexistingConflictSlots.size + " service(s) were frozen because an existing assignment has a hard conflict.");
  }
  for (const assignment of generatedAssignments.filter((item) => item.preview_manual || item.preview_team)) {
    if (availabilityStatus(assignment.servant_id, assignment.service_date, availabilityIndex, input.preferences, assignment.location_id, assignment.service_name) === "prefer_not") {
      preferNotWarnings.push(
        assignment.servant_name + " prefers not to serve on " +
        assignment.service_date + " (" + assignment.service_name + ").",
      );
    }
  }

  const opportunities = new Map<string, Set<string>>();
  const activeServantIds = new Set(activeServants.map((servant) => servant.id));
  const addOpportunity = (servantId: string, serviceKey: string) => {
    if (!activeServantIds.has(servantId)) return;
    const set = opportunities.get(servantId) ?? new Set<string>();
    set.add(serviceKey);
    opportunities.set(servantId, set);
  };

  // Count existing non-declined assignments as one practical opportunity per
  // service, including published and special services that are not generated
  // from a currently active template.
  for (const commitment of baseCommitments) {
    if (
      commitment.service_date.startsWith(month) &&
      commitment.confirmation_status !== "declined"
    ) {
      addOpportunity(commitment.servant_id, commitment.slot_key);
    }
  }

  // Count additional services the servant could practically take, once per
  // service even when both FOH and Monitor are vacant.
  const candidateSlots = new Map<string, { slot: MonthlyScheduleSlot; roles: Set<Role> }>();
  for (const position of positionList) {
    const entry = candidateSlots.get(position.slot.key) ?? { slot: position.slot, roles: new Set<Role>() };
    entry.roles.add(position.role);
    candidateSlots.set(position.slot.key, entry);
  }
  for (const [slotKey, entry] of candidateSlots) {
    const { slot, roles } = entry;
    for (const servant of activeServants) {
      const alreadyCommittedHere = slot.assignments.some((assignment) =>
        assignment.servant_id === servant.id &&
        assignment.confirmation_status !== "declined"
      );
      if (alreadyCommittedHere) continue;
      if (getBlockReasons(
        servant,
        slot,
        baseCommitments,
        availabilityIndex,
        input.preferences,
      ).length) continue;
      if (![...roles].some((role) =>
        isRoleQualified(servant, role, slot.location_id) &&
        isServantAllowedForRoleService(servant, role, slot.location_id, slot.service_name)
      )) continue;
      addOpportunity(servant.id, slotKey);
    }
  }

  const historicalProfiles = new Map(
    (input.historicalProfiles ?? []).map((profile) => [profile.servant_id, profile]),
  );
  const derivedRoleCounts = deriveRecentRoleCounts(input.schedules, month);
  const pendingPositions = [...positionList];
  const commitmentsByServant = new Map<string, AssignmentCommitment[]>();
  for (const commitment of baseCommitments) {
    const servantCommitments = commitmentsByServant.get(commitment.servant_id) ?? [];
    servantCommitments.push(commitment);
    commitmentsByServant.set(commitment.servant_id, servantCommitments);
  }
  const emptyCommitments: readonly AssignmentCommitment[] = [];

  // Candidate eligibility depends only on the candidate servant's own
  // commitments. Cache each position once, then refresh only the servant whose
  // commitments change after an assignment is generated.
  const candidatesByPosition = new Map<RolePosition, Set<string>>();
  for (const position of pendingPositions) {
    const candidateIds = new Set<string>();
    for (const servant of activeServants) {
      const servantCommitments = commitmentsByServant.get(servant.id) ?? emptyCommitments;
      if (getBlockReasons(
        servant,
        position.slot,
        servantCommitments,
        availabilityIndex,
        input.preferences,
        position.role,
      ).length === 0) {
        candidateIds.add(servant.id);
      }
    }
    candidatesByPosition.set(position, candidateIds);
  }

  while (pendingPositions.length) {
    const rankedPositions = pendingPositions.map((position) => ({
      position,
      candidateIds: candidatesByPosition.get(position)!,
    })).sort((first, second) => {
      if (first.position.required !== second.position.required) {
        return first.position.required ? -1 : 1;
      }
      if (first.candidateIds.size !== second.candidateIds.size) {
        return first.candidateIds.size - second.candidateIds.size;
      }
      const dateCompare = first.position.slot.service_date.localeCompare(second.position.slot.service_date);
      if (dateCompare) return dateCompare;
      const locationCompare = first.position.slot.location_id.localeCompare(second.position.slot.location_id);
      if (locationCompare) return locationCompare;
      const serviceCompare = first.position.slot.service_name.localeCompare(second.position.slot.service_name);
      if (serviceCompare) return serviceCompare;
      return ALL_ROLES.indexOf(first.position.role) - ALL_ROLES.indexOf(second.position.role);
    });

    const chosen = rankedPositions[0];
    const positionIndex = pendingPositions.indexOf(chosen.position);
    pendingPositions.splice(positionIndex, 1);

    if (!chosen.candidateIds.size) {
      const currentCommitments = [...baseCommitments, ...generatedCommitments];
      unfilledPositions.push({
        schedule_key: chosen.position.slot.key,
        schedule_id: chosen.position.slot.schedule_id,
        service_date: chosen.position.slot.service_date,
        location_id: chosen.position.slot.location_id,
        service_name: chosen.position.slot.service_name,
        role: chosen.position.role,
        required: chosen.position.required,
        reason: unfilledReason(
          activeServants,
          allActiveServants,
          chosen.position.slot,
          chosen.position.role,
          currentCommitments,
          availabilityIndex,
          input.preferences,
        ),
        blocked_candidate_count: countBlockedCandidates(
          activeServants,
          chosen.position.slot,
          chosen.position.role,
          currentCommitments,
          availabilityIndex,
          input.preferences,
        ),
      });
      continue;
    }

    const chosenCandidates = activeServants.filter((servant) =>
      chosen.candidateIds.has(servant.id)
    );
    const selectedServant = chosenCandidates
      .map((servant) => ({
        servant,
        score: scoreCandidate(
          servant,
          chosen.position,
          commitmentsByServant.get(servant.id) ?? emptyCommitments,
          opportunities,
          historicalProfiles,
          derivedRoleCounts,
          availabilityIndex,
          input.preferences,
          month,
        ),
      }))
      .sort((first, second) => {
        if (first.score !== second.score) return first.score - second.score;
        return first.servant.id.localeCompare(second.servant.id);
      })[0].servant;

    const commitment: AssignmentCommitment = {
      slot_key: chosen.position.slot.key,
      schedule_id: chosen.position.slot.schedule_id,
      service_date: chosen.position.slot.service_date,
      location_id: chosen.position.slot.location_id,
      service_name: chosen.position.slot.service_name,
      start_time: chosen.position.slot.start_time,
      end_time: chosen.position.slot.end_time,
      role: chosen.position.role,
      servant_id: selectedServant.id,
      source: "generated",
    };
    generatedCommitments.push(commitment);
    generatedAssignments.push({
      schedule_key: chosen.position.slot.key,
      schedule_id: chosen.position.slot.schedule_id,
      service_date: chosen.position.slot.service_date,
      location_id: chosen.position.slot.location_id,
      service_name: chosen.position.slot.service_name,
      start_time: chosen.position.slot.start_time,
      end_time: chosen.position.slot.end_time,
      role: chosen.position.role,
      servant_id: selectedServant.id,
      servant_name: selectedServant.full_name,
    });

    const selectedCommitments = commitmentsByServant.get(selectedServant.id) ?? [];
    selectedCommitments.push(commitment);
    commitmentsByServant.set(selectedServant.id, selectedCommitments);

    // Re-evaluate this servant for every remaining vacancy. This permits both
    // removals (new conflicts) and re-entry (a new numbered service may close a
    // previously blocked sequence gap).
    for (const position of pendingPositions) {
      const candidateIds = candidatesByPosition.get(position)!;
      const blocked = getBlockReasons(
        selectedServant,
        position.slot,
        selectedCommitments,
        availabilityIndex,
        input.preferences,
        position.role,
      ).length > 0;
      if (blocked) {
        candidateIds.delete(selectedServant.id);
      } else {
        candidateIds.add(selectedServant.id);
      }
    }

    if (availabilityStatus(
      selectedServant.id,
      chosen.position.slot.service_date,
      availabilityIndex,
      input.preferences,
      chosen.position.slot.location_id,
      chosen.position.slot.service_name,
    ) === "prefer_not") {
      preferNotWarnings.push(
        selectedServant.full_name + " prefers not to serve on " +
        chosen.position.slot.service_date + " (" + chosen.position.slot.service_name + ").",
      );
    }
  }

  const finalCommitments = [...baseCommitments, ...generatedCommitments];
  const validationErrors: string[] = [];

  for (const generated of generatedCommitments) {
    const servant = activeServants.find((item) => item.id === generated.servant_id);
    const slot = input.slots.find((item) => item.key === generated.slot_key);
    if (!servant || !slot) {
      validationErrors.push("A generated assignment no longer references a valid servant or service slot.");
      continue;
    }

    const otherCommitments = finalCommitments.filter((item) => item !== generated);
    const blocks = getBlockReasons(
      servant,
      slot,
      otherCommitments,
      availabilityIndex,
      input.preferences,
      generated.role,
    ).filter((reason) => reason !== "already_in_service" || !otherCommitments.some((item) =>
      item.servant_id === servant.id &&
      (item.schedule_id && item.schedule_id === slot.schedule_id || item.slot_key === slot.key)
    ));

    if (blocks.length) {
      validationErrors.push(
        servant.full_name + " has an invalid generated " + generated.role +
        " assignment on " + generated.service_date + ": " + blocks.join(", "),
      );
    }
  }

  if (validationErrors.length) {
    return {
      ok: false,
      reason: "final_validation_failed",
      errors: validationErrors,
    };
  }

  const generatedByServant = new Map<string, number>();
  const preferNotByServant = new Map<string, number>();
  for (const assignment of generatedAssignments) {
    generatedByServant.set(
      assignment.servant_id,
      (generatedByServant.get(assignment.servant_id) ?? 0) + 1,
    );
    if (availabilityStatus(
      assignment.servant_id,
      assignment.service_date,
      availabilityIndex,
      input.preferences,
      assignment.location_id,
      assignment.service_name,
    ) === "prefer_not") {
      preferNotByServant.set(
        assignment.servant_id,
        (preferNotByServant.get(assignment.servant_id) ?? 0) + 1,
      );
    }
  }

  const monthCommitments = finalCommitments.filter((item) =>
    item.service_date.startsWith(month) && item.confirmation_status !== "declined"
  );
  const monthLabel = new Date(month + "-01T12:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" });
  for (const servant of input.servants) {
    const limit = servant.monthly_serving_day_soft_limit;
    if (typeof limit !== "number" || limit < 1) continue;
    const days = new Set(monthCommitments.filter((item) => item.servant_id === servant.id).map((item) => item.service_date)).size;
    if (days > limit) {
      warnings.push(servant.full_name + " is assigned on " + days + " unique days in " + monthLabel + ", exceeding the admin soft limit of " + limit + ". This is a warning only and does not block assignments.");
    }
  }
  const workloads: MonthlyServantWorkload[] = activeServants
    .map((servant) => {
      const servantMonth = monthCommitments.filter((item) => item.servant_id === servant.id);
      const existingAssignments = servantMonth.filter((item) => item.source === "existing").length;
      const generatedCount = generatedByServant.get(servant.id) ?? 0;
      const days = new Set(servantMonth.map((item) => item.service_date));
      const recentStart = dateMinusDays(month + "-01", 60);
      const recent = finalCommitments.filter((item) =>
        item.servant_id === servant.id &&
        item.confirmation_status !== "declined" &&
        item.service_date >= recentStart &&
        item.service_date < month + "-01"
      );
      const roleCounts: Record<Role, number> = { FOH: 0, Monitor: 0, Assistant: 0 };
      for (const item of servantMonth) roleCounts[item.role] += 1;
      const historicalProfile = roleProfileFor(servant.id, historicalProfiles, derivedRoleCounts);
      const opportunityCount = opportunities.get(servant.id)?.size ?? 0;
      const totalAssignments = existingAssignments + generatedCount;

      return {
        servant_id: servant.id,
        servant_name: servant.full_name,
        existing_assignments: existingAssignments,
        generated_assignments: generatedCount,
        total_assignments: totalAssignments,
        serving_days: days.size,
        eligible_opportunities: opportunityCount,
        utilization: opportunityCount ? totalAssignments / opportunityCount : 0,
        monthly_serving_day_soft_limit: servant.monthly_serving_day_soft_limit ?? null,
        recent_60_day_assignments: recent.length,
        recent_60_day_days: new Set(recent.map((item) => item.service_date)).size,
        historical_assignments: historicalProfile.historical_assignments ?? 0,
        historical_serving_days: historicalProfile.historical_serving_days ?? 0,
        role_counts: roleCounts,
        prefer_not_assignments: preferNotByServant.get(servant.id) ?? 0,
      };
    })
    .filter((workload) =>
      workload.total_assignments > 0 || workload.eligible_opportunities > 0
    )
    .sort((first, second) =>
      second.total_assignments - first.total_assignments ||
      first.servant_name.localeCompare(second.servant_name)
    );

  const requiredPositionCount = input.slots.length * REQUIRED_ROLES.length;
  const existingRequiredCount = input.slots.reduce(
    (count, slot) => count + slot.assignments.filter((assignment) =>
      REQUIRED_ROLES.includes(assignment.role) &&
      !assignment.preview_manual &&
      !assignment.preview_team &&
      assignment.confirmation_status !== "declined"
    ).length,
    0,
  );
  const generatedRequiredCount = generatedAssignments.filter((assignment) =>
    REQUIRED_ROLES.includes(assignment.role)
  ).length;
  const filledRequiredPositionCount = existingRequiredCount + generatedRequiredCount;
  const unfilledRequiredPositionCount = unfilledPositions.filter((position) => position.required).length;
  const generatedAssistantCount = generatedAssignments.filter((assignment) =>
    assignment.role === "Assistant"
  ).length;
  const unfilledOptionalAssistantCount = unfilledPositions.filter((position) =>
    position.role === "Assistant"
  ).length;
  const skippedServiceCount = input.slots.filter((slot) =>
    slot.blocked_reason !== null || preexistingConflictSlots.has(slot.key)
  ).length;
  const declinedAssignmentCount = input.slots.reduce(
    (count, slot) => count + slot.assignments.filter((assignment) =>
      assignment.confirmation_status === "declined"
    ).length,
    0,
  );
  if (declinedAssignmentCount) {
    warnings.push(
      declinedAssignmentCount +
      " existing assignment(s) were declined. They remain preserved and are not counted as active workload or covered positions.",
    );
  }

  return {
    ok: true,
    assignments: generatedAssignments,
    unfilledPositions,
    workloads,
    warnings: [...new Set(warnings)],
    preferNotWarnings: [...new Set(preferNotWarnings)],
    lockedAssignmentCount,
    generatedAssignmentCount: generatedAssignments.length,
    requiredPositionCount,
    filledRequiredPositionCount,
    unfilledRequiredPositionCount,
    generatedAssistantCount,
    unfilledOptionalAssistantCount,
    skippedServiceCount,
    frozenScheduleKeys: [...new Set([
      ...input.slots.filter((slot) => slot.blocked_reason !== null).map((slot) => slot.key),
      ...preexistingConflictSlots.keys(),
    ])].sort(),
    declinedAssignmentCount,
  };
}
