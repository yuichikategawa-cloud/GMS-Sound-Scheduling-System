/// <reference lib="deno.ns" />

import {
  createInitialDashboardState,
  dashboardStateReducer,
  defaultNotificationPreferences,
} from "../../src/app/state/dashboardState.ts";
import type { DashboardData } from "../../src/app/services/dashboardData.ts";

const templateRow = {
  id: "template-1",
  location_id: "loc-1",
  day_of_week: 0,
  service_name: "Sunday",
  start_time: "09:00",
  end_time: "11:00",
  active: true,
};
const availabilityRuleRow = {
  id: "rule-1",
  servant_id: "servant-1",
  effective_from: "2026-11-07",
  effective_until: null,
  pattern: "weekday",
  status: "unavailable",
} as const;
const servingPreferenceRow = {
  id: "preference-1",
  servant_id: "servant-1",
  rule_type: "allowed_time_window",
  active: true,
} as const;
const availabilityRow = {
  id: "availability-1",
  servant_id: "servant-1",
  service_date: "2026-11-07",
  status: "available",
} as const;
const requestRow = {
  id: "request-1",
  schedule_id: "schedule-1",
  assignment_id: "assignment-1",
  requester_servant_id: "servant-1",
  request_type: "replacement" as const,
  details: "Family commitment",
  status: "pending",
  created_at: "2026-11-06T10:00:00.000Z",
} as const;
const notificationRow = {
  id: "notification-1",
  recipient_user_id: "user-1",
  title: "Schedule update",
  body: "Your assignment has changed.",
  created_at: "2026-11-06T10:00:00.000Z",
  is_read: false,
};

function assertEqual(actual: unknown, expected: unknown, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(message + "\nExpected: " + JSON.stringify(expected) + "\nActual: " + JSON.stringify(actual));
  }
}

Deno.test("dashboard state starts with empty collections and enabled notification defaults", () => {
  const state = createInitialDashboardState();
  assertEqual(state.schedules, [], "Schedule state should start empty.");
  assertEqual(state.memberProfile, null, "The member profile should start unset.");
  assertEqual(state.notificationPrefs, defaultNotificationPreferences,
    "Missing preferences should preserve the all-enabled default.");
  assertEqual(state.scheduleGenerationErrors, [], "Scheduler readiness should start with no stale errors.");
  assertEqual(state.serviceEligibilityReady, false, "Service-rule editing must start disabled until a successful read.");
  assertEqual(state.serviceEligibilityError, null, "Initial service-rule state should not invent a read error.");
});

Deno.test("dashboard hydration replaces all dashboard-owned state atomically", () => {
  const state = createInitialDashboardState();
  const data: DashboardData = {
    locations: [{ id: "loc-1", name: "North Campus" }],
    servants: [{ id: "servant-1", full_name: "Ada", active: true, auth_user_id: "user-1" }],
    templates: [templateRow],
    schedules: [{
      id: "schedule-1",
      service_date: "2026-11-08",
      location_id: "loc-1",
      service_name: "Sunday",
      start_time: "09:00",
      end_time: "11:00",
      location_name: "North Campus",
      assignments: [],
    }],
    availabilityRules: [availabilityRuleRow],
    servingPreferences: [servingPreferenceRow],
    availability: [availabilityRow],
    availabilityDeadline: "2026-11-07",
    requests: [requestRow],
    requestReads: [{ request_id: "request-1", user_id: "user-1" }],
    notifications: [notificationRow],
    auditLogs: [{ id: "audit-1" }],
    memberDirectory: [{ user_id: "user-1", full_name: "Ada" }],
    memberProfile: { user_id: "user-1", full_name: "Ada" },
    accountProfiles: [{ id: "user-1", role: "servant", username: "ada" }],
    notificationPrefs: {
      new_assignments: false,
      schedule_changes: true,
      confirmation_reminders: true,
      availability_deadlines: false,
      request_updates: true,
    },
    scheduleGenerationErrors: ["Rules read failed."],
    serviceEligibilityReady: true,
    serviceEligibilityError: null,
    optionalErrors: [],
  };

  const next = dashboardStateReducer(state, { type: "hydrate", data });
  assertEqual(next.schedules, data.schedules, "Hydration should install Schedule views.");
  assertEqual(next.locations, data.locations, "Hydration should install church locations.");
  assertEqual(next.requests, data.requests, "Hydration should install serving requests.");
  assertEqual(next.notificationPrefs, data.notificationPrefs, "Hydration should install notification preferences.");
  assertEqual(next.auditLogs, data.auditLogs, "Hydration should install audit history.");
  assertEqual(next.scheduleGenerationErrors, data.scheduleGenerationErrors, "Hydration should retain scheduler readiness errors.");
  assertEqual(next.serviceEligibilityReady, true, "Hydration should install the eligibility-read readiness flag.");
  assertEqual(next.serviceEligibilityError, null, "Hydration should clear a previous eligibility-read error.");
});

