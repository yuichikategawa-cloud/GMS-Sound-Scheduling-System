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
