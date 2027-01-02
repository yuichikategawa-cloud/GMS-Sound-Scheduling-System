import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, Clock3, Info, WandSparkles } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { buildAvailabilityStatusIndex } from "../../../shared/scheduling/availabilityStatus.ts";
import type { Location, Role, ScheduleView, Servant, ServiceTemplate } from "../../../types";
import type { AvailabilityRecord, ServingPreferenceRecord, ServingRequestRecord } from "../../../shared/contracts/scheduling.ts";
import { buildMonthlyScheduleSlots } from "../services/monthlyScheduleGeneration";
import {
  getMonthlyManualAssignmentCandidates,
  isServantAllowedForRoleService,
  optimizeMonthlyAssignments,
  type MonthlyAssignmentOptimizerResult,
  type MonthlyGeneratedAssignment,
  type MonthlyUnfilledPosition,
} from "../services/monthlyAssignmentOptimizer";
import type { MonthlyScheduleSlot, MonthlySpecialServiceInput } from "../services/monthlyScheduleGeneration";
import { mapHistoricalRosterProfiles } from "../services/historicalRosterProfiles";
import type { MonthlyPlanApplyInput, MonthlyPlanAssignment, MonthlyPlanExpectedSlot } from "../services/schedulePersistence";
import { fmtDate } from "../../../shared/formatters";
import { buildAiSchedulingSnapshot, requestAiSchedulingExplanation, type AiSchedulingSnapshot } from "../services/aiSchedulingAssistant";
import { useMonthlyAiUsage } from "../hooks/useMonthlyAiUsage";
import {
  applyMonthlyServingTeamAssignments,
  buildMonthlyServingTeamGroups,
  buildMonthlyServingTeamWeeks,
  type MonthlyServingTeamGroup,
  type MonthlyServingTeamPattern,
} from "../services/monthlyServingTeams";
import { MonthlyAiUsageAllowanceNote } from "./MonthlyAiUsageAllowanceNote";
import { GeneratedOrExistingRole, reasonLabel } from "./MonthlySchedulerPresentation";
import MonthlySpecialServiceComposer from "./MonthlySpecialServiceComposer";
import "./MonthlySmartScheduler.css";

type SuccessfulOptimizerResult = Extract<MonthlyAssignmentOptimizerResult, { ok: true }>;
type ManualOverrides = Record<string, Partial<Record<Role, string>>>;

type PreviewData = {
  baseSlots: MonthlyScheduleSlot[];
  slots: MonthlyScheduleSlot[];
  result: SuccessfulOptimizerResult;
  manualOverrides: ManualOverrides;
  teamGroups: MonthlyServingTeamGroup[];
  teamWarnings: string[];
};

type MonthlySmartSchedulerProps = {
  locations: Location[];
  templates: ServiceTemplate[];
  schedules: ScheduleView[];
  servants: Servant[];
  availability: AvailabilityRecord[];
  preferences: ServingPreferenceRecord[];
  requests: ServingRequestRecord[];
  inputErrors: string[];
  onDirtyChange?: (dirty: boolean) => void;
  onApplyPlan: (input: MonthlyPlanApplyInput) => Promise<boolean>;
  aiWorkerUrl?: string;
  aiAccessToken?: string;
};

const ROLES: Role[] = ["FOH", "Monitor", "Assistant"];

function applicableSlotsForApply(preview: PreviewData): MonthlyScheduleSlot[] {
  const frozen = new Set(preview.result.frozenScheduleKeys);
  return preview.baseSlots.filter((slot) => !frozen.has(slot.key));
}

function applyManualOverrides(
  baseSlots: readonly MonthlyScheduleSlot[],
  overrides: ManualOverrides,
  servants: readonly Servant[],
): MonthlyScheduleSlot[] {
  const servantsById = new Map(servants.map((servant) => [servant.id, servant]));
  const servantNames = new Map(servants.map((servant) => [servant.id, servant.full_name]));
  return baseSlots.map((slot) => {
    const selected = overrides[slot.key] ?? {};
    const additions = ROLES.flatMap((role) => {
      const servantId = selected[role];
      if (!servantId || slot.assignments.some((assignment) => assignment.role === role)) {
        return [];
      }
      const servantName = servantNames.get(servantId);
      if (!servantName) return [];
      return [{
        role,
        servant_id: servantId,
        servant_name: servantName,
        confirmation_status: "pending",
        preview_manual: true,
        ...(servantsById.get(servantId) && !isServantAllowedForRoleService(
          servantsById.get(servantId)!,
          role,
          slot.location_id,
          slot.service_name,
        ) ? { preview_service_eligibility_override: true } : {}),
      }];
    });
    return additions.length ? { ...slot, assignments: [...slot.assignments, ...additions] } : slot;
  });
}

function buildOverallAiSummary(snapshot: AiSchedulingSnapshot): string {
  const lines = [
    `Overall monthly conditions · ${snapshot.month}`,
    `${snapshot.summary.serviceCount} services · ${snapshot.summary.proposedAssignments} proposed assignments · ${snapshot.summary.filledRequiredPositions}/${snapshot.summary.requiredPositions} required positions filled · ${snapshot.summary.unfilledRequiredPositions} required positions unfilled · ${snapshot.summary.frozenServices} frozen services.`,
    "",
    "Vacancies by church",
  ];
  for (const church of snapshot.churches) {
    const total = church.vacancySummary.reduce((sum, item) => sum + item.count, 0);
    lines.push(`${church.label}: ${total} recorded vacancies`);
    for (const item of church.vacancySummary) {
      lines.push(`• ${item.role}: ${item.count} · ${item.reason.replace(/_/g, " ")}`);
    }
  }
  lines.push("", "Highest workload servants (whole month)");
  for (const servant of snapshot.workload) {
    lines.push(`• ${servant.servant}: ${servant.totalAssignments} assignments across ${servant.servingDays} days · ${servant.utilizationPercent}% utilization`);
  }
  return lines.join("\n");
}

