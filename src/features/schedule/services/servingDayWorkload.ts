import { isScheduleUpcoming } from "../../../shared/formatters.ts";

/**
 * Counts distinct assigned dates already present in the target calendar month.
 * This intentionally does not include a proposed assignment date.
 */
export function countAssignedUniqueServingDaysForMonth(
  assignedDates: readonly string[],
  targetDate: string,
): number {
  const month = targetDate.slice(0, 7);
  return new Set(assignedDates.filter((date) =>
    date.length === 10 && date.startsWith(month)
  )).size;
}

/**
 * Counts the projected distinct serving dates after adding an assignment on
 * targetDate. Existing assignments later in the same month are included.
 */
export function countUniqueServingDaysForMonth(
  assignedDates: readonly string[],
  targetDate: string,
): number {
  const month = targetDate.slice(0, 7);
  const dates = assignedDates.filter((date) =>
    date.length === 10 && date.startsWith(month)
  );
  dates.push(targetDate);
  return new Set(dates).size;
}

/**
 * Counts distinct published serving dates that have not started yet within
 * the target calendar month. Multiple services on one date count once.
 */
export function countUpcomingUniqueServingDaysForMonth(
  schedules: readonly {
    service_date: string;
    start_time: string;
    status: "draft" | "published" | undefined;
  }[],
  targetDate: string,
  now = new Date(),
): number {
  const month = targetDate.slice(0, 7);
  return new Set(schedules
    .filter(schedule =>
      schedule.status === "published" &&
      schedule.service_date.startsWith(month) &&
      isScheduleUpcoming(schedule.service_date, schedule.start_time, now)
    )
    .map(schedule => schedule.service_date)
  ).size;
}
