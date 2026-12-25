import type { Assignment, Location, Schedule, ScheduleView, Servant } from "../../types";
import type {
  ServantDirectoryAccountProfile,
  ServantDirectoryMember,
} from "../../features/servants/services/servantDirectory";
import { mapSchedules } from "../../features/schedule/services/mapSchedules";
import {
  loadScheduleWorkspaceData,
  type ServiceTemplate,
} from "../../features/schedule/services/scheduleData";
import type {
  AvailabilityRecord,
  RecurringAvailabilityRule,
} from "../../features/availability/services/recurringAvailability";
import type { ServingPreferenceRecord } from "../../features/availability/services/availabilityData";
import type {
  ServingRequestRecord,
  ServingRequestReadMarker,
} from "../../features/requests/services/requestData";
import type {
  NotificationPreferenceState,
  ServingNotificationRecord,
} from "../../features/notifications/services/notificationData";
export type { NotificationPreferenceState } from "../../features/notifications/services/notificationData";
import type { AuditLogRecord } from "../../features/audit/services/auditData";
import { loadAvailabilityWorkspaceData } from "../../features/availability/services/availabilityData";
import {
  loadServantLocationRoleRecords,
  loadServantLocationRoleServiceEligibilityRecords,
  loadServantRecords,
  retainActiveRecurringServiceEligibility,
} from "../../features/servants/services/servantManagement";
import { loadServantMemberProfile } from "../../features/servants/services/servantDirectory";
import { loadServingRequestData } from "../../features/requests/services/requestData";
import { loadServingNotificationData } from "../../features/notifications/services/notificationData";

export interface DashboardDataLoaders {
  loadScheduleWorkspaceData: typeof loadScheduleWorkspaceData;
  loadServantRecords: typeof loadServantRecords;
  loadServantLocationRoleRecords: typeof loadServantLocationRoleRecords;
  loadServantLocationRoleServiceEligibilityRecords: typeof loadServantLocationRoleServiceEligibilityRecords;
  loadAvailabilityWorkspaceData: typeof loadAvailabilityWorkspaceData;
  loadServingRequestData: typeof loadServingRequestData;
  loadServingNotificationData: typeof loadServingNotificationData;
  loadServantMemberProfile: typeof loadServantMemberProfile;
}

export interface DashboardData {
  locations: Location[];
  servants: Servant[];
  templates: ServiceTemplate[];
  schedules: ScheduleView[];
  availabilityRules: RecurringAvailabilityRule[];
  servingPreferences: ServingPreferenceRecord[];
  availability: AvailabilityRecord[];
  availabilityDeadline: string;
  requests: ServingRequestRecord[];
  requestReads: ServingRequestReadMarker[];
  notifications: ServingNotificationRecord[];
  auditLogs: AuditLogRecord[];
  memberDirectory: ServantDirectoryMember[];
  memberProfile: ServantDirectoryMember | null;
  accountProfiles: ServantDirectoryAccountProfile[];
  notificationPrefs: NotificationPreferenceState;
  scheduleGenerationErrors: string[];
  serviceEligibilityReady: boolean;
  serviceEligibilityError: string | null;
  optionalErrors: string[];
}

const defaultLoaders: DashboardDataLoaders = {
  loadScheduleWorkspaceData,
  loadServantRecords,
  loadServantLocationRoleRecords,
  loadServantLocationRoleServiceEligibilityRecords,
  loadAvailabilityWorkspaceData,
  loadServingRequestData,
  loadServingNotificationData,
  loadServantMemberProfile,
};

/**
 * Coordinates the cross-feature dashboard reads and preserves required-vs-optional
 * fallback rules. React state and loading feedback remain owned by App.
 */
