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
 * A reusable lookup of availability entries by servant and date.
 *
 * Nested maps avoid delimiter-based composite keys. The arrays retain source
 * order so precedence and first-match behavior stay identical to the original
 * linear resolver.
 */
export type AvailabilityStatusIndex = ReadonlyMap<
  string,
  ReadonlyMap<string, readonly AvailabilityStatusEntry[]>
>;

const EMPTY_AVAILABILITY_ENTRIES: readonly AvailabilityStatusEntry[] = [];

/** Build one index for a scheduling operation and reuse it for all lookups. */
export function buildAvailabilityStatusIndex(
  availability: readonly AvailabilityStatusEntry[],
): AvailabilityStatusIndex {
  const mutableIndex = new Map<string, Map<string, AvailabilityStatusEntry[]>>();

  for (const entry of availability) {
    let byDate = mutableIndex.get(entry.servant_id);
    if (!byDate) {
      byDate = new Map<string, AvailabilityStatusEntry[]>();
      mutableIndex.set(entry.servant_id, byDate);
    }

    let entriesForDate = byDate.get(entry.service_date);
    if (!entriesForDate) {
      entriesForDate = [];
      byDate.set(entry.service_date, entriesForDate);
    }
    entriesForDate.push(entry);
  }

  return mutableIndex;
}

/**
 * Resolve already narrowed servant/date rows. Keep service-scope filtering and
 * precedence in one function shared by the linear reference path and the
 * indexed monthly-scheduler path.
 */
function resolveMatchingAvailabilityStatus(
  servantId: string,
  serviceDate: string,
  entriesForDate: readonly AvailabilityStatusEntry[],
  serviceScope?: AvailabilityServiceScope,
): ResolvedAvailabilityStatus {
  const matching = entriesForDate.filter(entry => {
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

/**
 * Resolve dated and recurring availability for one servant and service.
 * Explicit date rows take precedence; exact-date preference exceptions can
 * override recurring Unavailable rules only for their matching church/service.
 *
 * This linear lookup remains available to existing Schedule feature consumers
 * and as the reference implementation for equivalence tests.
 */
export function getAvailabilityStatusForDate(
  servantId: string,
  serviceDate: string,
  availability: readonly AvailabilityStatusEntry[],
  serviceScope?: AvailabilityServiceScope,
): ResolvedAvailabilityStatus {
  const entriesForDate = availability.filter(entry =>
    entry.servant_id === servantId && entry.service_date === serviceDate
  );
  return resolveMatchingAvailabilityStatus(servantId, serviceDate, entriesForDate, serviceScope);
}

/** Resolve one servant/date without rescanning the full availability array. */
export function getAvailabilityStatusForDateFromIndex(
  servantId: string,
  serviceDate: string,
  availabilityIndex: AvailabilityStatusIndex,
  serviceScope?: AvailabilityServiceScope,
): ResolvedAvailabilityStatus {
  const entriesForDate = availabilityIndex.get(servantId)?.get(serviceDate) ??
    EMPTY_AVAILABILITY_ENTRIES;
  return resolveMatchingAvailabilityStatus(servantId, serviceDate, entriesForDate, serviceScope);
}
