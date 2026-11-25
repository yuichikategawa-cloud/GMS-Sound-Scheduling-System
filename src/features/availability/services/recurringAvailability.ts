import { localDateKey } from "../../../shared/formatters.ts";
import type { AvailabilityRecord, AvailabilityStatus } from "../../../shared/contracts/scheduling.ts";
export type { AvailabilityRecord, AvailabilityStatus } from "../../../shared/contracts/scheduling.ts";
export type RecurringAvailabilityPattern =
  | "weekday"
  | "saturday"
  | "sunday"
  | "first_week"
  | "second_week"
  | "third_week"
  | "last_week"
  | "nth_weekday"
  | "month_edges"
  | "custom_weekly"
  | "weekend_occurrence";

export interface RecurringAvailabilityRule {
  id?: string;
  servant_id: string;
  effective_from: string;
  effective_until?: string | null;
  pattern: RecurringAvailabilityPattern;
  status: AvailabilityStatus;
  notes?: string | null;
  weekday?: string | number | null;
  ordinal?: string | number | null;
  weekdays?: number[] | null;
  interval_weeks?: string | number | null;
  service_scope_mode?: "all" | "only" | "except" | null;
  service_names?: string[] | null;
}

export interface VirtualAvailabilityRecord extends AvailabilityRecord {
  id: string;
  notes: string;
  is_recurring: true;
  rule_id: string | undefined;
}

export type RecurringAvailabilityRuleValidation =
  | { ok: true }
  | { ok: false; reason: "invalid_date_range" | "invalid_pattern" | "overlapping_rule" | "availability_conflict"; conflictDate?: string };

/**
 * Keeps the same local-noon date parsing and locale-based date formatting
 * used by the existing App implementation, avoiding UTC boundary shifts.
 */
function ruleDate(value: string): Date {
  return new Date(`${value}T12:00:00`);
}

function mondayWeekIndex(date: Date): number {
  const weekday = date.getDay() === 0 ? 7 : date.getDay();
  const monday = new Date(date);
  monday.setDate(date.getDate() - weekday + 1);
  return Math.floor(Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()) / 86400000);
}

function matchesPattern(rule: RecurringAvailabilityRule, date: Date): boolean {
  const day = date.getDay();
  const dayOfMonth = date.getDate();
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

  if (rule.pattern === "weekday") return day >= 1 && day <= 5;
  if (rule.pattern === "saturday") return day === 6;
  if (rule.pattern === "sunday") return day === 0;
  if (rule.pattern === "first_week") return dayOfMonth >= 1 && dayOfMonth <= 7;
  if (rule.pattern === "second_week") return dayOfMonth >= 8 && dayOfMonth <= 14;
  if (rule.pattern === "third_week") return dayOfMonth >= 15 && dayOfMonth <= 21;
  if (rule.pattern === "last_week") return dayOfMonth >= 22 && dayOfMonth <= lastDay;
  if (rule.pattern === "month_edges") return dayOfMonth <= 3 || dayOfMonth > lastDay - 3;
  if (rule.pattern === "weekend_occurrence") {
    if (day !== 6 && day !== 0) return false;
    const sunday = new Date(date);
    if (day === 6) sunday.setDate(date.getDate() + 1);
    // A Saturday belongs to this month's weekend only when its Sunday is
    // also in the same month; never pull the prior month's Saturday forward.
    if (sunday.getMonth() !== date.getMonth() || sunday.getFullYear() !== date.getFullYear()) return false;
    const lastSunday = new Date(sunday.getFullYear(), sunday.getMonth() + 1, 0);
    lastSunday.setDate(lastSunday.getDate() - lastSunday.getDay());
    const ordinal = Math.ceil(sunday.getDate() / 7);
    return Number(rule.ordinal) === 5 ? sunday.getDate() === lastSunday.getDate() : ordinal === Number(rule.ordinal);
  }
  if (rule.pattern === "custom_weekly") {
    const selectedDays = (rule.weekdays ?? []).map(Number);
    const intervalWeeks = Number(rule.interval_weeks ?? 1);
    if (!selectedDays.includes(day) || !Number.isInteger(intervalWeeks) || intervalWeeks < 1) return false;
    const weeksFromAnchor = Math.floor(
      (mondayWeekIndex(date) - mondayWeekIndex(ruleDate(rule.effective_from))) / 7,
    );
    return weeksFromAnchor >= 0 && weeksFromAnchor % intervalWeeks === 0;
  }
  if (rule.pattern === "nth_weekday") {
    const ordinal = Math.ceil(dayOfMonth / 7);
    const isLast = dayOfMonth + 7 > lastDay;
    return day === Number(rule.weekday) &&
      (Number(rule.ordinal) === 5 ? isLast : ordinal === Number(rule.ordinal));
  }

  return false;
}

/**
 * Expands a single recurring rule through the inclusive effective end date,
 * capped by the caller-supplied two-year horizon. An open-ended rule uses
 * that horizon as its end date. The caller owns horizon calculation so a
 * single load operation uses one consistent reference instant.
 */
