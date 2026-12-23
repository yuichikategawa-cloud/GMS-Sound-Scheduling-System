import { findCrossLocationAssignmentConflict } from "../../src/features/requests/services/swapValidation.ts";

Deno.test("declined assignments do not block cross-church swap validation", () => {
  const conflict = findCrossLocationAssignmentConflict([
    {
      id: "declined-service",
      service_date: "2026-12-27",
      location_id: "church-a",
      assignments: [{ servant_id: "servant-1", confirmation_status: "declined" }],
    },
  ], "servant-1", "2026-12-27", "church-b");
  if (conflict !== null) {
    throw new Error("A declined assignment must not block an active grouped swap.");
  }
});

Deno.test("pending and confirmed assignments still block cross-church swap validation", () => {
  for (const status of ["pending", "confirmed"]) {
    const conflict = findCrossLocationAssignmentConflict([
      {
        id: status,
        service_date: "2026-12-27",
        location_id: "church-a",
        assignments: [{ servant_id: "servant-1", confirmation_status: status }],
      },
    ], "servant-1", "2026-12-27", "church-b");
    if (conflict?.id !== status) {
      throw new Error(`A ${status} assignment must remain a cross-church conflict.`);
    }
  }
});
