export type ServingPreferenceEligibilityRule = {
  servant_id: string;
  active?: boolean | null;
  effective_from?: string | null;
  effective_until?: string | null;
  rule_type: string;
  days_of_week?: number[] | null;
  start_time?: string | null;
  end_time?: string | null;
  location_id?: string | null;
  service_names?: string[] | null;
  specific_service_date?: string | null;
};

export type ServingPreferenceSchedule = {
  service_date: string;
  location_id: string;
  service_name: string;
  start_time: string;
  end_time: string;
};

export type ServingPreferenceAssignment = {
  servant_id: string;
  confirmation_status?: string | null;
};

/** Treat pending/confirmed assignments as active; declined assignments do not block preference changes. */
export function hasNonDeclinedServingAssignment(
  assignments: readonly ServingPreferenceAssignment[],
  servantId: string,
): boolean {
  return assignments.some(assignment =>
    assignment.servant_id === servantId && assignment.confirmation_status !== "declined",
  );
}

/**
 * Resolves active serving-preference rules for one servant and service.
 * Exact-date rules are scoped allow-lists: once configured for a church/service,
 * that scope is allowed only on one of the configured dates. This mirrors the
 * replacement-candidate resolver and the database eligibility contract.
 */
export function isServingPreferenceEligible(
  servantId: string,
  schedule: ServingPreferenceSchedule,
  preferences: readonly ServingPreferenceEligibilityRule[],
): boolean {
  const activeRules = preferences.filter(rule =>
    rule.servant_id === servantId && rule.active !== false,
  );
  const effectiveRules = activeRules.filter(rule =>
    (!rule.effective_from || rule.effective_from <= schedule.service_date) &&
    (!rule.effective_until || rule.effective_until >= schedule.service_date),
  );
  const weekday = new Date(`${schedule.service_date}T12:00:00`).getDay();
  const timeRules = effectiveRules.filter(rule => rule.rule_type === "allowed_time_window");
  const scopeRules = effectiveRules.filter(rule => rule.rule_type === "allowed_service_scope");
  // Exact-date rules intentionally follow the database resolver's scope
  // semantics and are not narrowed by the generic effective date range.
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
