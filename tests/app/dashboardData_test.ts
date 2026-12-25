/// <reference lib="deno.ns" />

import {
  loadDashboardData,
  type DashboardDataLoaders,
} from "../../src/app/services/dashboardData.ts";
import { loadServantRefreshData } from "../../src/app/services/dashboardRefresh.ts";

function assertEqual(actual: unknown, expected: unknown, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(message + "\nExpected: " + JSON.stringify(expected) + "\nActual: " + JSON.stringify(actual));
  }
}

function assertSame(actual: unknown, expected: unknown, message: string): void {
  if (actual !== expected) throw new Error(message);
}

const now = new Date("2026-11-06T12:00:00.000Z");
const locations = [
  { id: "location-1", name: "North Campus" },
  { id: "location-2", name: "South Campus" },
];
const servants = [{ id: "servant-1", full_name: "Ada", active: true, auth_user_id: "user-1" }];
const scheduleData = {
  locations: { data: locations, error: null },
  templates: {
    data: [
      { id: "template-1", location_id: "location-1", day_of_week: 0, service_name: "Service 1", start_time: "09:00", end_time: "10:00", active: true },
      { id: "template-2", location_id: "location-1", day_of_week: 0, service_name: "Service 2", start_time: "10:00", end_time: "11:00", active: true },
      { id: "template-6", location_id: "location-1", day_of_week: 0, service_name: "Service 6", start_time: "11:00", end_time: "12:00", active: true },
      { id: "template-7", location_id: "location-1", day_of_week: 0, service_name: "Service 7", start_time: "12:00", end_time: "13:00", active: true },
      { id: "template-archived", location_id: "location-1", day_of_week: 0, service_name: "Archived Service", start_time: "13:00", end_time: "14:00", active: false },
    ],
    error: null,
  },
  schedules: { data: [{
    id: "schedule-1",
    service_date: "2026-11-08",
    location_id: "location-1",
    service_name: "Sunday Service",
    start_time: "09:00",
    end_time: "11:00",
  }], error: null },
  assignments: { data: [{
    id: "assignment-1",
    schedule_id: "schedule-1",
    servant_id: "servant-1",
    role: "FOH",
    confirmation_status: "pending",
  }], error: null },
};

function createLoaders(overrides: Record<string, unknown> = {}) {
  const calls: Array<{ loader: string; args: unknown[] }> = [];
  const defaults = {
    loadScheduleWorkspaceData: async (...args: unknown[]) => {
      calls.push({ loader: "schedule", args });
      return scheduleData;
    },
    loadServantRecords: async (...args: unknown[]) => {
      calls.push({ loader: "servants", args });
      return { data: servants, error: null };
    },
    loadServantLocationRoleRecords: async (...args: unknown[]) => {
      calls.push({ loader: "servant-location-roles", args });
      return {
        data: [
          { servant_id: "servant-1", location_id: "location-1", role: "FOH" as const },
          { servant_id: "servant-1", location_id: "location-2", role: "Monitor" as const },
        ],
        error: null,
      };
    },
    loadServantLocationRoleServiceEligibilityRecords: async (...args: unknown[]) => {
      calls.push({ loader: "servant-service-eligibility", args });
      return {
        data: [{
          servant_id: "servant-1",
          location_id: "location-1",
          role: "FOH" as const,
          allowed_service_names: ["Service 1", "Service 2", "Service 6", "Service 7", "Breakfast With God"],
        }, {
          servant_id: "servant-1",
          location_id: "location-1",
          role: "Monitor" as const,
          allowed_service_names: ["Leader Community"],
        }],
        error: null,
      };
    },
    loadAvailabilityWorkspaceData: async (...args: unknown[]) => {
      calls.push({ loader: "availability", args });
      return {
        availability: [{ id: "availability-1" }],
        rules: [{ id: "rule-1" }],
        preferences: [{ id: "preference-1" }],
        deadline: "2026-11-07",
        optionalErrors: [],
        generationErrors: [],
      };
    },
    loadServingRequestData: async (...args: unknown[]) => {
      calls.push({ loader: "requests", args });
      return {
        requests: { data: [{ id: "request-1" }], error: null },
        reads: { data: [], error: null },
      };
    },
    loadServingNotificationData: async (...args: unknown[]) => {
      calls.push({ loader: "notifications", args });
      return {
        notifications: { data: [{ id: "notification-1" }], error: null },
        preferences: { data: { new_assignments: false }, error: null },
      };
    },
    loadServantMemberProfile: async (...args: unknown[]) => {
      calls.push({ loader: "member-profile", args });
      return { data: { user_id: "user-1", full_name: "Ada" }, error: null };
    },
  };
  return {
    calls,
    loaders: { ...defaults, ...overrides } as unknown as DashboardDataLoaders,
  };
}

