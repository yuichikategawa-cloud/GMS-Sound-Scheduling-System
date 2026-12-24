import type { DashboardData, NotificationPreferenceState } from "../services/dashboardData";

export type DashboardState = Omit<DashboardData, "optionalErrors">;

export type DashboardStateUpdater<Value> =
  | Value
  | ((current: Value) => Value);

export const defaultNotificationPreferences: NotificationPreferenceState = {
  new_assignments: true,
  schedule_changes: true,
  confirmation_reminders: true,
  availability_deadlines: true,
  request_updates: true,
};

export function createInitialDashboardState(): DashboardState {
  return {
    locations: [],
    servants: [],
    templates: [],
    schedules: [],
    availabilityRules: [],
    servingPreferences: [],
    availability: [],
    availabilityDeadline: "",
    requests: [],
    requestReads: [],
    notifications: [],
    auditLogs: [],
    memberDirectory: [],
    memberProfile: null,
    accountProfiles: [],
    notificationPrefs: { ...defaultNotificationPreferences },
    scheduleGenerationErrors: [],
    serviceEligibilityReady: false,
    serviceEligibilityError: null,
  };
}

export type DashboardStateAction =
  | { type: "hydrate"; data: DashboardData }
  | { type: "clear-member-data" }
  | {
    type: "set-notifications";
    update: DashboardStateUpdater<DashboardState["notifications"]>;
  }
  | {
    type: "set-notification-preferences";
    update: DashboardStateUpdater<DashboardState["notificationPrefs"]>;
  }
  | {
    type: "set-request-reads";
    update: DashboardStateUpdater<DashboardState["requestReads"]>;
  }
  | { type: "set-availability-deadline"; value: string }
  | {
    type: "set-schedule-workspace";
    locations: DashboardState["locations"];
    templates: DashboardState["templates"];
    schedules: DashboardState["schedules"];
  }
  | {
    type: "set-availability-workspace";
    availability: DashboardState["availability"];
    availabilityRules: DashboardState["availabilityRules"];
    servingPreferences: DashboardState["servingPreferences"];
    availabilityDeadline: string;
  }
  | { type: "set-servants"; value: DashboardState["servants"] }
  | { type: "set-service-eligibility-status"; ready: boolean; error: string | null }
  | { type: "add-schedule-generation-error"; value: string }
  | {
    type: "set-requests";
    requests: DashboardState["requests"];
    requestReads: DashboardState["requestReads"];
  }
  | { type: "set-audit-logs"; value: DashboardState["auditLogs"] }
  | {
    type: "set-servant-directory";
    memberDirectory: DashboardState["memberDirectory"];
    accountProfiles: DashboardState["accountProfiles"];
  };

function resolveUpdate<Value>(
  current: Value,
  update: DashboardStateUpdater<Value>,
): Value {
  return typeof update === "function"
    ? (update as (previous: Value) => Value)(current)
    : update;
}

/** Applies one atomic dashboard hydration or a targeted, typed state update. */
export function dashboardStateReducer(
  state: DashboardState,
  action: DashboardStateAction,
): DashboardState {
  switch (action.type) {
    case "hydrate": {
      const data = action.data;
      return {
        locations: data.locations,
        servants: data.servants,
        templates: data.templates,
        schedules: data.schedules,
        availabilityRules: data.availabilityRules,
        servingPreferences: data.servingPreferences,
        availability: data.availability,
        availabilityDeadline: data.availabilityDeadline,
        requests: data.requests,
        requestReads: data.requestReads,
        notifications: data.notifications,
        auditLogs: data.auditLogs,
        memberDirectory: data.memberDirectory,
        memberProfile: data.memberProfile,
        accountProfiles: data.accountProfiles,
        notificationPrefs: data.notificationPrefs,
        scheduleGenerationErrors: data.scheduleGenerationErrors ?? [],
        serviceEligibilityReady: data.serviceEligibilityReady,
        serviceEligibilityError: data.serviceEligibilityError,
      };
    }
    case "clear-member-data":
      // Session identity changes invalidate every dataset hydrated for the
      // previous account, not only the member-facing collections.
      return createInitialDashboardState();
    case "set-notifications":
      return {
        ...state,
        notifications: resolveUpdate(state.notifications, action.update),
      };
    case "set-notification-preferences":
      return {
        ...state,
        notificationPrefs: resolveUpdate(state.notificationPrefs, action.update),
      };
    case "set-request-reads":
      return {
        ...state,
        requestReads: resolveUpdate(state.requestReads, action.update),
      };
    case "set-availability-deadline":
      return { ...state, availabilityDeadline: action.value };
    case "set-schedule-workspace":
      return {
        ...state,
        locations: action.locations,
        templates: action.templates,
        schedules: action.schedules,
      };
    case "set-availability-workspace":
      return {
        ...state,
        availability: action.availability,
        availabilityRules: action.availabilityRules,
        servingPreferences: action.servingPreferences,
        availabilityDeadline: action.availabilityDeadline,
      };
    case "set-servants":
      return { ...state, servants: action.value };
    case "set-service-eligibility-status":
      return {
        ...state,
        serviceEligibilityReady: action.ready,
        serviceEligibilityError: action.error,
      };
    case "add-schedule-generation-error":
      return {
        ...state,
        scheduleGenerationErrors: state.scheduleGenerationErrors.includes(action.value)
          ? state.scheduleGenerationErrors
          : [...state.scheduleGenerationErrors, action.value],
      };
    case "set-requests":
      return {
        ...state,
        requests: action.requests,
        requestReads: action.requestReads,
      };
    case "set-audit-logs":
      return { ...state, auditLogs: action.value };
    case "set-servant-directory":
      return {
        ...state,
        memberDirectory: action.memberDirectory,
        accountProfiles: action.accountProfiles,
      };
    default:
      return state;
  }
}
