export type AvailabilityStatusEntry = {
  servant_id: string;
  service_date: string;
  status: string;
  /** Virtual rows expanded from recurring availability rules. */
  is_recurring?: boolean;
  service_scope_mode?: "all" | "only" | "except";
  service_names?: string[] | null;
};

export type AvailabilityStatusPreference = {
  servant_id: string;
  active?: boolean | null;
  rule_type: string;
  specific_service_date?: string | null;
  location_id?: string | null;
  service_names?: string[] | null;
};

export type ResolvedAvailabilityStatus = "available" | "unavailable" | "prefer_not" | "unknown";

export type AvailabilityServiceScope = {
  preferences: readonly AvailabilityStatusPreference[];
  locationId: string;
  serviceName: string;
};

/**
 * Resolve dated and recurring availability for one servant and service.
 * Explicit date rows take precedence; exact-date preference exceptions can
 * override recurring Unavailable rules only for their matching church/service.
 */
export function getAvailabilityStatusForDate(
  servantId: string,
  serviceDate: string,
  availability: readonly AvailabilityStatusEntry[],
  serviceScope?: AvailabilityServiceScope,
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
