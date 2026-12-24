import type { Location, Schedule, ScheduleView, Servant } from "../../types";
import { mapSchedules } from "../../features/schedule/services/mapSchedules";
import { loadScheduleWorkspaceData } from "../../features/schedule/services/scheduleData";
import type { ServiceTemplate } from "../../features/schedule/services/scheduleData";
import { loadAvailabilityWorkspaceData } from "../../features/availability/services/availabilityData";
import {
  loadServantLocationRoleRecords,
  loadServantLocationRoleServiceEligibilityRecords,
  loadServantRecords,
  retainActiveRecurringServiceEligibility,
} from "../../features/servants/services/servantManagement";
import { loadServingRequestData } from "../../features/requests/services/requestData";

/** Reloads only Schedule-owned data after a Schedule mutation. */
export async function loadScheduleRefreshData(
  client: any,
  currentServants: Servant[],
): Promise<{
  locations: Location[];
  templates: ServiceTemplate[];
  templatesVerified: boolean;
  schedules: ScheduleView[];
}> {
  const result = await loadScheduleWorkspaceData(client);
  for (const required of [result.locations, result.schedules, result.assignments]) {
    if (required.error) throw required.error;
  }
  const locations = (result.locations.data ?? []) as Location[];
  return {
    locations,
    templates: result.templates.error ? [] : result.templates.data ?? [],
    templatesVerified: !result.templates.error && Array.isArray(result.templates.data),
    schedules: mapSchedules(
      (result.schedules.data ?? []) as Schedule[],
      result.assignments.data ?? [],
      locations,
      currentServants,
    ),
  };
}

/** Reloads only Availability-owned data after an Availability mutation. */
export function loadAvailabilityRefreshData(client: any) {
  return loadAvailabilityWorkspaceData(client);
}

/** Reloads servant rows and church-specific qualifications after a Servants mutation. */
export async function loadServantRefreshData(
  client: any,
  locations: Location[],
  templates?: readonly ServiceTemplate[],
): Promise<{
  servants: Servant[];
  qualificationError: unknown | null;
  serviceEligibilityReady: boolean;
  serviceEligibilityError: string | null;
}> {
  const [servantResult, roleResult, serviceEligibilityResult] = await Promise.all([
    loadServantRecords(client),
    loadServantLocationRoleRecords(client),
    loadServantLocationRoleServiceEligibilityRecords(client),
  ]);
  if (servantResult.error) throw servantResult.error;

  const rolesByServant = new Map<string, Record<string, import("../../types").Role[]>>();
  for (const servant of servantResult.data ?? []) {
    rolesByServant.set(
      servant.id,
      Object.fromEntries(locations.map(location => [location.id, []])),
    );
  }
  for (const permission of roleResult.data ?? []) {
    const byLocation = rolesByServant.get(permission.servant_id);
    if (!byLocation || !locations.some(location => location.id === permission.location_id)) continue;
    byLocation[permission.location_id] = [
      ...(byLocation[permission.location_id] ?? []),
      permission.role,
    ];
  }
  const serviceEligibilityByServant = new Map<
    string,
    import("../../types").ServantRoleServiceEligibilityMatrix
  >();
  for (const servant of servantResult.data ?? []) serviceEligibilityByServant.set(servant.id, {});
  for (const rule of serviceEligibilityResult.data ?? []) {
    const byLocation = serviceEligibilityByServant.get(rule.servant_id);
    if (!byLocation || !locations.some(location => location.id === rule.location_id)) continue;
    byLocation[rule.location_id] = {
      ...(byLocation[rule.location_id] ?? {}),
      [rule.role]: [...new Set(rule.allowed_service_names ?? [])],
    };
  }
  if (templates) {
    for (const [servantId, matrix] of serviceEligibilityByServant) {
      serviceEligibilityByServant.set(
        servantId,
        retainActiveRecurringServiceEligibility(matrix, templates as ServiceTemplate[]),
      );
    }
  }
  if (templates) {
    for (const [servantId, matrix] of serviceEligibilityByServant) {
      serviceEligibilityByServant.set(
        servantId,
        retainActiveRecurringServiceEligibility(matrix, templates as ServiceTemplate[]),
      );
    }
  }

  const serviceEligibilityReady = !serviceEligibilityResult.error &&
    Array.isArray(serviceEligibilityResult.data);
  const serviceEligibilityError = serviceEligibilityReady
    ? null
    : (
      typeof serviceEligibilityResult.error === "object" &&
      serviceEligibilityResult.error !== null &&
      "message" in serviceEligibilityResult.error &&
      typeof serviceEligibilityResult.error.message === "string"
    )
    ? serviceEligibilityResult.error.message
    : serviceEligibilityResult.error instanceof Error
    ? serviceEligibilityResult.error.message
    : "Service-specific servant eligibility could not be verified. Refresh the workspace before editing these rules.";

  return {
    servants: (servantResult.data ?? []).map(servant => ({
      ...servant,
      qualified_roles_by_location: rolesByServant.get(servant.id) ?? {},
      service_eligibility_by_location_role: serviceEligibilityByServant.get(servant.id) ?? {},
    })),
    qualificationError: roleResult.error ?? (serviceEligibilityReady ? null : serviceEligibilityError),
    serviceEligibilityReady,
    serviceEligibilityError,
  };
}

/** Reloads only Requests-owned data after a request or swap mutation. */
export async function loadRequestRefreshData(client: any): Promise<{
  requests: NonNullable<Awaited<ReturnType<typeof loadServingRequestData>>["requests"]["data"]>;
  requestReads: NonNullable<Awaited<ReturnType<typeof loadServingRequestData>>["reads"]["data"]>;
}> {
  const result = await loadServingRequestData(client);
  return {
    requests: result.requests.error ? [] : result.requests.data ?? [],
    requestReads: result.reads.error ? [] : result.reads.data ?? [],
  };
}
