/// <reference lib="deno.ns" />

import { findCoverCandidates } from "../../src/features/coverage/services/coverCandidates.ts";
import {
  hasNonDeclinedServingAssignment,
  isServingPreferenceEligible,
} from "../../src/shared/scheduling/servingPreferenceEligibility.ts";

import type { ScheduleView, Servant } from "../../src/types.ts";
import type { AvailabilityRecord, ServingRequestRecord, ServingPreferenceRecord } from "../../src/shared/contracts/scheduling.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function schedule(
  id: string,
  date: string,
  locationId: string,
  locationName: string,
  serviceName: string,
  start: string,
  end: string,
  assignments: ScheduleView["assignments"],
): ScheduleView {
  return {
    id,
    service_date: date,
    location_id: locationId,
    location_name: locationName,
    service_name: serviceName,
    start_time: start,
    end_time: end,
    status: "published",
    assignments,
  };
}

const targetDate = "2026-12-20";
const requesterId = "requester";
const request: ServingRequestRecord = {
  id: "replacement-1",
  schedule_id: "service-3",
  assignment_id: "assignment-3",
  assignment_ids: ["assignment-3", "assignment-4"],
  requester_servant_id: requesterId,
  request_type: "replacement",
  details: "Family commitment",
  status: "pending",
  created_at: "2026-12-03T00:00:00Z",
};

const schedules: ScheduleView[] = [
  schedule("prior-1", "2026-12-05", "bsd", "GMS BSD", "Service 1", "07:00", "09:00", [
    { id: "prior-a", role: "FOH", servant_id: "candidate", servant_name: "Candidate" },
  ]),
  schedule("prior-2", "2026-12-05", "bsd", "GMS BSD", "Service 2", "09:00", "11:00", [
    { id: "prior-b", role: "Monitor", servant_id: "candidate", servant_name: "Candidate" },
  ]),
  schedule("prior-3", "2026-12-12", "bsd", "GMS BSD", "Service 2", "07:00", "09:00", [
    { id: "prior-c", role: "FOH", servant_id: "candidate", servant_name: "Candidate" },
  ]),
  schedule("service-3", targetDate, "bsd", "GMS BSD", "Service 3", "11:00", "13:00", [
    { id: "assignment-3", role: "FOH", servant_id: requesterId, servant_name: "Requester" },
  ]),
  schedule("service-4", targetDate, "bsd", "GMS BSD", "Service 4", "13:00", "15:00", [
    { id: "assignment-4", role: "Monitor", servant_id: requesterId, servant_name: "Requester" },
  ]),
];

const servants: Servant[] = [
  {
    id: "candidate",
    full_name: "Candidate",
    active: true,
    auth_user_id: null,
    qualified_roles_by_location: { bsd: ["FOH", "Monitor"] },
    monthly_serving_day_soft_limit: 5,
  },
  {
    id: "partial",
    full_name: "Partial Qualification",
    active: true,
    auth_user_id: null,
    qualified_roles_by_location: { bsd: ["FOH"] },
  },
  {
    id: "other-church",
    full_name: "Other Church Conflict",
    active: true,
    auth_user_id: null,
    qualified_roles_by_location: { bsd: ["FOH", "Monitor"] },
  },
];

const availability: AvailabilityRecord[] = [];
const preferences: ServingPreferenceRecord[] = [];

Deno.test("replacement candidate evaluation covers every assignment in a same-day bundle", () => {
  const result = findCoverCandidates(request, schedules[3], schedules, servants, availability, preferences);
  const candidate = result.find(item => item.servant.id === "candidate");
  assert(candidate,
    "A candidate qualified for both Service 3 and Service 4 should be suggested.");
  assert(candidate.notes.includes("2 scheduled days → 3 if assigned"),
    "Candidate workload should use the same current-month and projected-day counts as the assignment selector.");
  assert(candidate.notes.includes("No availability response"),
    "An unanswered availability record should remain visible in the candidate context.");
});