export async function loadDashboardData(
  client: any,
  userId: string,
  loaders: DashboardDataLoaders = defaultLoaders,
  now: Date = new Date(),
  isAdmin = false,
): Promise<DashboardData> {
  const notificationCutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [
    scheduleDataRes,
    servantRes,
    servantLocationRolesRes,
    servantServiceEligibilityRes,
    availabilityDataRes,
    requestDataRes,
    notificationDataRes,
    memberProfileRes,
  ] = await Promise.all([
    loaders.loadScheduleWorkspaceData(client),
    loaders.loadServantRecords(client),
    loaders.loadServantLocationRoleRecords(client),
    loaders.loadServantLocationRoleServiceEligibilityRecords(client),
    loaders.loadAvailabilityWorkspaceData(client),
    loaders.loadServingRequestData(client),
    loaders.loadServingNotificationData(client, notificationCutoff, userId),
    isAdmin
      ? Promise.resolve({ data: null, error: null })
      : loaders.loadServantMemberProfile(client, userId),
  ]);

  for (const result of [
    scheduleDataRes.locations,
    servantRes,
    scheduleDataRes.schedules,
    scheduleDataRes.assignments,
  ]) {
    if (result.error) throw result.error;
  }

  const serviceEligibilityReady = !servantServiceEligibilityRes.error &&
    Array.isArray(servantServiceEligibilityRes.data) &&
    !scheduleDataRes.templates.error &&
    Array.isArray(scheduleDataRes.templates.data);
  const serviceEligibilityError = serviceEligibilityReady
    ? null
    : (
      typeof servantServiceEligibilityRes.error === "object" &&
      servantServiceEligibilityRes.error !== null &&
      "message" in servantServiceEligibilityRes.error &&
      typeof servantServiceEligibilityRes.error.message === "string"
    )
    ? servantServiceEligibilityRes.error.message
    : servantServiceEligibilityRes.error instanceof Error
    ? servantServiceEligibilityRes.error.message
    : scheduleDataRes.templates.error
    ? scheduleDataRes.templates.error.message || "Recurring service templates could not be loaded."
    : "Service-specific servant eligibility could not be verified. Refresh the workspace before editing these rules.";

  const scheduleGenerationErrors = [
    ...availabilityDataRes.generationErrors,
    ...(servantLocationRolesRes.error
      ? [(
        typeof servantLocationRolesRes.error === "object" &&
        servantLocationRolesRes.error !== null &&
        "message" in servantLocationRolesRes.error &&
        typeof servantLocationRolesRes.error.message === "string"
      )
        ? servantLocationRolesRes.error.message
        : servantLocationRolesRes.error instanceof Error
        ? servantLocationRolesRes.error.message
        : "Church-specific servant qualifications could not be loaded. Smart Scheduling is unavailable until they can be verified."]
      : []),
    ...(
      servantServiceEligibilityRes.error ||
      (!Array.isArray(servantServiceEligibilityRes.data) && !scheduleDataRes.templates.error)
        ? [serviceEligibilityError ?? "Service-specific servant eligibility could not be verified."]
        : []
    ),
    ...(scheduleDataRes.templates.error
      ? [scheduleDataRes.templates.error.message || "Service templates could not be loaded."]
      : []),
    ...(requestDataRes.requests.error
      ? [requestDataRes.requests.error.message || "Pending serving requests could not be loaded."]
      : []),
  ];
  const optionalErrors = [
    ...availabilityDataRes.optionalErrors,
    ...[
      scheduleDataRes.templates,
      requestDataRes.requests,
      requestDataRes.reads,
      notificationDataRes.notifications,
      notificationDataRes.preferences,
      memberProfileRes,
    ]
      .filter(result => result.error)
      .map(result => result.error!.message),
  ];

  const locations = (scheduleDataRes.locations.data ?? []) as Location[];
  const locationRolesByServant = new Map<string, Record<string, import("../../types").Role[]>>();
  for (const servant of (servantRes.data ?? []) as Servant[]) {
    locationRolesByServant.set(
      servant.id,
      Object.fromEntries(locations.map((location) => [location.id, []])),
    );
  }
  for (const permission of servantLocationRolesRes.data ?? []) {
    const byLocation = locationRolesByServant.get(permission.servant_id);
    if (!byLocation || !locations.some((location) => location.id === permission.location_id)) continue;
    const current = byLocation[permission.location_id] ?? [];
    byLocation[permission.location_id] = [...current, permission.role];
  }
  const serviceEligibilityByServant = new Map<
    string,
    import("../../types").ServantRoleServiceEligibilityMatrix
  >();
  for (const servant of (servantRes.data ?? []) as Servant[]) {
    serviceEligibilityByServant.set(servant.id, {});
  }
  for (const rule of servantServiceEligibilityRes.data ?? []) {
    const byLocation = serviceEligibilityByServant.get(rule.servant_id);
    if (!byLocation || !locations.some((location) => location.id === rule.location_id)) continue;
    byLocation[rule.location_id] = {
      ...(byLocation[rule.location_id] ?? {}),
      [rule.role]: [...new Set(rule.allowed_service_names ?? [])],
    };
  }
  // Legacy rule rows may contain one-off names from older UI behavior.
  // Remove those values from the effective scheduler matrix only after the
  // active recurring-template query has been verified successfully.
  if (!scheduleDataRes.templates.error && Array.isArray(scheduleDataRes.templates.data)) {
    for (const [servantId, matrix] of serviceEligibilityByServant) {
      serviceEligibilityByServant.set(
        servantId,
        retainActiveRecurringServiceEligibility(
          matrix,
          scheduleDataRes.templates.data as ServiceTemplate[],
        ),
      );
    }
  }
  const servants = ((servantRes.data ?? []) as Servant[]).map((servant) => ({
    ...servant,
    qualified_roles_by_location: locationRolesByServant.get(servant.id) ?? {},
    service_eligibility_by_location_role: serviceEligibilityByServant.get(servant.id) ?? {},
  }));
  const assignments = (scheduleDataRes.assignments.data ?? []) as Assignment[];
  const schedules = mapSchedules(
    (scheduleDataRes.schedules.data ?? []) as Schedule[],
    assignments,
    locations,
    servants,
  );
  return {
    locations,
    servants,
    templates: scheduleDataRes.templates.error ? [] : (scheduleDataRes.templates.data ?? []),
    schedules,
    availabilityRules: availabilityDataRes.rules,
    servingPreferences: availabilityDataRes.preferences,
    availability: availabilityDataRes.availability,
    availabilityDeadline: availabilityDataRes.deadline,
    requests: requestDataRes.requests.error ? [] : (requestDataRes.requests.data ?? []),
    requestReads: requestDataRes.reads.error ? [] : (requestDataRes.reads.data ?? []),
    notifications: notificationDataRes.notifications.error
      ? []
      : (notificationDataRes.notifications.data ?? []),
    // Admin audit and directory data are loaded only when their screens are opened.
    auditLogs: [],
    memberDirectory: [],
    memberProfile: memberProfileRes.error ? null : memberProfileRes.data,
    accountProfiles: [],
    notificationPrefs: notificationDataRes.preferences.error || !notificationDataRes.preferences.data
      ? {
        new_assignments: true,
        schedule_changes: true,
        confirmation_reminders: true,
        availability_deadlines: true,
        request_updates: true,
      }
      : notificationDataRes.preferences.data,
    scheduleGenerationErrors,
    serviceEligibilityReady,
    serviceEligibilityError,
    optionalErrors,
  };
}
