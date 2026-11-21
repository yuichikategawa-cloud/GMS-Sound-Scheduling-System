import type { Role, ScheduleView, Servant } from "../../../types";

export type ServantAssignmentCounts = {
  id: string;
  name: string;
  total: number;
  uniqueDays: number;
} & Record<Role, number>;

export type LocationAssignmentCount = {
  name: string;
  count: number;
};

export type ServingStatistics = {
  rows: ServantAssignmentCounts[];
  totalAssignments: number;
  filledRequired: number;
  requiredSlots: number;
  requiredRoleGaps: number;
  confirmed: number;
  declined: number;
  confirmationRate: number;
  activeServants: number;
  notScheduled: number;
  locationCounts: LocationAssignmentCount[];
  averageAssignments: number;
  highestWorkload: number;
  lowestWorkload: number;
  fairnessDifference: number;
  showFairnessAlert: boolean;
};

/**
 * Derives statistics for the supplied schedule set.
 *
 * The Statistics page supplies all upcoming published schedules, independently
 * of Schedule-page filters. Metrics remain scoped to that statistics dataset:
 * - servant rows include active servants with at least one assignment in the set;
 * - workload/fairness metrics compare only servants represented in the set;
 * - notScheduled compares that assigned set with the full active directory;
 * - required-role, confirmation, declined, and location metrics use every
 *   assignment row in the supplied schedules.
 */
export function calculateServingStatistics(
  schedules: ScheduleView[],
  servants: Servant[],
): ServingStatistics {
  const counts = new Map<string, Record<Role | "total", number>>();

  for (const schedule of schedules) {
    for (const assignment of schedule.assignments) {
      const count = counts.get(assignment.servant_id) ?? {
        total: 0,
        FOH: 0,
        Monitor: 0,
        Assistant: 0,
      };
      count.total++;
      count[assignment.role]++;
      counts.set(assignment.servant_id, count);
    }
  }

  const rows = servants
    .filter(servant => servant.active && (counts.get(servant.id)?.total ?? 0) > 0)
    .map(servant => {
      const count = counts.get(servant.id)!;
      const uniqueDays = new Set(
        schedules
          .filter(schedule => schedule.assignments.some(assignment => assignment.servant_id === servant.id))
          .map(schedule => schedule.service_date),
      ).size;
      return {
        id: servant.id,
        name: servant.full_name,
        total: count.total,
        uniqueDays,
        FOH: count.FOH,
        Monitor: count.Monitor,
        Assistant: count.Assistant,
      };
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

  const totalAssignments = rows.reduce((total, row) => total + row.total, 0);
  const filledRequired = schedules.reduce(
    (total, schedule) =>
      total + schedule.assignments.filter(assignment => assignment.role !== "Assistant").length,
    0,
  );
  const requiredSlots = schedules.length * 2;

  const allAssignments = schedules.flatMap(schedule => schedule.assignments);
  const confirmed = allAssignments.filter(
    assignment => assignment.confirmation_status === "confirmed",
  ).length;
  const declined = allAssignments.filter(
    assignment => assignment.confirmation_status === "declined",
  ).length;
  const confirmationRate = allAssignments.length
    ? Math.round((confirmed / allAssignments.length) * 100)
    : 0;

  const activeServants = servants.filter(servant => servant.active).length;
  const notScheduled = Math.max(
    0,
    activeServants - rows.filter(row => row.total > 0).length,
  );

  const locations = new Map<string, number>();
  for (const schedule of schedules) {
    locations.set(
      schedule.location_name,
      (locations.get(schedule.location_name) ?? 0) + schedule.assignments.length,
    );
  }
  const locationCounts = [...locations.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([name, count]) => ({ name, count }));

  const highestWorkload = rows[0]?.total ?? 0;
  const lowestWorkload = rows.length
    ? Math.min(...rows.map(row => row.total))
    : 0;
  const fairnessDifference = highestWorkload - lowestWorkload;

  return {
    rows,
    totalAssignments,
    filledRequired,
    requiredSlots,
    requiredRoleGaps: Math.max(0, requiredSlots - filledRequired),
    confirmed,
    declined,
    confirmationRate,
    activeServants,
    notScheduled,
    locationCounts,
    averageAssignments: rows.length ? totalAssignments / rows.length : 0,
    highestWorkload,
    lowestWorkload,
    fairnessDifference,
    showFairnessAlert: rows.length > 1 && fairnessDifference >= 3,
  };
}