Deno.test("replacement candidate evaluation suppresses cross-church same-day conflicts for the whole bundle", () => {
  const otherChurch = schedule("other-church-service", targetDate, "alam", "GMS Alam Sutera", "Service 1", "08:00", "10:00", [
    { id: "other-church-assignment", role: "FOH", servant_id: "other-church", servant_name: "Other Church Conflict" },
  ]);
  const result = findCoverCandidates(request, schedules[3], [...schedules, otherChurch], servants, availability, preferences);
  assert(!result.some(candidate => candidate.servant.id === "other-church"),
    "A servant already scheduled at another church on that date must not be suggested.");
});

Deno.test("replacement candidate evaluation respects every role qualification in the bundle", () => {
  const result = findCoverCandidates(request, schedules[3], schedules, servants, availability, preferences);
  assert(!result.some(candidate => candidate.servant.id === "partial"),
    "A servant qualified only for the first service must not be suggested for the complete bundle.");
});

Deno.test("replacement candidate evaluation excludes adjacent-day assignments", () => {
  for (const adjacentDate of ["2026-12-19", "2026-12-21"]) {
    const adjacentService = schedule(
      `adjacent-${adjacentDate}`,
      adjacentDate,
      "bsd",
      "GMS BSD",
      "Adjacent service",
      "07:00",
      "09:00",
      [{ id: `adjacent-assignment-${adjacentDate}`, role: "FOH", servant_id: "candidate", servant_name: "Candidate" }],
    );
    const result = findCoverCandidates(
      request,
      schedules[3],
      [...schedules, adjacentService],
      servants,
      availability,
      preferences,
    );
    assert(!result.some(item => item.servant.id === "candidate"),
      `A servant already assigned on ${adjacentDate} must not be suggested for ${targetDate}.`);
  }
});

Deno.test("replacement candidate evaluation enforces the four-services-per-day limit", () => {
  const existingServices = [
    schedule("candidate-same-day-1", targetDate, "bsd", "GMS BSD", "Existing service 1", "07:00", "08:00", [
      { id: "candidate-same-day-assignment-1", role: "FOH", servant_id: "candidate", servant_name: "Candidate" },
    ]),
    schedule("candidate-same-day-2", targetDate, "bsd", "GMS BSD", "Existing service 2", "08:00", "09:00", [
      { id: "candidate-same-day-assignment-2", role: "FOH", servant_id: "candidate", servant_name: "Candidate" },
    ]),
    schedule("candidate-same-day-3", targetDate, "bsd", "GMS BSD", "Existing service 3", "09:00", "10:00", [
      { id: "candidate-same-day-assignment-3", role: "FOH", servant_id: "candidate", servant_name: "Candidate" },
    ]),
  ];
  const result = findCoverCandidates(
    request,
    schedules[3],
    [...schedules, ...existingServices],
    servants,
    availability,
    preferences,
  );
  assert(!result.some(item => item.servant.id === "candidate"),
    "A candidate with three existing services must not be suggested for a two-service bundle.");
});
Deno.test("unrelated exact-date preferences do not hide an otherwise eligible replacement candidate", () => {
  const unrelatedExactDateRule: ServingPreferenceRecord = {
    id: "unrelated-exact-date",
    servant_id: "candidate",
    rule_type: "allowed_specific_service_date",
    active: true,
    specific_service_date: targetDate,
    location_id: "alam",
    service_names: ["Service 1"],
  };
  const result = findCoverCandidates(
    request, schedules[3], schedules, servants, availability, [unrelatedExactDateRule],
  );
  assert(result.some(item => item.servant.id === "candidate"),
    "An exact-date allow-list for another church/service must not affect GMS BSD Service 3 or Service 4.");
});

