import { isScheduleUpcoming } from "../formatters.ts";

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
    status?: "draft" | "published";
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

/**
 * Returns published schedules with a live, non-declined assignment for the
 * currently signed-in servant. Declined rows must not appear as upcoming work
 * or expose request actions that the persistence layer will reject.
 */
export function getMyPublishedSchedules<
  T extends {
    status?: "draft" | "published";
    assignments: readonly {
      servant_id: string | null;
      confirmation_status?: string | null;
    }[];
  },
>(
  schedules: readonly T[],
  servantId?: string,
): T[] {
  if (!servantId) return [];
  return schedules.filter(schedule =>
    schedule.status === "published" &&
    schedule.assignments.some(assignment =>
      assignment.servant_id === servantId &&
      assignment.confirmation_status !== "declined"
    )
  );
}

/**
 * Builds every month from the current Jakarta month through the last month
 * with a published schedule on or after the current Jakarta date. Intermediate
 * months are intentionally retained, even when their serving-day count is 0.
 */
export function getMonthlyServingDayCarouselMonths(
  schedules: readonly {
    service_date: string;
    status?: "draft" | "published";
  }[],
  currentJakartaDate: string,
): string[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(currentJakartaDate)) return [];

  const firstMonth = currentJakartaDate.slice(0, 7);
  const lastMonth = schedules.reduce((latestMonth, schedule) => {
    if (
      schedule.status !== "published" ||
      !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(schedule.service_date) ||
      schedule.service_date < currentJakartaDate
    ) {
      return latestMonth;
    }
    const scheduleMonth = schedule.service_date.slice(0, 7);
    return scheduleMonth > latestMonth ? scheduleMonth : latestMonth;
  }, firstMonth);

  const [firstYear, firstMonthNumber] = firstMonth.split("-").map(Number);
  const [lastYear, lastMonthNumber] = lastMonth.split("-").map(Number);
  const months: string[] = [];
  let year = firstYear;
  let month = firstMonthNumber;

  while (year < lastYear || (year === lastYear && month <= lastMonthNumber)) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return months;
}
