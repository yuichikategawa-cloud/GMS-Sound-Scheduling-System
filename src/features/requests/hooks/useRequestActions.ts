import type { Dispatch, SetStateAction } from "react";
import type { ScheduleView, Servant } from "../../../types";
import { fmtDate, isScheduleUpcoming, isServingRequestWithinCutoff } from "../../../shared/formatters";
import type { ServingRequestRecord, ServingRequestReadMarker } from "../services/requestData";
import {
  createReplacementRequestBundle,
  createGroupedSwapOffer,
  executeServingRequestSwap,
  markServingRequestRead,
  resolveServingRequestReplacement,
  updateServingRequestReview,
} from "../services/requestPersistence";
import { findCrossLocationAssignmentConflict, isCrossDateSwap } from "../services/swapValidation";
import { executeGroupedSwapOffer, loadGroupedSwapOfferForRequest, type GroupedSwapClient } from "../services/groupedSwapOffers";

type AskText = (
  title: string,
  message: string,
  inputLabel: string,
  requiredText?: string,
  defaultValue?: string,
  summary?: {
    date: string;
    church: string;
    services: Array<{ name: string; role: string; startTime: string; endTime: string }>;
    explanation: string;
  },
) => Promise<string | null>;

type RequestActionsInput = {
  client: typeof import("../../../supabase").supabase;
  isAdmin: boolean;
  schedules: ScheduleView[];
  myServant?: Servant;
  sessionUserId?: string;
  swapDraft: ScheduleView | null;
  setSwapDraft: Dispatch<SetStateAction<ScheduleView | null>>;
  setRequestReads: Dispatch<SetStateAction<ServingRequestReadMarker[]>>;
  askText: AskText;
  loadData: () => Promise<void>;
  setMessage: Dispatch<SetStateAction<string>>;
};

/**
 * Owns Requests workflows while App supplies shared session, dialog, and
 * refresh boundaries. Persistence remains behind Requests-owned services.
 */
