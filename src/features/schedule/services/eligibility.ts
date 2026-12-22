import type { ServingPreferenceRecord } from "../../../shared/contracts/scheduling.ts";
import { isServingPreferenceEligible } from "../../../shared/scheduling/servingPreferenceEligibility.ts";

export type ScheduleRoleSelection = { role: string; id: string };
export type ServingPreferenceRule = ServingPreferenceRecord;
export type ScheduleEligibilityInput = {
  selected: ScheduleRoleSelection[]; serviceDate: string; locationId: string; serviceName: string;
  startTime: string; endTime: string; preferences: ServingPreferenceRule[];
};
export type ScheduleEligibilityResult = { duplicateServantId: string | null; blockedServantIds: string[] };

export function validateScheduleEligibility(input: ScheduleEligibilityInput): ScheduleEligibilityResult {
  const duplicate = input.selected.find((entry, index) =>
    input.selected.some((other, otherIndex) => otherIndex !== index && other.id === entry.id)
  );
  const schedule = {
    service_date: input.serviceDate,
    location_id: input.locationId,
    service_name: input.serviceName,
    start_time: input.startTime,
    end_time: input.endTime,
  };
  const blockedServantIds = input.selected
    .filter(entry => !isServingPreferenceEligible(entry.id, schedule, input.preferences))
    .map(entry => entry.id);
  return { duplicateServantId: duplicate?.id ?? null, blockedServantIds: [...new Set(blockedServantIds)] };
}
