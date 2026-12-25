import type { AvailabilityRecord } from "../../../shared/contracts/scheduling.ts";
import type { AvailabilitySubmissionRow } from "./availabilityPersistence.ts";

export interface AvailabilityOverviewGroup {
  key: string;
  submissionGroupId: string | null;
  records: AvailabilityRecord[];
  startDate: string;
  endDate: string;
}

/**
 * Groups date-level availability rows that were created by one bulk action.
 * The date-level rows remain intact for schedule validation; the overview can
 * show one compact parent row and expose the individual dates on expansion.
 */
export function groupAvailabilityOverviewRows(
  records: readonly AvailabilityRecord[],
  dateFilter = "",
): AvailabilityOverviewGroup[] {
  const groups = new Map<string, AvailabilityRecord[]>();

  for (const record of records) {
    const key = record.submission_group_id
      ? `submission:${record.submission_group_id}`
      : `record:${record.id ?? `${record.servant_id}:${record.service_date}`}`;
    const current = groups.get(key) ?? [];
    current.push(record);
    groups.set(key, current);
  }

  return [...groups.entries()]
    .map(([key, groupRecords]) => {
      const sorted = [...groupRecords].sort((left, right) =>
        left.service_date.localeCompare(right.service_date)
      );
      return {
        key,
        submissionGroupId: sorted[0]?.submission_group_id ?? null,
        records: sorted,
        startDate: sorted[0]?.service_date ?? "",
        endDate: sorted[sorted.length - 1]?.service_date ?? "",
      };
    })
    .filter(group => !dateFilter || group.records.some(record => record.service_date === dateFilter))
    .sort((left, right) =>
      left.startDate.localeCompare(right.startDate) ||
      left.records[0].servant_id.localeCompare(right.records[0].servant_id)
    );
}