export function expandRecurringAvailabilityRule(
  rule: RecurringAvailabilityRule,
  horizon: Date,
): VirtualAvailabilityRecord[] {
  const from = ruleDate(rule.effective_from);
  const end = rule.effective_until ? ruleDate(rule.effective_until) : new Date(horizon);
  const horizonEnd = new Date(horizon);
  const records: VirtualAvailabilityRecord[] = [];

  for (
    const cursor = new Date(from);
    cursor <= end && cursor <= horizonEnd;
    cursor.setDate(cursor.getDate() + 1)
  ) {
    if (!matchesPattern(rule, cursor)) continue;

    const date = localDateKey(cursor);
    records.push({
      id: `rule-${rule.id}-${date}`,
      servant_id: rule.servant_id,
      service_date: date,
      status: rule.status,
      notes: rule.notes || "Recurring restriction",
      is_recurring: true,
      rule_id: rule.id,
      service_scope_mode: rule.service_scope_mode ?? "all",
      service_names: rule.service_names ?? [],
    });
  }

  return records;
}

/** Expands a list of rules without mutating the rules or supplied horizon. */
export function buildVirtualAvailability(
  rules: readonly RecurringAvailabilityRule[],
  horizon: Date,
): VirtualAvailabilityRecord[] {
  return rules.flatMap(rule => expandRecurringAvailabilityRule(rule, horizon));
}

function isValidDateOnly(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(0);
  parsed.setUTCHours(0, 0, 0, 0);
  parsed.setUTCFullYear(year, month - 1, day);

  return parsed.toISOString().slice(0, 10) === value;
}

function hasOverlappingRule(
  candidate: RecurringAvailabilityRule,
  existingRules: readonly RecurringAvailabilityRule[],
): boolean {
  return existingRules.some(existing =>
    existing.servant_id === candidate.servant_id &&
    existing.status !== candidate.status &&
    (!existing.effective_until || existing.effective_until >= candidate.effective_from) &&
    (!candidate.effective_until || candidate.effective_until >= existing.effective_from)
  );
}

/**
 * Checks a new rule using the original validation order and bounds:
 * first reject overlapping rules with a different status, then scan no
 * more than 740 calendar dates for explicit availability conflicts.
 */
export function validateRecurringAvailabilityRule(
  candidate: RecurringAvailabilityRule,
  existingRules: readonly RecurringAvailabilityRule[],
  availability: readonly AvailabilityRecord[],
  now: Date = new Date(),
): RecurringAvailabilityRuleValidation {
  const hasEndDate = candidate.effective_until !== undefined && candidate.effective_until !== null;
  if (
    !isValidDateOnly(candidate.effective_from) ||
    (hasEndDate && !isValidDateOnly(candidate.effective_until!)) ||
    (hasEndDate && candidate.effective_until! < candidate.effective_from)
  ) {
    return { ok: false, reason: "invalid_date_range" };
  }

  if (
    (candidate.service_scope_mode ?? "all") !== "all" &&
    (!Array.isArray(candidate.service_names) || candidate.service_names.length === 0 ||
      new Set(candidate.service_names).size !== candidate.service_names.length)
  ) {
    return { ok: false, reason: "invalid_pattern" };
  }

  if (
    candidate.pattern === "custom_weekly" &&
    (
      !Array.isArray(candidate.weekdays) ||
      candidate.weekdays.length === 0 ||
      candidate.weekdays.some(day => !Number.isInteger(Number(day)) || Number(day) < 0 || Number(day) > 6) ||
      new Set(candidate.weekdays.map(Number)).size !== candidate.weekdays.length ||
      !Number.isInteger(Number(candidate.interval_weeks ?? 1)) ||
      Number(candidate.interval_weeks ?? 1) < 1 ||
      Number(candidate.interval_weeks ?? 1) > 52
    )
  ) {
    return { ok: false, reason: "invalid_pattern" };
  }

  if (hasOverlappingRule(candidate, existingRules)) {
    return { ok: false, reason: "overlapping_rule" };
  }

  const end = candidate.effective_until
    ? ruleDate(candidate.effective_until)
    : new Date(now);
  if (!candidate.effective_until) {
    end.setFullYear(now.getFullYear() + 2);
  }

  const cursor = ruleDate(candidate.effective_from);
  for (let index = 0; cursor <= end && index < 740; cursor.setDate(cursor.getDate() + 1), index += 1) {
    if (!matchesPattern(candidate, cursor)) continue;

    const date = localDateKey(cursor);
    const conflict = availability.some(record =>
      record.servant_id === candidate.servant_id &&
      record.service_date === date &&
      record.status !== candidate.status &&
      !(candidate.status === "unavailable" && record.status === "available" && record.is_recurring !== true)
    );

    if (conflict) {
      return { ok: false, reason: "availability_conflict", conflictDate: date };
    }
  }

  return { ok: true };
}
