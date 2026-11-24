/**
 * Counts distinct serving dates in the complete calendar month being edited.
 * The selected service date is included even before its assignment is saved.
 * Existing dates later in the month are intentionally included as well.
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