function nextMonthKey(): string {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() + 1);
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}


export default function MonthlySmartScheduler({
  locations,
  templates,
  schedules,
  servants,
  availability,
  preferences,
  requests,
  inputErrors,
  onApplyPlan,
  onDirtyChange,
  aiWorkerUrl,
  aiAccessToken,
}: MonthlySmartSchedulerProps) {
  const [month, setMonth] = useState(nextMonthKey);
  const [selectedLocationIds, setSelectedLocationIds] = useState<string[]>([]);
  const [includeAssistant, setIncludeAssistant] = useState(false);
  const [specialServices, setSpecialServices] = useState<MonthlySpecialServiceInput[]>([]);
  const [teamPatternOverrides, setTeamPatternOverrides] = useState<Record<string, MonthlyServingTeamPattern>>({});
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const updateSpecialServices = useCallback<Dispatch<SetStateAction<MonthlySpecialServiceInput[]>>>((next) => {
    setSpecialServices(next);
    setPreview(null);
  }, []);
  const [reviewLocationId, setReviewLocationId] = useState("");
  const [error, setError] = useState("");
  const [acknowledgedPreferNot, setAcknowledgedPreferNot] = useState(false);
  const [applying, setApplying] = useState(false);
  useEffect(() => { onDirtyChange?.(Boolean(preview || specialServices.length || Object.keys(teamPatternOverrides).length || applying)); }, [preview, specialServices, teamPatternOverrides, applying, onDirtyChange]);
  const [aiExplanation, setAiExplanation] = useState("");
  const [aiError, setAiError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiProgress, setAiProgress] = useState("");
  const [aiCached, setAiCached] = useState(false);
  const { aiUsage, aiUsageError, aiUsageBusy, aiUsageCooldown, loadAiUsage } = useMonthlyAiUsage(aiWorkerUrl, aiAccessToken);
  const initializedLocations = useRef(false);

  useEffect(() => {
    if (!locations.length) return;
    if (!initializedLocations.current) {
      setSelectedLocationIds(locations.map((location) => location.id));
      initializedLocations.current = true;
      return;
    }
    setSelectedLocationIds((current) =>
      current.filter((id) => locations.some((location) => location.id === id))
    );
  }, [locations]);

  const teamPatternWeeks = useMemo(() => buildMonthlyServingTeamWeeks({
    month,
    locations,
    templates,
    selectedLocationIds,
  }), [month, locations, templates, selectedLocationIds]);

  const patternsByWeek = useMemo(() => Object.fromEntries(teamPatternWeeks.map((week) => [
    week.key,
    teamPatternOverrides[week.key] ?? week.defaultPattern,
  ])) as Record<string, MonthlyServingTeamPattern>, [teamPatternWeeks, teamPatternOverrides]);

  const historicalRoster = useMemo(
    () => mapHistoricalRosterProfiles(servants),
    [servants],
  );

  const pendingRequestScheduleIds = useMemo(() => {
    const ids = new Set<string>();
    for (const request of requests) {
      if (request.status !== "pending") continue;
      if (request.schedule_id) ids.add(request.schedule_id);
      if (request.target_schedule_id) ids.add(request.target_schedule_id);
    }
    return [...ids];
  }, [requests]);

  const unmatchedManualOnly = historicalRoster.unmatchedManualOnlyNames;
  const unmatchedHistorical = historicalRoster.unmatchedHistoricalNames;
  const archivedHistoricalNames = [...new Set([
    ...unmatchedManualOnly,
    ...unmatchedHistorical,
  ])].sort((first, second) => first.localeCompare(second));
  const ambiguousManualOnlyServants = historicalRoster.ambiguousManualOnlyServantIds.map((id) => {
    const servant = servants.find((item) => item.id === id);
    return servant ? `${servant.full_name} (${id})` : id;
  });
  const canReview = !inputErrors.length && selectedLocationIds.length > 0 && Boolean(month);

  const runOptimizer = (baseSlots: MonthlyScheduleSlot[], manualOverrides: ManualOverrides) => {
    const slots = applyManualOverrides(baseSlots, manualOverrides, servants);
    const optimizerInput = {
      servants,
      availability,
      preferences,
      schedules,
      historicalProfiles: historicalRoster.profiles,
      autoAssignmentExcludedServantIds: historicalRoster.autoAssignmentExcludedServantIds,
      includeAssistant,
      dataErrors: inputErrors,
    };
    const baseline = optimizeMonthlyAssignments({ ...optimizerInput, slots });
    if (!baseline.ok) return { slots, result: baseline, teamGroups: [], teamWarnings: [] };

    const teamGroups = buildMonthlyServingTeamGroups({ slots, locations, patternsByWeek });
    const teamPlan = applyMonthlyServingTeamAssignments({
      optimizerInput,
      slots,
      baseline,
      groups: teamGroups,
    });
    const result = teamPlan.assignedGroupCount
      ? optimizeMonthlyAssignments({ ...optimizerInput, slots: teamPlan.slots })
      : baseline;
    return {
      slots: teamPlan.slots,
      result,
      teamGroups,
      teamWarnings: teamPlan.warnings,
    };
  };

  const generatePreview = () => {
    setError("");
    setPreview(null);
    setAiExplanation("");
    setAiError("");
    setAiCached(false);
    setAcknowledgedPreferNot(false);

    const built = buildMonthlyScheduleSlots({
      month,
      locationIds: selectedLocationIds,
      templates,
      existingSchedules: schedules,
      specialServices,
      pendingRequestScheduleIds,
      dataErrors: inputErrors,
    });
    if (!built.ok) {
      const reasonMessages: Record<typeof built.reason, string> = {
        invalid_month: "Choose a valid month.",
        select_location: "Select at least one church location.",
        data_unavailable: "Required scheduling data could not be loaded. Refresh the GMS workspace and retry.",
        no_weekend_templates: "No active weekend templates or one-off services exist for this month and selection.",
        invalid_special_service: "A one-off service has an invalid date, location, name or time range, or duplicates another service.",
        duplicate_existing_slot: "Duplicate existing services share the same date, church and service name. Resolve these duplicates before generating.",
      };
      setError(reasonMessages[built.reason] + (built.errors?.length ? " " + built.errors.join(" · ") : ""));
      return;
    }

    const manualOverrides: ManualOverrides = {};
    const optimized = runOptimizer(built.slots, manualOverrides);
    if (!optimized.result.ok) {
      setError(
        optimized.result.reason === "data_unavailable"
          ? "Required scheduling data could not be loaded. Generation stopped safely."
          : optimized.result.reason === "no_service_slots"
          ? "No service slots were available to optimize."
          : "The final allocation validation failed. No plan was created.",
      );
      return;
    }

    setAiExplanation("");
    setAiError("");
    setAiCached(false);
    setPreview({
      baseSlots: built.slots,
      slots: optimized.slots,
      result: optimized.result,
      manualOverrides,
      teamGroups: optimized.teamGroups,
      teamWarnings: optimized.teamWarnings,
    });
  };

  const applyReviewedPlan = async () => {
    if (!preview || applying || inputErrors.length) return;
    setError("");

    const frozenKeys = new Set(preview.result.frozenScheduleKeys);
    const candidateSlots = preview.baseSlots.filter((slot) => !frozenKeys.has(slot.key));
    if (!candidateSlots.length) {
      setError("Every selected service is frozen or skipped. Resolve those services manually before applying a monthly plan.");
      return;
    }

    const candidateKeys = new Set(candidateSlots.map((slot) => slot.key));
    const hasCandidateAssignments = preview.result.assignments.some((assignment) =>
      candidateKeys.has(assignment.schedule_key)
    );
    const containsNewSpecialService = candidateSlots.some((slot) => slot.status === "new_special");
    if (!hasCandidateAssignments && !containsNewSpecialService) {
      setError("No new assignments were generated. Nothing needs to be applied to the database.");
      return;
    }

    // When a user adds a one-off service but there are no assignments to apply,
    // save only the explicit special-service drafts rather than creating every
    // recurring monthly template slot as an empty draft.
    const applicableSlots = hasCandidateAssignments
      ? candidateSlots
      : candidateSlots.filter((slot) => slot.status === "new_special");
    const applicableKeys = new Set(applicableSlots.map((slot) => slot.key));
    const assignments: MonthlyPlanAssignment[] = preview.result.assignments
      .filter((assignment) => applicableKeys.has(assignment.schedule_key))
      .map((assignment) => ({
        service_date: assignment.service_date,
        location_id: assignment.location_id,
        service_name: assignment.service_name,
        role: assignment.role,
        servant_id: assignment.servant_id,
        ...(assignment.preview_service_eligibility_override
          ? { service_eligibility_override: true }
          : {}),
      }));

    const expectedState: MonthlyPlanExpectedSlot[] = [];
    for (const slot of applicableSlots) {
      const persistedAssignments = slot.assignments.filter((assignment) => !assignment.preview_manual);
      if (persistedAssignments.some((assignment) => !assignment.id)) {
        setError("An existing assignment is missing its database ID. Refresh the workspace and generate a new preview before applying.");
        return;
      }
      expectedState.push({
        template_id: slot.template_id,
        schedule_id: slot.schedule_id,
        service_date: slot.service_date,
        location_id: slot.location_id,
        service_name: slot.service_name,
        start_time: slot.start_time,
        end_time: slot.end_time,
        expected_status: slot.schedule_id ? "draft" : slot.status === "new_special" ? "new_special" : "new",
        assignments: persistedAssignments.map((assignment) => ({
          id: assignment.id!,
          role: assignment.role,
          servant_id: assignment.servant_id,
          confirmation_status: assignment.confirmation_status === "confirmed" ||
              assignment.confirmation_status === "declined"
            ? assignment.confirmation_status
            : "pending",
        })),
      });
    }

    const payload: MonthlyPlanApplyInput = {
      monthStart: month + "-01",
      expectedState,
      assignments,
      acknowledgedPreferNot,
    };

    setApplying(true);
    try {
      const applied = await onApplyPlan(payload);
      if (!applied) {
        setError("The database did not apply this plan. Review the administrator message, refresh the schedule, and generate a new preview if any data changed.");
        return;
      }
      setPreview(null);
      setAcknowledgedPreferNot(false);
      setSpecialServices([]);
    } finally {
      setApplying(false);
    }
  };

  const handleManualChange = (scheduleKey: string, role: Role, servantId: string) => {
    if (!preview) return;
    const baseSlot = preview.baseSlots.find((slot) => slot.key === scheduleKey);
    const currentSlot = preview.slots.find((slot) => slot.key === scheduleKey);
    if (!baseSlot || !currentSlot || baseSlot.blocked_reason) return;
    if (baseSlot.assignments.some((assignment) => assignment.role === role)) return;

    if (servantId) {
      const eligible = getMonthlyManualAssignmentCandidates({
        slots: preview.slots,
        servants,
        availability,
        preferences,
        schedules,
        historicalProfiles: historicalRoster.profiles,
        autoAssignmentExcludedServantIds: historicalRoster.autoAssignmentExcludedServantIds,
        includeAssistant,
        dataErrors: inputErrors,
      }, currentSlot, role);
      if (!eligible.some((servant) => servant.id === servantId)) {
        setError("That servant is no longer eligible for this service. The preview has not been changed.");
        return;
      }
    }

    const nextOverrides: ManualOverrides = Object.fromEntries(
      Object.entries(preview.manualOverrides).map(([key, roles]) => [key, { ...roles }])
    );
    const nextRoles = { ...(nextOverrides[scheduleKey] ?? {}) };
    if (servantId) nextRoles[role] = servantId;
    else delete nextRoles[role];
    if (Object.keys(nextRoles).length) nextOverrides[scheduleKey] = nextRoles;
    else delete nextOverrides[scheduleKey];

    const recalculated = runOptimizer(preview.baseSlots, nextOverrides);
    if (!recalculated.result.ok) {
      setError("The adjusted preview could not be validated. Your previous preview remains unchanged.");
      return;
    }

    setError("");
    setAiExplanation("");
    setAiError("");
    setAiCached(false);
    setAcknowledgedPreferNot(false);
    setPreview({
      baseSlots: preview.baseSlots,
      slots: recalculated.slots,
      result: recalculated.result,
      manualOverrides: nextOverrides,
      teamGroups: recalculated.teamGroups,
      teamWarnings: recalculated.teamWarnings,
    });
  };

  const candidateOptionsByRole = useMemo(() => {
    const map = new Map<string, Servant[]>();
    if (!preview) return map;
    const availabilityIndex = buildAvailabilityStatusIndex(availability);
    const preexistingConflictKeys = new Set(
      preview.result.unfilledPositions
        .filter((position) => position.reason === "preexisting_conflict")
        .map((position) => position.schedule_key)
    );
    for (const slot of preview.slots) {
      if (slot.blocked_reason || preexistingConflictKeys.has(slot.key)) continue;
      for (const role of ROLES) {
        if (role === "Assistant" && !includeAssistant) continue;
        if (slot.assignments.some((assignment) => assignment.role === role && !assignment.preview_manual && !assignment.preview_team)) {
          continue;
        }
        map.set(slot.key + "|" + role, getMonthlyManualAssignmentCandidates({
          slots: preview.slots,
          servants,
          availability,
          preferences,
          schedules,
          historicalProfiles: historicalRoster.profiles,
          autoAssignmentExcludedServantIds: historicalRoster.autoAssignmentExcludedServantIds,
          includeAssistant,
          dataErrors: inputErrors,
        }, slot, role, availabilityIndex));
      }
    }
    return map;
  }, [preview, servants, availability, preferences, schedules, historicalRoster, includeAssistant, inputErrors]);

  const generatedBySlot = useMemo(() => {
    const map = new Map<string, Map<Role, MonthlyGeneratedAssignment>>();
    for (const assignment of preview?.result.assignments ?? []) {
      const roles = map.get(assignment.schedule_key) ?? new Map<Role, MonthlyGeneratedAssignment>();
      roles.set(assignment.role, assignment);
      map.set(assignment.schedule_key, roles);
    }
    return map;
  }, [preview]);

  const unfilledBySlot = useMemo(() => {
    const map = new Map<string, Map<Role, MonthlyUnfilledPosition>>();
    for (const position of preview?.result.unfilledPositions ?? []) {
      const roles = map.get(position.schedule_key) ?? new Map<Role, MonthlyUnfilledPosition>();
      roles.set(position.role, position);
      map.set(position.schedule_key, roles);
    }
    return map;
  }, [preview]);

  const locationNames = useMemo(
    () => new Map(locations.map((location) => [location.id, location.name])),
    [locations],
  );

  const servingTeamBySlot = useMemo(() => {
    const map = new Map<string, string>();
    for (const group of preview?.teamGroups ?? []) {
      for (const key of group.slotKeys) map.set(key, group.label);
    }
    return map;
  }, [preview]);

  const previewChurchGroups = useMemo(() => {
    if (!preview) return [];
    return locations
      .filter((location) => selectedLocationIds.includes(location.id))
      .map((location) => ({
        location,
        slots: preview.slots
          .filter((slot) => slot.location_id === location.id)
          .slice()
          .sort((first, second) =>
            first.service_date.localeCompare(second.service_date) ||
            first.start_time.localeCompare(second.start_time) ||
            first.service_name.localeCompare(second.service_name)
          ),
      }))
      .filter((group) => group.slots.length > 0);
  }, [preview, locations, selectedLocationIds]);

  useEffect(() => {
    if (!previewChurchGroups.some(group => group.location.id === reviewLocationId)) {
      setReviewLocationId(previewChurchGroups[0]?.location.id ?? "");
    }
  }, [previewChurchGroups, reviewLocationId]);
  const activePreviewChurchGroup = previewChurchGroups.find(group => group.location.id === reviewLocationId) ?? previewChurchGroups[0];

  const explainPreviewWithAi = async () => {
    if (!preview || aiBusy) return;
    if (!aiWorkerUrl || !aiAccessToken) {
      setAiError("The free AI Worker has not been configured yet. Scheduling works normally without it.");
      return;
    }
    setAiBusy(true);
    setAiError("");
    setAiExplanation("");
    setAiCached(false);
    setAiProgress("");
    const explanations: string[] = [];
    let overallSummary = "";
    let allCached = true;
    let batchCount = 0;
    try {
      batchCount = Math.max(1, ...locations
        .filter((location) => selectedLocationIds.includes(location.id))
        .map((location) => Math.ceil(preview.slots.filter((slot) => slot.location_id === location.id).length / 3)));
      // Each request analyzes up to three services per church. The Worker
      // enforces the authoritative monthly request/model budgets across admins.
      // Keep a local ceiling aligned with the per-admin monthly inference cap.
      const maximumBatchesPerAnalysis = 60;
      if (batchCount > maximumBatchesPerAnalysis) {
        throw new Error(`This preview needs ${batchCount} analysis batches; the safe per-admin maximum is ${maximumBatchesPerAnalysis}. Narrow the selected churches or split the review across months. No AI requests were sent and no schedule changes were made.`);
      }
      for (let batchIndex = 0; batchIndex < batchCount; batchIndex += 1) {
        setAiProgress(`Analyzing batch ${batchIndex + 1} of ${batchCount}…`);
        const snapshot = buildAiSchedulingSnapshot({
          month,
          locations,
          slots: preview.slots,
          generatedAssignments: preview.result.assignments,
          unfilledPositions: preview.result.unfilledPositions,
          workloads: preview.result.workloads,
          servants,
          availability,
          serviceBatchIndex: batchIndex,
        });
        if (batchIndex === 0) overallSummary = buildOverallAiSummary(snapshot);
        const result = await requestAiSchedulingExplanation(aiWorkerUrl, aiAccessToken, snapshot);
        explanations.push(`Service findings · batch ${batchIndex + 1}/${batchCount}\n${result.explanation}`);
        allCached = allCached && result.cached;
      }
      setAiExplanation([overallSummary, ...explanations].filter(Boolean).join("\n\n"));
      setAiCached(allCached);
      setAiProgress(`Completed ${batchCount} of ${batchCount} batches.`);
    } catch (error) {
      if (explanations.length) {
        setAiExplanation([overallSummary, ...explanations].filter(Boolean).join("\n\n"));
        setAiCached(allCached);
        setAiError(`Partial analysis: ${explanations.length} of ${batchCount} batches completed. ${error instanceof Error ? error.message : "The remaining batches could not be analyzed."}`);
      } else {
        setAiError(error instanceof Error ? error.message : "The free AI assistant is temporarily unavailable.");
      }
    } finally {
      setAiBusy(false);
    }
  };


  return (
    <details className="monthly-smart-scheduler monthly-smart-disclosure">
      <summary className="monthly-smart-header monthly-smart-disclosure-summary">
        <div className="monthly-smart-title">
          <span className="monthly-smart-icon"><WandSparkles size={18}/></span>
          <div>
            <h2>Automatic assignment</h2>
            <p>Plan monthly assignments using availability, qualifications and serving history.</p>
          </div>
        </div>
        <span className="monthly-smart-admin-only">Admin planning tool</span>
        <ChevronDown className="monthly-smart-collapse-icon" size={19} aria-hidden="true"/>
      </summary>
      <div className="monthly-smart-content">
      {inputErrors.length > 0 && (
        <div className="monthly-smart-alert is-blocking" role="alert">
          <AlertTriangle size={16}/>
          <div>
            <b>Generation is paused because required data did not load.</b>
            <ul>{inputErrors.map((item, index) => <li key={index}>{item}</li>)}</ul>
            <small>Refresh the workspace before generating. Empty fallback arrays are not treated as proof that servants are available.</small>
          </div>
        </div>
      )}

      <div className="monthly-smart-controls">
        <label className="monthly-smart-month-control">
          <span>Planning month</span>
          <div className="monthly-smart-month-field">
            <input type="month" value={month} onChange={(event) => {
              const nextMonth = event.target.value;
              setMonth(nextMonth);
              setTeamPatternOverrides({});
              setPreview(null);
            }} disabled={Boolean(inputErrors.length)} aria-label="Planning month"/>
          </div>
        </label>
        <div className="monthly-smart-location-control">
          <span className="monthly-smart-field-label">Churches</span>
          <div className="monthly-smart-location-list">
            {locations.map((location) => (
              <label key={location.id} className="monthly-smart-checkbox">
                <input
                  type="checkbox"
                  checked={selectedLocationIds.includes(location.id)}
                  onChange={(event) => {
                    setSelectedLocationIds((current) =>
                      event.target.checked
                        ? [...current, location.id]
                        : current.filter((id) => id !== location.id)
                    );
                    setPreview(null);
                  }}
                />
                <span>{location.name}</span>
              </label>
            ))}
          </div>
          <small>Same-day conflicts are checked across all churches.</small>
        </div>
        <label className="monthly-smart-checkbox monthly-smart-assistant-option">
          <input
            type="checkbox"
            checked={includeAssistant}
            onChange={(event) => { setIncludeAssistant(event.target.checked); setPreview(null); }}
          />
          <span>Include optional Assistant assignments</span>
        </label>
      </div>

      <MonthlySpecialServiceComposer
        month={month}
        locations={locations}
        selectedLocationIds={selectedLocationIds}
        templates={templates}
        existingSchedules={schedules}
        services={specialServices}
        setServices={updateSpecialServices}
        disabled={Boolean(inputErrors.length)}
      />

      {teamPatternWeeks.length > 0 && (
        <section className="monthly-smart-team-rotation" aria-labelledby="monthly-smart-team-heading">
          <div className="monthly-smart-team-heading">
            <div>
              <b id="monthly-smart-team-heading">Weekly team rotation</b>
              <p>Choose teams by church and week, subject to availability and qualifications.</p>
            </div>
            <span>{teamPatternWeeks.length} {teamPatternWeeks.length === 1 ? "weekly team selection" : "weekly team selections"}</span>
          </div>
          <div className="monthly-smart-team-week-grid">
            {teamPatternWeeks.map((week) => (
              <label className="monthly-smart-team-week" key={week.key}>
                <span><b>{week.location.name}</b><small>{week.label}</small></span>
                <select
                  value={patternsByWeek[week.key]}
                  onChange={(event) => {
                    setTeamPatternOverrides((current) => ({
                      ...current,
                      [week.key]: event.target.value as MonthlyServingTeamPattern,
                    }));
                    setPreview(null);
                  }}
                >
                  {week.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
            ))}
          </div>
          <small className="monthly-smart-team-note">GMS Alam Sutera AOG Teen and AOG Youth always share one serving team. VSS remains a separate service.</small>
        </section>
      )}

      <details className="monthly-smart-rule-disclosure" open>
        <summary>Scheduling rules</summary>
      <div className="monthly-smart-rule-summary">
        <div><b>Missing availability</b><span>Eligible</span></div>
        <div><b>Workload</b><span>Balanced by serving opportunities</span></div>
        <div><b>Existing assignments</b><span>Preserved and locked</span></div>
        <div><b>Publication</b><span>Never automatic</span></div>
      </div>
      </details>

      {error && <div className="monthly-smart-alert is-blocking" role="alert"><AlertTriangle size={16}/><span>{error}</span></div>}

      <div className="monthly-smart-actions">
        <button type="button" className="btn primary" disabled={!canReview} onClick={generatePreview}>
          <WandSparkles size={16}/> Generate preview
        </button>
        {preview && <button type="button" className="btn secondary" onClick={() => { setPreview(null); setAcknowledgedPreferNot(false); }}>Clear preview</button>}
      </div>

      <section className="monthly-smart-ai-usage-entry" aria-label="AI usage reporting">
        <button type="button" className="btn secondary" disabled={aiUsageBusy || aiUsageCooldown > 0 || !aiWorkerUrl || !aiAccessToken} onClick={() => void loadAiUsage()}>{aiUsageBusy ? "Refreshing AI usage…" : aiUsageCooldown > 0 ? `Refresh available in ${aiUsageCooldown}s` : "Refresh AI usage"}</button>
        {aiUsageError && <p className="monthly-smart-ai-error" role="alert">{aiUsageError}</p>}
        {aiUsage && <MonthlyAiUsageAllowanceNote
          dailyNeurons={aiUsage.providerDailyNeurons}
          providerStatus={aiUsage.providerUsageStatus}
          workersRequests={aiUsage.workersRequestsToday}
          workersRequestsStatus={aiUsage.workersRequestsStatus}
          observabilityEvents={aiUsage.observabilityEventsToday}
          observabilityEventsStatus={aiUsage.observabilityEventsStatus}
          limits={aiUsage.limits}
        />}
      </section>

      {preview && (
        <div className="monthly-smart-preview">
          <div className="monthly-smart-preview-heading">
            <div>
              <h3>Schedule preview · {month}</h3>
              <p>Adjust proposed assignments. Existing assignments remain locked.</p>
            </div>
            <span className="monthly-smart-preview-status">Preview only</span>
          </div>

          <div className="monthly-smart-metrics">
            <div><strong>{preview.slots.length}</strong><span>Services</span></div>
            <div><strong>{preview.result.filledRequiredPositionCount}/{preview.result.requiredPositionCount}</strong><span>Filled required roles</span></div>
            <div className={preview.result.unfilledRequiredPositionCount ? "has-gap" : ""}><strong>{preview.result.unfilledRequiredPositionCount}</strong><span>Unfilled required roles</span></div>
            <div><strong>{preview.result.generatedAssignmentCount}</strong><span>Proposed assignments</span></div>
          </div>

          <section className="monthly-smart-ai-panel" aria-labelledby="monthly-smart-ai-heading">
            <div className="monthly-smart-ai-inner">
            <div className="monthly-smart-ai-copy">
              <div className="monthly-smart-ai-title">
                <WandSparkles size={17}/>
                <b id="monthly-smart-ai-heading">AI schedule review</b>
                <span className="monthly-smart-ai-free-label">Free daily allowance</span>
              </div>
              <p>Optional AI suggestions on coverage, qualifications and workload. Names and personal details are removed before sending.</p>
            </div>
            <div className="monthly-smart-ai-actions">
            
            <button type="button" className="btn secondary monthly-smart-ai-button" disabled={aiBusy || !aiWorkerUrl || !aiAccessToken} onClick={() => void explainPreviewWithAi()} title={!aiWorkerUrl || !aiAccessToken ? "The free Cloudflare Worker is not configured yet." : "Use the free daily AI allowance to explain this preview."}>
              <WandSparkles size={16}/>{aiBusy ? "Analyzing preview…" : aiExplanation ? "Refresh AI explanation" : "Explain preview with AI"}
            </button>
            {aiProgress && <small className="monthly-smart-ai-muted" aria-live="polite">{aiProgress}</small>}
            </div>
            {aiUsageError && <p className="monthly-smart-ai-error" role="alert">{aiUsageError}</p>}
            {!aiWorkerUrl && <small className="monthly-smart-ai-muted">AI review is unavailable until the free-only Cloudflare Worker is configured.</small>}
            {aiError && aiError !== "The free AI service is currently disabled. Scheduling remains available without AI." && <p className="monthly-smart-ai-error" role="alert">{aiError}</p>}
            {aiExplanation && <div className="monthly-smart-ai-result" role="status"><div><b>AI review</b>{aiCached && <span>Cached result · no model call used</span>}</div><pre>{aiExplanation}</pre><small>AI provides suggestions only. It cannot edit or publish assignments. The optimizer and database remain authoritative.</small></div>}
            </div>
          </section>
          {preview.teamWarnings.length > 0 && (
            <div className="monthly-smart-team-warnings" role="status">
              <b>Serving-team review</b>
              {preview.teamWarnings.map((warning) => <small key={warning}>{warning}</small>)}
            </div>
          )}
          <div className="monthly-smart-secondary-metrics">
            <span><b>{preview.result.lockedAssignmentCount}</b> preserved assignments</span>
            <span><b>{preview.result.generatedAssistantCount}</b> optional Assistants proposed</span>
            <span><b>{preview.result.skippedServiceCount}</b> services frozen or skipped</span>
            <span><b>{preview.result.declinedAssignmentCount}</b> declined assignments preserved</span>
            <span><b>{preview.slots.reduce((count, slot) => count + slot.assignments.filter((assignment) => assignment.preview_manual).length, 0)}</b> manual preview adjustments</span>
          </div>

          <div className="monthly-smart-section">
            <h4>Review assignments</h4>
            <div className="monthly-smart-church-tabs" role="tablist" aria-label="Review one church at a time">
              {previewChurchGroups.map(({location,slots})=><button type="button" role="tab" aria-selected={activePreviewChurchGroup?.location.id===location.id} className={activePreviewChurchGroup?.location.id===location.id?"selected":""} key={location.id} onClick={()=>setReviewLocationId(location.id)}><b>{location.name}</b><span>{slots.length} services</span></button>)}
            </div>
            {activePreviewChurchGroup&&<div className="monthly-smart-church-group" key={activePreviewChurchGroup.location.id}>
              <div className="monthly-smart-church-heading">
                <h5>{activePreviewChurchGroup.location.name}</h5>
                <span>{activePreviewChurchGroup.slots.length} services · {fmtDate(activePreviewChurchGroup.slots[0].service_date)} to {fmtDate(activePreviewChurchGroup.slots[activePreviewChurchGroup.slots.length-1].service_date)}</span>
              </div>
              <div className="monthly-smart-table-wrap">
                <table className="monthly-smart-table">
                  <thead><tr><th>Date</th><th>Service</th><th>FOH</th><th>Monitor</th><th>Assistant</th></tr></thead>
                  <tbody>
                    {activePreviewChurchGroup.slots.map((slot) => {
                      const generated = generatedBySlot.get(slot.key);
                      const unfilled = unfilledBySlot.get(slot.key);
                      return (
                        <tr key={slot.key}>
                          <td><b>{fmtDate(slot.service_date)}</b><small>{slot.start_time.slice(0, 5)}–{slot.end_time.slice(0, 5)}</small></td>
                          <td>
                            <b>{slot.service_name}</b>
                            {servingTeamBySlot.has(slot.key) && <small className="monthly-smart-team-chip">{servingTeamBySlot.get(slot.key)}</small>}
                            {slot.status === "new_special" && <small className="monthly-smart-special-label">One-off special service</small>}
                            {slot.template_id === null && slot.status !== "new_special" && <small className="monthly-smart-special-label">Existing custom service</small>}
                            {slot.blocked_reason && <small className="monthly-smart-lock-label">Preserved · {slot.blocked_reason === "published" ? "published" : "pending request"}</small>}
                          </td>
                          {ROLES.map((role) => (
                            <td key={role}>
                              <GeneratedOrExistingRole slot={slot} role={role} generated={generated?.get(role)} unfilled={unfilled?.get(role)}
                                includeAssistant={includeAssistant} candidateOptions={candidateOptionsByRole.get(slot.key + "|" + role) ?? []}
                                servants={servants} onManualChange={(servantId) => handleManualChange(slot.key, role, servantId)}/>
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>}
          </div>
          <div className="monthly-smart-section">
            <h4>Serving workload</h4>
            {preview.result.workloads.length ? (
              <div className="monthly-smart-table-wrap">
                <table className="monthly-smart-workload-table">
                  <thead>
                    <tr><th>Servant</th><th>Existing</th><th>Generated</th><th>Total</th><th>Days this month</th><th>Monthly soft limit</th><th>Eligible service opportunities</th><th>Utilization</th><th>History to Sun, Nov 1, 2026</th></tr>
                  </thead>
                  <tbody>
                    {preview.result.workloads.map((workload) => (
                      <tr key={workload.servant_id}>
                        <td><b>{workload.servant_name}</b><small>FOH {workload.role_counts.FOH} · Monitor {workload.role_counts.Monitor} · Assistant {workload.role_counts.Assistant}</small></td>
                        <td>{workload.existing_assignments}</td>
                        <td>{workload.generated_assignments}</td>
                        <td><b>{workload.total_assignments}</b></td>
                        <td><b>{workload.serving_days}</b></td>
                        <td>{workload.monthly_serving_day_soft_limit == null ? "Not set" : `${workload.serving_days} / ${workload.monthly_serving_day_soft_limit} days`}</td>
                        <td>{workload.eligible_opportunities}</td>
                        <td>{Math.round(workload.utilization * 100)}%</td>
                        <td>{workload.historical_assignments} assignments · {workload.historical_serving_days} days</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="monthly-smart-muted">No active servants had an eligible position in this preview.</p>}
          </div>

          {(preview.result.unfilledPositions.length > 0 || preview.result.warnings.length > 0 || preview.result.preferNotWarnings.length > 0 || historicalRoster.ambiguousNames.length > 0 || ambiguousManualOnlyServants.length > 0) && (
            <div className="monthly-smart-section monthly-smart-issues">
              <h4>Needs review</h4>
              {preview.result.unfilledPositions.length > 0 && (
                <div className="monthly-smart-issue-group">
                  <b>{preview.result.unfilledRequiredPositionCount} required vacancy/vacancies · {preview.result.unfilledPositions.filter((item) => !item.required).length} optional gap(s)</b>
                  <ul>
                    {preview.result.unfilledPositions.slice(0, 30).map((item, index) => (
                      <li key={item.schedule_key + "|" + item.role + "|" + index}>
                        <b>{fmtDate(item.service_date)} · {locationNames.get(item.location_id) ?? "Unknown church"} · {item.service_name} · {item.role}</b>
                        <span>{reasonLabel(item.reason)}</span>
                      </li>
                    ))}
                    {preview.result.unfilledPositions.length > 30 && <li>And {preview.result.unfilledPositions.length - 30} more unfilled positions.</li>}
                  </ul>
                </div>
              )}
              {preview.result.warnings.length > 0 && (
                <div className="monthly-smart-issue-group">
                  <b>Scheduling warnings</b>
                  <ul>{preview.result.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
                </div>
              )}
              {preview.result.preferNotWarnings.length > 0 && (
                <div className="monthly-smart-issue-group">
                  <b>Prefer-not assignments · admin acknowledgement required</b>
                  <ul>{preview.result.preferNotWarnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
                  <label className="monthly-smart-checkbox monthly-smart-acknowledgement">
                    <input type="checkbox" checked={acknowledgedPreferNot} onChange={(event) => setAcknowledgedPreferNot(event.target.checked)}/>
                    <span>I reviewed the prefer-not assignments and understand these servants have a saved preference not to serve on those dates.</span>
                  </label>
                </div>
              )}
              {historicalRoster.ambiguousNames.length > 0 && (
                <div className="monthly-smart-alert is-caution">
                  <AlertTriangle size={16}/>
                  <span>Historical names with multiple current servant matches: {historicalRoster.ambiguousNames.join(", ")}. The historical role profile was not assigned to one person because the current directory has duplicate exact names.</span>
                </div>
              )}
              {ambiguousManualOnlyServants.length > 0 && (
                <div className="monthly-smart-alert is-caution">
                  <AlertTriangle size={16}/>
                  <span>Ambiguous manual-only roster matches are excluded from automatic allocation until the servant directory is reconciled: {ambiguousManualOnlyServants.join(", ")}.</span>
                </div>
              )}
            </div>
          )}

          {archivedHistoricalNames.length > 0 && (
            <div className="monthly-smart-alert is-info" role="status">
              <Info size={16}/>
              <div>
                <b>Archived historical roster · {archivedHistoricalNames.length} former member(s)</b>
                <span>These names are retained for historical reference only because they are not in the current servant directory. They are excluded from current assignments and workload balancing. No identity was inferred.</span>
                <small>{archivedHistoricalNames.join(", ")}</small>
              </div>
            </div>
          )}

          <div className="monthly-smart-save-notice">
            <Clock3 size={16}/>
            <div>
              <b>Draft application · no publishing</b>
              <p>Applying creates missing services as drafts and fills vacant roles only. Existing assignments and confirmations are preserved. The database revalidates the plan before saving. Publishing is a separate action.</p>
            </div>
          </div>
          <button
            type="button"
            className="btn primary"
            disabled={
              applying ||
              Boolean(inputErrors.length) ||
              (preview.result.generatedAssignmentCount === 0 &&
                !applicableSlotsForApply(preview).some((slot) => slot.status === "new_special")) ||
              !applicableSlotsForApply(preview).length ||
              (preview.result.preferNotWarnings.length > 0 && !acknowledgedPreferNot)
            }
            onClick={() => void applyReviewedPlan()}
            title={
              preview.result.preferNotWarnings.length > 0 && !acknowledgedPreferNot
                ? "Acknowledge the prefer-not assignments before applying."
                : "Apply the reviewed additive-only draft plan."
            }
          >
            {applying
              ? "Applying monthly draft plan…"
              : preview.result.generatedAssignmentCount === 0 &&
                  applicableSlotsForApply(preview).some((slot) => slot.status === "new_special")
                ? "Save special service draft"
                : `Apply ${preview.result.generatedAssignmentCount} proposed assignment(s) to drafts`}
          </button>
        </div>
      )}
      </div>
    </details>
  );
}
