import type { Role, Servant } from "../../../types";
import type { MonthlyGeneratedAssignment, MonthlyUnfilledPosition } from "../services/monthlyAssignmentOptimizer";
import type { MonthlyScheduleSlot } from "../services/monthlyScheduleGeneration";
import { isServantAllowedForRoleService } from "../services/monthlyAssignmentOptimizer";

export function reasonLabel(reason: MonthlyUnfilledPosition["reason"]): string {
  const labels: Record<MonthlyUnfilledPosition["reason"], string> = {
    published_service: "Published service · review manually",
    pending_request: "Pending swap/replacement · resolve first",
    preexisting_conflict: "Existing assignment has a hard conflict",
    declined_assignment: "Assigned servant declined · review or replace manually",
    no_active_servants: "No active servants in the directory",
    no_auto_assignable_servants: "No servants eligible for automatic assignment",
    unavailable: "All candidates marked unavailable",
    serving_preference: "Saved serving restrictions exclude candidates",
    cross_church_conflict: "Candidates already assigned at another church",
    consecutive_day_conflict: "Candidates served on the previous or next calendar day",
    daily_service_limit: "Candidates already have four services on this day",
    service_sequence_gap: "Would create a gap in the servant’s numbered service sequence",
    overlapping_service: "Candidates have overlapping services",
    serving_restriction: "Availability and serving restrictions exclude candidates",
    no_eligible_candidate: "No eligible candidate remains",
    role_not_qualified: "No servant is qualified for this role",
    service_not_allowed: "Saved service restrictions exclude candidates for this role",
  };
  return labels[reason];
}

export function GeneratedOrExistingRole({
  slot,
  role,
  generated,
  unfilled,
  includeAssistant,
  candidateOptions,
  servants,
  onManualChange,
}: {
  slot: MonthlyScheduleSlot;
  role: Role;
  generated: MonthlyGeneratedAssignment | undefined;
  unfilled: MonthlyUnfilledPosition | undefined;
  includeAssistant: boolean;
  candidateOptions: Servant[];
  servants: Servant[];
  onManualChange: (servantId: string) => void;
}) {
  const selected = slot.assignments.find((assignment) => assignment.role === role);
  const selectedServant = selected ? servants.find((servant) => servant.id === selected.servant_id) : undefined;
  const lockedOutsideSavedRule = Boolean(
    selected &&
    !selected.preview_manual &&
    !selected.preview_team &&
    selectedServant &&
    !isServantAllowedForRoleService(selectedServant, role, slot.location_id, slot.service_name)
  );
  if (selected && !selected.preview_manual && !selected.preview_team) {
    return (
      <div className="monthly-role-value is-locked">
        <b>{selected.servant_name}</b>
        <small><span className="monthly-lock-dot"/> Preserved · {selected.confirmation_status === "declined" ? "declined" : "locked"}</small>
        {lockedOutsideSavedRule && <small className="is-manual">Existing assignment is outside the current saved service rule · preserved for admin review</small>}
      </div>
    );
  }
  if (role === "Assistant" && !includeAssistant && !selected && !generated) {
    return <div className="monthly-role-value is-optional"><b>Not included</b><small>Optional role</small></div>;
  }

  const selectedId = selected?.servant_id ?? generated?.servant_id ?? "";
  const selectedName = selected?.servant_name ?? generated?.servant_name ?? "";
  const options = [...candidateOptions];
  const hasServiceEligibilityOverrideOptions = options.some((servant) =>
    !isServantAllowedForRoleService(servant, role, slot.location_id, slot.service_name)
  );
  if (selectedId && !options.some((servant) => servant.id === selectedId)) {
    const current = servants.find((servant) => servant.id === selectedId);
    if (current) options.unshift(current);
  }

  return (
    <div className="monthly-role-value">
      <b>{selectedName || "Unfilled"}</b>
      <small className={selected?.preview_manual ? "is-manual" : generated || selected?.preview_team ? "is-generated" : "is-unfilled"}>
        {selected?.preview_manual
          ? selected.preview_service_eligibility_override
            ? "Manual selection · SERVICE ELIGIBILITY OVERRIDE · this assignment only"
            : "Manual selection · preview only"
          : selected?.preview_team
          ? "Shared serving team · preview only"
          : generated
          ? "Auto-generated · preview only"
          : unfilled
          ? reasonLabel(unfilled.reason)
          : "No candidate selected"}
      </small>
      <select
        className="monthly-role-select"
        aria-label={slot.service_name + " " + role + " candidate"}
        value={selectedId}
        onChange={(event) => onManualChange(event.target.value)}
      >
        <option value="">Auto assign / clear manual selection</option>
        {options.map((servant) => {
          const requiresOverride = !isServantAllowedForRoleService(
            servant,
            role,
            slot.location_id,
            slot.service_name,
          );
          return (
            <option key={servant.id} value={servant.id}>
              {servant.full_name}{requiresOverride ? " · SERVICE ELIGIBILITY OVERRIDE" : ""}
            </option>
          );
        })}
      </select>
      {hasServiceEligibilityOverrideOptions && (
        <small className="is-manual">
          Options marked “SERVICE ELIGIBILITY OVERRIDE” bypass the saved rule for this assignment only. The servant’s saved eligibility remains unchanged.
        </small>
      )}
    </div>
  );
}