Deno.test("targeted collection updates support functional updates against the latest state", () => {
  const initial = createInitialDashboardState();
  const withNotification = dashboardStateReducer(initial, {
    type: "set-notifications",
    update: [notificationRow],
  });
  const markedRead = dashboardStateReducer(withNotification, {
    type: "set-notifications",
    update: current => current.map(item => ({ ...item, is_read: true })),
  });
  assertEqual(markedRead.notifications, [{ ...notificationRow, is_read: true }],
    "Functional notification updates should transform the latest state.");

  const withRead = dashboardStateReducer(markedRead, {
    type: "set-request-reads",
    update: current => [...current, { request_id: "request-1", user_id: "user-1" }],
  });
  assertEqual(withRead.requestReads, [{ request_id: "request-1", user_id: "user-1" }],
    "Request-read updates should append to the latest state.");

  const updatedPreferences = dashboardStateReducer(withRead, {
    type: "set-notification-preferences",
    update: current => ({ ...current, request_updates: false }),
  });
  assertEqual(updatedPreferences.notificationPrefs.request_updates, false,
    "Notification preference updates should preserve unmodified fields.");
});

Deno.test("feature-scoped dashboard refresh actions preserve unrelated state", () => {
  const initial = dashboardStateReducer(createInitialDashboardState(), {
    type: "hydrate",
    data: {
      ...createInitialDashboardState(),
      notifications: [notificationRow],
      auditLogs: [{ id: "audit-1" }],
      memberProfile: { user_id: "user-1", full_name: "Ada" },
      optionalErrors: [],
    },
  });

  const scheduleUpdated = dashboardStateReducer(initial, {
    type: "set-schedule-workspace",
    locations: [{ id: "loc-1", name: "North Campus" }],
    templates: [templateRow],
    schedules: [{
      id: "schedule-1",
      service_date: "2026-11-08",
      location_id: "loc-1",
      service_name: "Sunday",
      start_time: "09:00",
      end_time: "11:00",
      location_name: "North Campus",
      assignments: [],
    }],
  });
  assertEqual(scheduleUpdated.notifications, initial.notifications,
    "Schedule refresh must preserve notifications.");
  assertEqual(scheduleUpdated.auditLogs, initial.auditLogs,
    "Schedule refresh must preserve audit history.");
  assertEqual(scheduleUpdated.memberProfile, initial.memberProfile,
    "Schedule refresh must preserve the member profile.");

  const availabilityUpdated = dashboardStateReducer(scheduleUpdated, {
    type: "set-availability-workspace",
    availability: [availabilityRow],
    availabilityRules: [availabilityRuleRow],
    servingPreferences: [servingPreferenceRow],
    availabilityDeadline: "2026-11-07",
  });
  assertEqual(availabilityUpdated.schedules, scheduleUpdated.schedules,
    "Availability refresh must preserve schedules.");
  assertEqual(availabilityUpdated.notifications, initial.notifications,
    "Availability refresh must preserve notifications.");

  const servantsUpdated = dashboardStateReducer(availabilityUpdated, {
    type: "set-servants",
    value: [{ id: "servant-1", full_name: "Ada", active: true, auth_user_id: "user-1" }],
  });
  const requestsUpdated = dashboardStateReducer(servantsUpdated, {
    type: "set-requests",
    requests: [requestRow],
    requestReads: [{ request_id: "request-1", user_id: "user-1" }],
  });
  assertEqual(requestsUpdated.servants, servantsUpdated.servants,
    "Requests refresh must preserve servant records.");
  assertEqual(requestsUpdated.availability, availabilityUpdated.availability,
    "Requests refresh must preserve availability.");
  assertEqual(requestsUpdated.auditLogs, initial.auditLogs,
    "All scoped refreshes must preserve unrelated admin history.");

  const blocked = dashboardStateReducer(requestsUpdated, {
    type: "add-schedule-generation-error",
    value: "Availability refresh failed.",
  });
  const blockedAgain = dashboardStateReducer(blocked, {
    type: "add-schedule-generation-error",
    value: "Availability refresh failed.",
  });
  assertEqual(blocked.scheduleGenerationErrors, ["Availability refresh failed."],
    "A failed targeted refresh must block Smart Scheduling.");
  assertEqual(blockedAgain.scheduleGenerationErrors, ["Availability refresh failed."],
    "Repeated failures must not duplicate the same scheduler blocker.");
});