export function useRequestActions({
  client,
  isAdmin,
  schedules,
  myServant,
  sessionUserId,
  swapDraft,
  setSwapDraft,
  setRequestReads,
  askText,
  loadData,
  setMessage,
}: RequestActionsInput) {
  async function submitServingRequest(
    schedule: ScheduleView,
    kind: "replacement" | "swap",
  ) {
    if (!isScheduleUpcoming(schedule.service_date, schedule.start_time)) {
      setMessage("This service has already started. Swap and replacement requests are no longer available.");
      return;
    }
    if (!isServingRequestWithinCutoff(schedule.service_date)) {
      setMessage("Swap and replacement requests must be submitted by 11:59 PM WIB on D-3 (three calendar days before the service). The submission window has closed.");
      return;
    }
    if (kind === "swap") {
      setSwapDraft(schedule);
      return;
    }
    if (!client || !myServant) return;
    const sourceAssignment = schedule.assignments.find(assignment =>
      assignment.servant_id === myServant.id && assignment.id &&
      assignment.confirmation_status !== "declined"
    );
    if (!sourceAssignment?.id) return;
    // A replacement request covers the requester's complete upcoming same-day
    // service block, not only the row whose button was clicked.
    const sourceEntries = schedules
      .filter(item =>
        item.service_date === schedule.service_date &&
        item.location_id === schedule.location_id &&
        item.status === "published" &&
        isScheduleUpcoming(item.service_date, item.start_time)
      )
      .flatMap(item => item.assignments
        .filter(assignment =>
          assignment.servant_id === myServant.id &&
          !!assignment.id &&
          assignment.confirmation_status !== "declined"
        )
        .map(assignment => ({ schedule: item, assignment }))
      )
      .sort((left, right) =>
        left.schedule.start_time.localeCompare(right.schedule.start_time) ||
        left.assignment.id!.localeCompare(right.assignment.id!)
      );
    const assignmentIds = sourceEntries.map(entry => entry.assignment.id!);
    if (!assignmentIds.includes(sourceAssignment.id) || assignmentIds.length === 0 || assignmentIds.length > 4) {
      setMessage("Your same-day replacement service group could not be verified. Refresh the schedule or contact an administrator.");
      return;
    }
    if (sourceEntries.some(entry => !isServingRequestWithinCutoff(entry.schedule.service_date))) {
      setMessage("Swap and replacement requests must be submitted by 11:59 PM WIB on D-3 (three calendar days before the service). The submission window has closed.");
      return;
    }
    const note = await askText(
      "Request a replacement",
      "Please review the exact services included in this request.",
      "Reason (optional)",
      undefined,
      "",
      {
        date: fmtDate(schedule.service_date),
        church: schedule.location_name,
        services: sourceEntries.map(({ schedule: item, assignment }) => ({
          name: item.service_name,
          role: assignment.role,
          startTime: item.start_time.slice(0, 5),
          endTime: item.end_time.slice(0, 5),
        })),
        explanation: "Tell the administrator why you need a replacement.",
      },
    );
    if (note === null) return;
    // The reason dialog may remain open across midnight or a schedule edit.
    const stillValid = sourceEntries.every(({ schedule: item, assignment }) =>
      item.status === "published" &&
      isScheduleUpcoming(item.service_date, item.start_time) &&
      isServingRequestWithinCutoff(item.service_date) &&
      item.assignments.some(current =>
        current.id === assignment.id && current.servant_id === myServant.id
      )
    );
    if (!stillValid) {
      setMessage("One or more services in your same-day replacement group changed or passed the submission deadline. Refresh the schedule and try again.");
      return;
    }
    const { error } = await createReplacementRequestBundle(client, {
      scheduleId: schedule.id,
      assignmentIds,
      details: note.trim(),
    });
    if (error) {
      setMessage(error.message);
    } else {
      setMessage(`Your replacement request covering ${assignmentIds.length} service(s) has been sent to the administrator.`);
      await loadData();
    }
  }

  async function submitDirectSwap(
    sourceAssignmentIds: string[],
    targetServantId: string,
    targetDate: string,
    targetLocationId: string,
    details: string,
  ): Promise<string | null> {
    if (!client || !myServant || !swapDraft) return "Your swap session is no longer available. Close this window and try again.";
    const source = swapDraft;
    if (!isScheduleUpcoming(source.service_date, source.start_time)) {
      return "The original service has already started. This swap can no longer be submitted.";
    }
    if (!isServingRequestWithinCutoff(source.service_date)) {
      return "Swap and replacement requests must be submitted by 11:59 PM WIB on D-3 (three calendar days before the service). The submission window has closed.";
    }
    const own = source.assignments.find(assignment => assignment.servant_id === myServant.id && assignment.confirmation_status !== "declined");
    const sourceScheduleIds = schedules
      .filter(schedule =>
        schedule.service_date === source.service_date &&
        schedule.location_id === source.location_id &&
        sourceAssignmentIds.some(id => schedule.assignments.some(assignment => assignment.id === id))
      )
      .map(schedule => schedule.id);
    const requesterConflict = findCrossLocationAssignmentConflict(
      schedules, myServant.id, source.service_date, source.location_id, sourceScheduleIds
    );
    if (requesterConflict) {
      return `Swap blocked: you already have an assignment at ${schedules.find(item => item.id === requesterConflict.id)?.location_name ?? "another church"} on the same day.`;
    }
    if (!own?.id || !sourceAssignmentIds.length || !sourceAssignmentIds.includes(own.id) || sourceAssignmentIds.length > 4) {
      return "Your selected service could not be found in the offered group. Refresh the schedule and try again.";
    }
    const sourceRows = schedules.flatMap(schedule => schedule.service_date === source.service_date && schedule.location_id === source.location_id
      ? schedule.assignments.filter(assignment => sourceAssignmentIds.includes(assignment.id ?? "") && assignment.confirmation_status !== "declined").map(assignment => ({ schedule, assignment }))
      : []);
    if (sourceRows.length !== sourceAssignmentIds.length || sourceRows.some(({schedule,assignment}) => schedule.status !== "published" || !isScheduleUpcoming(schedule.service_date,schedule.start_time) || assignment.servant_id !== myServant.id)) {
      return "One or more selected services are no longer available. Refresh the schedule and try again.";
    }
    const targetAssignments = schedules.flatMap(schedule =>
      schedule.service_date === targetDate && schedule.location_id === targetLocationId
        ? schedule.assignments.filter(assignment => assignment.servant_id === targetServantId && assignment.confirmation_status !== "declined").map(assignment => ({ schedule, assignment }))
        : [],
    );
    const targetScheduleIds = [...new Set(targetAssignments.map(entry => entry.schedule.id))];
    const recipientConflict = findCrossLocationAssignmentConflict(
      schedules, targetServantId, targetDate, targetLocationId, targetScheduleIds
    );
    if (recipientConflict) {
      return `Swap blocked: the selected servant already has an assignment at ${recipientConflict.location_name} on the target date.`;
    }
    if (!targetAssignments.length || targetAssignments.length > 4) {
      return "The selected servant service group is no longer valid. Refresh the schedule and try again.";
    }
    if (targetAssignments.some(({schedule}) => schedule.status !== "published" || !isScheduleUpcoming(schedule.service_date, schedule.start_time))) {
      return "Every service in the offered group must still be published and in the future.";
    }
    const { error } = await createGroupedSwapOffer(client, {
      sourceAssignmentIds,
      targetServantId,
      targetDate,
      targetLocationId,
      details: details.trim(),
    });
    if (error) {
      const message = /duplicate key|unique constraint|23505/i.test(error.message)
        ? "This swap offer appears to have already been submitted. Refresh your Inbox and check your existing offers before trying again."
        : error.message;
      return message;
    } else {
      setSwapDraft(null);
      setMessage(`Your offer includes ${sourceAssignmentIds.length} of your service(s) and ${targetAssignments.length} of the recipient’s service(s). It has been sent for their response and administrator review.`);
      await loadData();
      return null;
    }
  }

  async function markRequestRead(requestId: string) {
    if (!client || !sessionUserId) return;
    const readAt = new Date().toISOString();
    const { error } = await markServingRequestRead(client, {
      request_id: requestId,
      user_id: sessionUserId,
      read_at: readAt,
    });
    if (error) {
      console.warn("Could not mark request notification as read:", error.message);
    } else {
      setRequestReads(current => [
        ...current.filter(item => item.request_id !== requestId),
        { request_id: requestId, user_id: sessionUserId, read_at: readAt },
      ]);
    }
  }

  async function reviewRequest(request: ServingRequestRecord, approve: boolean) {
    if (!client || !isAdmin || !sessionUserId) return;
    if (approve && request.request_type === "swap") {
      const { data: groupedOffer, error: groupedLookupError } = await loadGroupedSwapOfferForRequest(client as unknown as GroupedSwapClient, request.id);
      if (groupedLookupError) {
        setMessage(groupedLookupError.message);
        return;
      }
      if (groupedOffer) {
        if (groupedOffer.response_status !== "accepted") {
          setMessage("This grouped swap is waiting for the recipient to accept or decline before administrator review.");
          return;
        }
        const { error: groupedSwapError } = await executeGroupedSwapOffer(client as unknown as GroupedSwapClient, groupedOffer.id);
        if (groupedSwapError) {
          setMessage(groupedSwapError.message);
          return;
        }
        setMessage(`Grouped swap approved. ${groupedOffer.selected_assignment_ids.length} selected service(s) were exchanged atomically.`);
        await loadData();
        return;
      }
      if (!request.target_schedule_id || !request.target_assignment_id || !request.target_servant_id) {
        setMessage("Swap cannot be approved because its target details are incomplete. Decline or review the request.");
        return;
      }
      const source = schedules.find(schedule => schedule.id === request.schedule_id);
      const targetSchedule = schedules.find(schedule => schedule.id === request.target_schedule_id);
      const sourceAssignment = source?.assignments.find(assignment =>
        assignment.id === request.assignment_id
      );
      const targetAssignment = targetSchedule?.assignments.find(assignment =>
        assignment.id === request.target_assignment_id
      );
      if (!source || !targetSchedule || !sourceAssignment || !targetAssignment) {
        setMessage("Swap cannot be approved because one of the assignments no longer exists.");
        return;
      }
      if (
        !isCrossDateSwap(source.service_date, targetSchedule.service_date) ||
        sourceAssignment.servant_id !== request.requester_servant_id ||
        targetAssignment.servant_id !== request.target_servant_id ||
        targetAssignment.servant_id === request.requester_servant_id
      ) {
        setMessage("Swap cannot be approved because its source or target assignment no longer matches the request.");
        return;
      }

      const excludedScheduleIds = [source.id, targetSchedule.id];
      const targetConflict = findCrossLocationAssignmentConflict(
        schedules,
        targetAssignment.servant_id,
        source.service_date,
        source.location_id,
        excludedScheduleIds,
      );
      const requesterConflict = findCrossLocationAssignmentConflict(
        schedules,
        sourceAssignment.servant_id,
        targetSchedule.service_date,
        targetSchedule.location_id,
        excludedScheduleIds,
      );
      if (targetConflict || requesterConflict) {
        setMessage("Swap approval blocked: one servant now has another assignment on the destination date. Review the schedule first.");
        return;
      }

      const { error: swapError } = await executeServingRequestSwap(client, request.id);
      if (swapError) {
        setMessage(swapError.message);
        return;
      }
      setMessage("Swap approved and assignments exchanged.");
      await loadData();
      return;
    }

    const { error } = await updateServingRequestReview(client, request.id, {
      status: approve ? "approved" : "declined",
      reviewed_by: sessionUserId,
      reviewed_at: new Date().toISOString(),
    });
    if (error) {
      setMessage(error.message);
    } else {
      setMessage(
        approve
          ? request.request_type === "swap"
            ? "Swap approved and assignments exchanged."
            : "Request approved. Please update the assignment if a replacement is needed."
          : "Request declined.",
      );
      await loadData();
    }
  }

  async function resolveReplacement(request: ServingRequestRecord, replacementServantId: string) {
    if (!client || !isAdmin) return;
    const { error } = await resolveServingRequestReplacement(
      client,
      request.id,
      replacementServantId,
    );
    if (error) {
      setMessage(error.message);
      return;
    }
    setMessage("Replacement assigned. Both servants have been notified.");
    await loadData();
  }

  return {
    submitServingRequest,
    submitDirectSwap,
    markRequestRead,
    reviewRequest,
    resolveReplacement,
  };
}
