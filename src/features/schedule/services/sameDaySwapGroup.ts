import { isScheduleUpcoming, localDateKey } from "../../../shared/formatters.ts";
import type { Role, ScheduleView, Servant } from "../../../types.ts";
import { getAvailabilityStatusForDate, type AssignmentAvailabilityEntry } from "./assignmentValidation.ts";
import { validateScheduleEligibility, type ServingPreferenceRule } from "./eligibility.ts";

export interface SameDaySwapRequestLike {
  status: string;
  assignment_id?: string | null;
  target_assignment_id?: string | null;
  schedule_id?: string | null;
  target_schedule_id?: string | null;
}

export interface SameDaySwapEntry {
  schedule: ScheduleView;
  assignment: ScheduleView["assignments"][number];
}

export interface SameDaySwapGroup {
  serviceDate: string;
  sourceServantId: string;
  sourceServantName: string;
  sourceLocationName: string;
  sourceEntries: SameDaySwapEntry[];
  targetServantId: string;
  targetServantName: string;
  targetLocationName: string;
  targetEntries: SameDaySwapEntry[];
  sourceSeedAssignmentId: string;
  targetSeedAssignmentId: string;
}

export interface FindSameDaySwapGroupInput {
  schedules: readonly ScheduleView[];
  sourceScheduleId: string;
  sourceAssignmentId: string;
  targetServantId: string;
  servants: readonly Servant[];
  availability: readonly AssignmentAvailabilityEntry[];
  preferences: readonly ServingPreferenceRule[];
  requests?: readonly SameDaySwapRequestLike[];
  now?: Date;
}

function isQualified(servant: Servant, locationId: string, role: Role): boolean {
  const locationRoles = servant.qualified_roles_by_location;
  if (locationRoles) {
    return Array.isArray(locationRoles[locationId]) && locationRoles[locationId].includes(role);
  }
  return !Array.isArray(servant.qualified_roles) || servant.qualified_roles.includes(role);
}

function canServe(
  servant: Servant,
  entry: SameDaySwapEntry,
  availability: readonly AssignmentAvailabilityEntry[],
  preferences: readonly ServingPreferenceRule[],
): boolean {
  if (!isQualified(servant, entry.schedule.location_id, entry.assignment.role)) return false;
  if (getAvailabilityStatusForDate(servant.id, entry.schedule.service_date, availability, {
    preferences,
    locationId: entry.schedule.location_id,
    serviceName: entry.schedule.service_name,
  }) === "unavailable") return false;
  const result = validateScheduleEligibility({
    selected: [{ role: entry.assignment.role, id: servant.id }],
    serviceDate: entry.schedule.service_date,
    locationId: entry.schedule.location_id,
    serviceName: entry.schedule.service_name,
    startTime: entry.schedule.start_time,
    endTime: entry.schedule.end_time,
    preferences: [...preferences],
  });
  return !result.blockedServantIds.includes(servant.id);
}

function localDateOffset(value: string, offset: number): string {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return localDateKey(date);
}

function hasOverlappingServices(entries: readonly SameDaySwapEntry[]): boolean {
  if (new Set(entries.map(entry => entry.schedule.id)).size !== entries.length) return true;
  for (let left = 0; left < entries.length; left += 1) {
    for (let right = left + 1; right < entries.length; right += 1) {
      const a = entries[left].schedule;
      const b = entries[right].schedule;
      const aStart = Number(a.start_time.slice(0, 2)) * 60 + Number(a.start_time.slice(3, 5));
      const aEnd = Number(a.end_time.slice(0, 2)) * 60 + Number(a.end_time.slice(3, 5));
      const bStart = Number(b.start_time.slice(0, 2)) * 60 + Number(b.start_time.slice(3, 5));
      const bEnd = Number(b.end_time.slice(0, 2)) * 60 + Number(b.end_time.slice(3, 5));
      if (aStart < bEnd && aEnd > bStart) return true;
    }
  }
  return false;
}

/**
 * Offers only a complete same-day exchange of both servants' assignment
 * blocks. Every destination service is checked for qualification,
 * availability, serving preferences, time overlap, day limits and requests.
 * The database RPC repeats the checks inside the atomic transaction.
 */