Deno.test("dashboard loading composes feature data and maps shared Schedule views", async () => {
  const { loaders, calls } = createLoaders();
  const result = await loadDashboardData({ client: "test" }, "user-1", loaders, now);

  assertEqual(calls.map(call => call.loader).sort(), [
    "availability",
    "member-profile",
    "notifications",
    "requests",
    "schedule",
    "servant-location-roles",
    "servant-service-eligibility",
    "servants",
  ], "Dashboard loading must call each feature data boundary.");
  assertEqual(calls.find(call => call.loader === "notifications")?.args.slice(1), [
    "2026-10-07T12:00:00.000Z",
    "user-1",
  ], "Notification data must retain its 30-day cutoff and active user ID.");
  assertEqual(result.locations, locations, "Dashboard must return required location data.");
  assertEqual(result.servants[0].qualified_roles_by_location, {
    "location-1": ["FOH"],
    "location-2": ["Monitor"],
  }, "The servant role map must hydrate church-specific qualification rows.");
  assertEqual(result.servants[0].service_eligibility_by_location_role, {
    "location-1": { FOH: ["Service 1", "Service 2", "Service 6", "Service 7"] },
  }, "Hydration retains active recurring services but removes special-only names so they cannot restrict normal assignments.");
  assertEqual(result.schedules[0], {
    ...scheduleData.schedules.data[0],
    location_name: "North Campus",
    assignments: [{
      id: "assignment-1",
      role: "FOH",
      servant_id: "servant-1",
      servant_name: "Ada",
      confirmation_status: "pending",
    }],
  }, "Dashboard loading must map Schedule rows to the same display model.");
  assertEqual(result.memberProfile, { user_id: "user-1", full_name: "Ada" },
    "The active user's member profile must be selected from the optional directory.");
  assertEqual(result.notificationPrefs, { new_assignments: false },
    "A successful preference row must pass through unchanged.");
  assertEqual(result.scheduleGenerationErrors, [], "Successful required scheduler input reads should leave generation ready.");
  assertEqual(result.serviceEligibilityReady, true, "A successful eligibility query must mark the admin editor safe to use.");
  assertEqual(result.serviceEligibilityError, null, "A successful eligibility query must not retain an error.");
});

