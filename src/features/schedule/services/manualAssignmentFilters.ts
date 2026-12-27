export const MANUAL_SERVICE_ELIGIBILITY_OVERRIDE_WARNING =
  "Saved service eligibility excludes this service. Admin override applies to this assignment only.";

type SearchableManualSchedule = {
  id: string;
  assignments: readonly { role: string; servant_id?: string | null }[];
};
type SearchableManualServant = { id: string; full_name: string };
type ManualAssignmentDraft = Readonly<Record<string, Readonly<Record<string, string>>>>;

/**
 * Filters the complete upcoming list by the servant currently assigned in
 * any role. Staged edits take precedence over persisted values.
 */
export function filterManualAssignmentSchedulesByServantName<T extends SearchableManualSchedule>(
  schedules: readonly T[],
  servants: readonly SearchableManualServant[],
  draft: ManualAssignmentDraft,
  query: string,
): T[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return schedules.slice();

  const namesById = new Map<string, string>();
  for (const servant of servants) namesById.set(servant.id, servant.full_name.toLowerCase());

  return schedules.filter((schedule) => {
    const savedByRole = new Map<string, string>();
    for (const assignment of schedule.assignments) {
      savedByRole.set(assignment.role, assignment.servant_id ?? "");
    }
    const roles = new Set([...savedByRole.keys(), ...Object.keys(draft[schedule.id] ?? {})]);
    for (const role of roles) {
      const servantId = draft[schedule.id]?.[role] ?? savedByRole.get(role) ?? "";
      const servantName = namesById.get(servantId);
      if (servantName?.includes(normalizedQuery)) return true;
    }
    return false;
  });
}

export function requiresManualAssignmentWarningAcknowledgement(warnings: readonly string[]): boolean {
  return warnings.some((warning) => warning !== MANUAL_SERVICE_ELIGIBILITY_OVERRIDE_WARNING);
}