Deno.test("session identity reset clears every previous account dashboard dataset", () => {
  const hydrated = dashboardStateReducer(createInitialDashboardState(), {
    type: "hydrate",
    data: {
      ...createInitialDashboardState(),
      locations: [{ id: "loc-1", name: "North Campus" }],
      schedules: [{
        id: "schedule-1",
        service_date: "2026-11-08",
        location_id: "loc-1",
        service_name: "Sunday",
        start_time: "09:00",
        end_time: "11:00",
        location_name: "North Campus",
        assignments: [],
      }],
      memberProfile: { user_id: "user-1", full_name: "Ada" },
      memberDirectory: [{ user_id: "user-1", full_name: "Ada" }],
      availability: [availabilityRow],
      requests: [requestRow],
      notifications: [notificationRow],
      optionalErrors: [],
    },
  });

  const cleared = dashboardStateReducer(hydrated, { type: "clear-member-data" });
  assertEqual(cleared.memberProfile, null, "Sign-out should clear the selected member profile.");
  assertEqual(cleared.memberDirectory, [], "Sign-out should clear member directory rows.");
  assertEqual(cleared.availability, [], "Sign-out should clear Availability rows.");
  assertEqual(cleared.requests, [], "Sign-out should clear Requests rows.");
  assertEqual(cleared.notifications, [], "Sign-out should clear notifications.");
  assertEqual(cleared.schedules, [], "Schedule rows from the previous account must not survive an identity change.");
  assertEqual(cleared.locations, [], "Church data must be rehydrated for the next account.");
  assertEqual(cleared.servants, [], "Servant rows from the previous account must be cleared.");
  assertEqual(cleared.templates, [], "Templates must be rehydrated for the next account.");
  assertEqual(cleared.auditLogs, [], "Audit data from the previous account must be cleared.");
  assertEqual(cleared.accountProfiles, [], "Account lookup data from the previous account must be cleared.");
  assertEqual(cleared.availabilityDeadline, "", "The previous account's deadline state must be reset.");
  assertEqual(cleared.scheduleGenerationErrors, [], "Scheduler readiness errors must be cleared on identity change.");
  assertEqual(cleared.serviceEligibilityReady, false, "Service-rule editing must return to unverified after a session reset.");
  assertEqual(cleared.serviceEligibilityError, null, "Session reset must clear the previous service-rule error.");
  assertEqual(cleared.notificationPrefs, defaultNotificationPreferences, "Notification preferences must return to defaults before the new account loads.");
});


Deno.test("lazy admin datasets can be applied independently without replacing core dashboard state", () => {
  const initial = createInitialDashboardState();
  const auditUpdated = dashboardStateReducer(initial, {
    type: "set-audit-logs",
    value: [{ id: "audit-1" }],
  });
  const directoryUpdated = dashboardStateReducer(auditUpdated, {
    type: "set-servant-directory",
    memberDirectory: [{ user_id: "user-1", full_name: "Ada" }],
    accountProfiles: [{ id: "user-1", role: "servant", username: "ada" }],
  });
  assertEqual(directoryUpdated.auditLogs, [{ id: "audit-1" }],
    "Directory hydration must preserve independently loaded audit history.");
  assertEqual(directoryUpdated.memberDirectory, [{ user_id: "user-1", full_name: "Ada" }],
    "The reducer should accept deferred member directory rows.");
  assertEqual(directoryUpdated.schedules, [],
    "Auxiliary tab hydration must not replace schedule state.");
});


Deno.test("service eligibility readiness can be changed only through an explicit verified refresh result", () => {
  const initial = createInitialDashboardState();
  const unavailable = dashboardStateReducer(initial, {
    type: "set-service-eligibility-status",
    ready: false,
    error: "Service rules could not be loaded.",
  });
  assertEqual(unavailable.serviceEligibilityReady, false, "A failed read must leave service-rule editing disabled.");
  assertEqual(unavailable.serviceEligibilityError, "Service rules could not be loaded.", "The read failure should remain visible.");
  const available = dashboardStateReducer(unavailable, {
    type: "set-service-eligibility-status",
    ready: true,
    error: null,
  });
  assertEqual(available.serviceEligibilityReady, true, "A verified refresh can re-enable editing.");
  assertEqual(available.serviceEligibilityError, null, "A successful refresh clears the stale error.");
});