Deno.test("dashboard loading keeps optional-data warnings and empty fallbacks independent", async () => {
  const optionalError = { message: "Optional table unavailable." };
  const { loaders } = createLoaders({
    loadScheduleWorkspaceData: async () => ({
      ...scheduleData,
      templates: { data: null, error: optionalError },
    }),
    loadAvailabilityWorkspaceData: async () => ({
      availability: [],
      rules: [],
      preferences: [],
      deadline: "",
      optionalErrors: ["Recurring availability unavailable."],
      generationErrors: ["Recurring availability unavailable."],
    }),
    loadServingRequestData: async () => ({
      requests: { data: null, error: optionalError },
      reads: { data: [], error: null },
    }),
    loadServingNotificationData: async () => ({
      notifications: { data: null, error: optionalError },
      preferences: { data: null, error: optionalError },
    }),
    loadServantMemberProfile: async () => ({ data: null, error: optionalError }),
  });

  const result = await loadDashboardData({}, "user-1", loaders, now);

  assertEqual(result.templates, [], "Optional template failure must not blank the dashboard.");
  assertEqual(result.requests, [], "Optional request failure must retain the empty fallback.");
  assertEqual(result.notifications, [], "Optional notification failure must retain the empty fallback.");
  assertEqual(result.auditLogs, [], "Optional audit failure must retain the empty fallback.");
  assertEqual(result.memberDirectory, [], "Optional member profile failure must retain the empty fallback.");
  assertEqual(result.accountProfiles, [], "Optional account profile failure must retain the empty fallback.");
  assertEqual(result.notificationPrefs, {
    new_assignments: true,
    schedule_changes: true,
    confirmation_reminders: true,
    availability_deadlines: true,
    request_updates: true,
  }, "Missing or failed preferences must retain all-enabled defaults.");
  assertEqual(result.optionalErrors.length, 6,
    "Dashboard must report optional profile failure while deferring admin-only datasets.");
  assertEqual(result.scheduleGenerationErrors, ["Recurring availability unavailable.", optionalError.message, optionalError.message],
    "Monthly generation readiness must fail closed on critical Availability, template and pending-request reads.");
});

Deno.test("dashboard loading fails when a required Schedule or Servants query fails", async () => {
  const requiredError = { message: "Schedule rows are required." };
  const { loaders } = createLoaders({
    loadScheduleWorkspaceData: async () => ({
      ...scheduleData,
      schedules: { data: null, error: requiredError },
    }),
  });

  let caught: unknown = null;
  try {
    await loadDashboardData({}, "user-1", loaders, now);
  } catch (error) {
    caught = error;
  }
  assertSame(caught, requiredError, "Required dashboard query errors must propagate unchanged.");
});


Deno.test("dashboard blocks Smart Scheduling when church-specific qualification data cannot be verified", async () => {
  const { loaders } = createLoaders({
    loadServantLocationRoleRecords: async () => ({
      data: null,
      error: { message: "Permission matrix unavailable" },
    }),
  });
  const result = await loadDashboardData({ client: "test" }, "user-1", loaders, now);

  assertEqual(
    result.scheduleGenerationErrors.some(error => error.includes("Permission matrix unavailable")),
    true,
    "A missing church-role dataset must block automatic scheduling rather than fall back to a broad global role list.",
  );
  assertEqual(
    result.servants[0].qualified_roles_by_location,
    { "location-1": [], "location-2": [] },
    "A failed permission lookup must never grant default roles to a church.",
  );
});



Deno.test("dashboard disables auto scheduling when service-specific eligibility cannot be loaded", async () => {
  const { loaders } = createLoaders({
    loadServantLocationRoleServiceEligibilityRecords: async () => ({
      data: null,
      error: { message: "Service allow-lists unavailable" },
    }),
  });
  const result = await loadDashboardData({ client: "test" }, "user-1", loaders, now);
  assertEqual(
    result.scheduleGenerationErrors.some(error => error.includes("Service allow-lists unavailable")),
    true,
    "A failed allow-list lookup must fail closed instead of silently permitting all services.",
  );
  assertEqual(result.serviceEligibilityReady, false,
    "A failed eligibility query must disable service-rule editing.");
  assertEqual(result.serviceEligibilityError, "Service allow-lists unavailable",
    "The editor should display the eligibility read error rather than treating it as an empty rule set.");
});
Deno.test("admin dashboard skips the servant member-profile query and defers admin-only collections", async () => {
  const { loaders, calls } = createLoaders();
  const result = await loadDashboardData({ client: "test" }, "admin-1", loaders, now, true);
  assertEqual(calls.some(call => call.loader === "member-profile"), false,
    "Admin initial loads should skip the servant member-profile query.");
  assertSame(result.memberProfile, null, "Admin initial loads should not hydrate servant member-profile data.");
  assertEqual(result.auditLogs, [], "Audit history must stay deferred until the Audit tab is opened.");
  assertEqual(result.memberDirectory, [], "Directory data must stay deferred until Servant Information is opened.");
});