export function findSameDaySwapGroup(input: FindSameDaySwapGroupInput): SameDaySwapGroup | null {
  const {
    schedules, sourceScheduleId, sourceAssignmentId, targetServantId,
    servants, availability, preferences, requests = [], now = new Date(),
  } = input;
  if (!sourceScheduleId || !sourceAssignmentId || !targetServantId) return null;

  const sourceSchedule = schedules.find(schedule => schedule.id === sourceScheduleId);
  const sourceAssignment = sourceSchedule?.assignments.find(assignment =>
    assignment.id === sourceAssignmentId && !!assignment.servant_id
  );
  if (!sourceSchedule || !sourceAssignment || sourceAssignment.servant_id === targetServantId) return null;
  const serviceDate = sourceSchedule.service_date;
  if (sourceSchedule.status !== "published" || !isScheduleUpcoming(serviceDate, sourceSchedule.start_time, now)) return null;

  const sameDay = schedules.filter(schedule => schedule.service_date === serviceDate);
  const sourceServantId = sourceAssignment.servant_id;
  const sourceEntries = sameDay.flatMap(schedule => schedule.assignments
    .filter(assignment => assignment.servant_id === sourceServantId)
    .map(assignment => ({ schedule, assignment })));
  const targetEntries = sameDay.flatMap(schedule => schedule.assignments
    .filter(assignment => assignment.servant_id === targetServantId)
    .map(assignment => ({ schedule, assignment })));
  if (!sourceEntries.length || !targetEntries.length) return null;
  if ([...sourceEntries, ...targetEntries].some(entry => !entry.assignment.id)) return null;

  const sourceLocations = new Set(sourceEntries.map(entry => entry.schedule.location_id));
  const targetLocations = new Set(targetEntries.map(entry => entry.schedule.location_id));
  if (sourceLocations.size !== 1 || targetLocations.size !== 1) return null;
  const sourceLocationId = [...sourceLocations][0];
  const targetLocationId = [...targetLocations][0];
  if (sourceLocationId !== sourceSchedule.location_id || sourceLocationId === targetLocationId) return null;

  const allEntries = [...sourceEntries, ...targetEntries];
  if (allEntries.some(entry =>
    entry.schedule.status !== "published" ||
    !isScheduleUpcoming(entry.schedule.service_date, entry.schedule.start_time, now)
  )) return null;

  // A servant may carry a maximum of four services in the exchanged block.
  if (new Set(sourceEntries.map(entry => entry.schedule.id)).size > 4 ||
      new Set(targetEntries.map(entry => entry.schedule.id)).size > 4) return null;
  if (hasOverlappingServices(sourceEntries) || hasOverlappingServices(targetEntries)) return null;

  const previousDate = localDateOffset(serviceDate, -1);
  const nextDate = localDateOffset(serviceDate, 1);
  if (schedules.some(schedule =>
    (schedule.service_date === previousDate || schedule.service_date === nextDate) &&
    schedule.assignments.some(assignment =>
      assignment.servant_id === sourceServantId || assignment.servant_id === targetServantId
    )
  )) return null;

  const sourceServant = servants.find(servant => servant.id === sourceServantId);
  const targetServant = servants.find(servant => servant.id === targetServantId);
  if (!sourceServant?.active || !targetServant?.active) return null;

  if (sourceEntries.some(entry => !canServe(targetServant, entry, availability, preferences)) ||
      targetEntries.some(entry => !canServe(sourceServant, entry, availability, preferences))) return null;

  const involvedScheduleIds = new Set(allEntries.map(entry => entry.schedule.id));
  const involvedAssignmentIds = new Set(allEntries.map(entry => entry.assignment.id));
  if (requests.some(request => request.status === "pending" && (
    (!!request.assignment_id && involvedAssignmentIds.has(request.assignment_id)) ||
    (!!request.target_assignment_id && involvedAssignmentIds.has(request.target_assignment_id)) ||
    (!!request.schedule_id && involvedScheduleIds.has(request.schedule_id)) ||
    (!!request.target_schedule_id && involvedScheduleIds.has(request.target_schedule_id))
  ))) return null;

  const targetSeed = [...targetEntries].sort((a, b) =>
    a.schedule.start_time.localeCompare(b.schedule.start_time) ||
    a.schedule.service_name.localeCompare(b.schedule.service_name)
  )[0];
  if (!sourceAssignment.id || !targetSeed?.assignment.id) return null;

  return {
    serviceDate,
    sourceServantId,
    sourceServantName: sourceAssignment.servant_name,
    sourceLocationName: sourceSchedule.location_name,
    sourceEntries,
    targetServantId,
    targetServantName: targetSeed.assignment.servant_name,
    targetLocationName: targetSeed.schedule.location_name,
    targetEntries,
    sourceSeedAssignmentId: sourceAssignment.id,
    targetSeedAssignmentId: targetSeed.assignment.id,
  };
}