Deno.test("exact-date preferences for this church/service block other dates", () => {
  const exactDateRuleForAnotherDate: ServingPreferenceRecord = {
    id: "bsd-service-3-other-date",
    servant_id: "candidate",
    rule_type: "allowed_specific_service_date",
    active: true,
    specific_service_date: "2026-12-27",
    location_id: "bsd",
    service_names: ["Service 3"],
  };
  const result = findCoverCandidates(
    request, schedules[3], schedules, servants, availability, [exactDateRuleForAnotherDate],
  );
  assert(!result.some(item => item.servant.id === "candidate"),
    "A matching church/service exact-date allow-list must reject a different date.");
});
Deno.test("replacement candidate evaluation rejects a bundle with a missing assignment", () => {
  const partialScheduleData = schedules.filter(item => item.id !== "service-4");
  const result = findCoverCandidates(
    request, partialScheduleData[3], partialScheduleData, servants, availability, preferences,
  );
  assert(result.length === 0,
    "The admin must not be offered candidates for a partial bundle when one requested assignment is missing.");
});

Deno.test("replacement candidate evaluation rejects duplicate assignment IDs in a request bundle", () => {
  const duplicateRequest = {
    ...request,
    assignment_ids: ["assignment-3", "assignment-3", "assignment-4"],
  };
  const result = findCoverCandidates(
    duplicateRequest, schedules[3], schedules, servants, availability, preferences,
  );
  assert(result.length === 0,
    "A malformed bundle with duplicate assignment IDs must not be normalized into a different request.");
});


Deno.test("shared serving-preference resolver applies exact-date allow-lists during preference-save conflict checks", () => {
  const service = schedule("sunday-aog", targetDate, "loc-karawaci", "GMS Karawaci", "AOG", "16:00", "18:00", []);
  const exactDateRule: ServingPreferenceRecord = {
    id: "exact-date-aog",
    servant_id: "candidate",
    active: true,
    rule_type: "allowed_specific_service_date",
    location_id: "loc-karawaci",
    service_names: ["AOG"],
    specific_service_date: "2026-12-27",
  };
  assert(!isServingPreferenceEligible("candidate", service, [exactDateRule]),
    "A matching exact-date scope must reject an already assigned service on a different date.");
  assert(isServingPreferenceEligible("candidate", { ...service, service_date: "2026-12-27" }, [exactDateRule]),
    "The configured exact date must remain eligible.");
  assert(isServingPreferenceEligible("candidate", { ...service, service_name: "Service 1" }, [exactDateRule]),
    "An exact-date allow-list must not block another service.");
  assert(isServingPreferenceEligible("candidate", { ...service, location_id: "loc-bsd" }, [exactDateRule]),
    "An exact-date allow-list must not block another church.");
});


Deno.test("serving-preference conflict checks ignore declined assignments but retain pending and confirmed assignments", () => {
  const declinedOnly = [
    { servant_id: "candidate", confirmation_status: "declined" },
  ];
  const pending = [
    { servant_id: "candidate", confirmation_status: "pending" },
  ];
  const confirmed = [
    { servant_id: "candidate", confirmation_status: "confirmed" },
  ];
  const mixed = [
    { servant_id: "candidate", confirmation_status: "declined" },
    { servant_id: "candidate", confirmation_status: "confirmed" },
  ];

  assert(!hasNonDeclinedServingAssignment(declinedOnly, "candidate"),
    "A declined assignment must not block saving a serving-preference rule.");
  assert(hasNonDeclinedServingAssignment(pending, "candidate"),
    "A pending assignment must continue to be checked for preference conflicts.");
  assert(hasNonDeclinedServingAssignment(confirmed, "candidate"),
    "A confirmed assignment must continue to be checked for preference conflicts.");
  assert(hasNonDeclinedServingAssignment(mixed, "candidate"),
    "A non-declined assignment must still be checked even if the servant also has a declined assignment.");
  assert(!hasNonDeclinedServingAssignment(confirmed, "another-servant"),
    "Assignments belonging to another servant must not affect this servant's preference validation.");
});