Deno.test("dashboard blocks service-rule editing when an eligibility query returns no rows payload without an error", async () => {
  const { loaders } = createLoaders({
    loadServantLocationRoleServiceEligibilityRecords: async () => ({
      data: null,
      error: null,
    }),
  });
  const result = await loadDashboardData({ client: "test" }, "user-1", loaders, now);
  assertEqual(result.serviceEligibilityReady, false,
    "A malformed successful response must not be interpreted as an unrestricted empty rules table.");
  assertEqual(result.serviceEligibilityError,
    "Service-specific servant eligibility could not be verified. Refresh the workspace before editing these rules.",
    "The editor should explain that rule state was not verified.");
  assertEqual(Boolean(result.serviceEligibilityError && result.scheduleGenerationErrors.includes(result.serviceEligibilityError)),
    true, "Smart Scheduling must also fail closed when the eligibility payload is malformed.");
});


Deno.test("servant refresh removes one-off names from effective recurring eligibility", async () => {
  const client = {
    from(table: string) {
      if (table === "servants") {
        return { select: () => ({ order: async () => ({ data: servants, error: null }) }) };
      }
      if (table === "servant_location_roles") {
        return { select: async () => ({ data: [], error: null }) };
      }
      if (table === "servant_location_role_service_eligibility") {
        return {
          select: async () => ({
            data: [
              {
                servant_id: "servant-1",
                location_id: "location-1",
                role: "FOH" as const,
                allowed_service_names: ["Service 1", "Breakfast With God"],
              },
              {
                servant_id: "servant-1",
                location_id: "location-1",
                role: "Monitor" as const,
                allowed_service_names: ["Leader Community"],
              },
            ],
            error: null,
          }),
        };
      }
      throw new Error("Unexpected servant refresh table: " + table);
    },
  };
  const activeTemplates = [
    { id: "template-1", location_id: "location-1", day_of_week: 0, service_name: "Service 1", start_time: "09:00", end_time: "10:00", active: true },
    { id: "template-old", location_id: "location-1", day_of_week: 0, service_name: "Archived Service", start_time: "10:00", end_time: "11:00", active: false },
  ];
  const result = await loadServantRefreshData(client, locations, activeTemplates);
  assertEqual(result.serviceEligibilityReady, true, "Verified template and rule reads should leave the editor ready.");
  assertEqual(result.servants[0].service_eligibility_by_location_role, {
    "location-1": { FOH: ["Service 1"] },
  }, "The refresh must remove special-only names and inactive template names from the effective recurring allow-list.");
});

Deno.test("servant refresh reports unverified service eligibility instead of treating a failed read as unrestricted", async () => {
  const serviceReadError = { message: "Service-specific eligibility read failed." };
  const client = {
    from(table: string) {
      if (table === "servants") {
        return {
          select: () => ({
            order: async () => ({ data: servants, error: null }),
          }),
        };
      }
      if (table === "servant_location_roles") {
        return {
          select: async () => ({
            data: [{ servant_id: "servant-1", location_id: "location-1", role: "FOH" as const }],
            error: null,
          }),
        };
      }
      if (table === "servant_location_role_service_eligibility") {
        return {
          select: async () => ({ data: null, error: serviceReadError }),
        };
      }
      throw new Error("Unexpected servant refresh table: " + table);
    },
  };

  const result = await loadServantRefreshData(client, locations);
  assertEqual(result.serviceEligibilityReady, false,
    "A failed targeted refresh must not mark saved service restrictions as verified.");
  assertEqual(result.serviceEligibilityError, serviceReadError.message,
    "The refresh must retain a useful read failure for the admin editor.");
  assertEqual(result.qualificationError, serviceReadError.message,
    "The refresh must signal the caller to pause scheduling with the useful read error.");
  assertEqual(result.servants[0].service_eligibility_by_location_role, {},
    "A failed lookup may return an empty in-memory placeholder only while readiness remains false.");
});
