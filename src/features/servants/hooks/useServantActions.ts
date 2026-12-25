import type { Dispatch, FormEvent, SetStateAction } from "react";
import type { Role, Servant } from "../../../types";
import { errorText } from "../../../shared/formatters";
import {
  createServantRecord,
  linkServantAccountRecord,
  mergeServantRecords as mergeServantRecordsRpc,
  deleteServantRecord as deleteServantRecordRpc,
  setServantActive,
  setServantLocationRoles,
  setServantLocationRoleServiceEligibility,
  setServantMonthlyServingDaySoftLimit,
} from "../services/servantManagement";

type ServantModalMode = "schedule" | "person" | null;

type ServantActionsInput = {
  client: typeof import("../../../supabase").supabase;
  isAdmin: boolean;
  loadData: () => Promise<void>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setMessage: Dispatch<SetStateAction<string>>;
  setScheduleError: Dispatch<SetStateAction<string>>;
  setModal: Dispatch<SetStateAction<ServantModalMode>>;
};

/** Owns servant record and account-linking actions; App supplies shared state and refresh. */
export function useServantActions({
  client,
  isAdmin,
  loadData,
  setLoading,
  setMessage,
  setScheduleError,
  setModal,
}: ServantActionsInput) {
  async function linkServantAccount(
    servant: Servant,
    userId: string,
    verifiedNij: string,
  ): Promise<boolean> {
    if (!client || !isAdmin) return false;
    const { error } = await linkServantAccountRecord(client, {
      servantId: servant.id,
      userId,
      verifiedNij,
    });
    if (error) {
      setMessage(errorText(error));
      return false;
    }
    await loadData();
    setMessage(
      `Account successfully linked to ${servant.full_name}. Identity verification was recorded in the audit trail.`,
    );
    return true;
  }

  async function mergeServantRecords(
    keepServantId: string,
    duplicateServantId: string,
    execute: boolean,
    transferSelection: {
      availability_ids: string[];
      rule_ids: string[];
      preference_ids: string[];
    } = { availability_ids: [], rule_ids: [], preference_ids: [] },
    identityVerified = false,
  ): Promise<any | null> {
    if (!client || !isAdmin) return null;
    const { data, error } = await mergeServantRecordsRpc(
      client, keepServantId, duplicateServantId, execute, transferSelection, identityVerified,
    );
    if (error) {
      setMessage(errorText(error));
      return null;
    }
    if (execute) {
      await loadData();
      setMessage("Servant records merged. The primary profile and login were retained; the duplicate servant record was deactivated.");
    }
    return data ?? null;
  }

  async function deleteServantRecord(servantId: string, execute: boolean): Promise<any | null> {
    if (!client || !isAdmin) return null;
    const { data, error } = await deleteServantRecordRpc(client, servantId, execute);
    if (error) { setMessage(errorText(error)); return null; }
    if (execute) {
      await loadData();
      setMessage("Inactive servant record deleted. The login was retained and is now unlinked from a servant record.");
    }
    return data ?? null;
  }

  async function savePerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !isAdmin) return;
    setScheduleError("");
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("full_name")).trim();
    if (!name) return;

    setLoading(true);
    try {
      const { error } = await createServantRecord(client, name);
      if (error) throw error;
      setModal(null);
      await loadData();
    } catch (error) {
      setScheduleError(errorText(error));
      setLoading(false);
    }
  }

  async function togglePerson(servant: Servant) {
    if (!client || !isAdmin) return;
    const { error } = await setServantActive(client, servant.id, !servant.active);
    if (error) setMessage(errorText(error));
    else await loadData();
  }

  async function saveMonthlyServingDaySoftLimit(
    servant: Servant,
    limit: number | null,
  ): Promise<boolean> {
    if (!client || !isAdmin) return false;
    try {
      const { error } = await setServantMonthlyServingDaySoftLimit(client, servant.id, limit);
      if (error) {
        setMessage(errorText(error));
        return false;
      }
      await loadData();
      setMessage(limit === null
        ? "Monthly serving-day soft limit removed for " + servant.full_name + "."
        : "Monthly serving-day soft limit set to " + limit + " unique days for " + servant.full_name + ".");
      return true;
    } catch (error) {
      setMessage(errorText(error));
      return false;
    }
  }

  async function saveServantLocationRoles(
    servant: Servant,
    rolesByLocation: Record<string, Role[]>,
  ): Promise<boolean> {
    if (!client || !isAdmin) return false;
    const normalized = Object.fromEntries(
      Object.entries(rolesByLocation).map(([locationId, roles]) => [
        locationId,
        [...new Set(roles)],
      ]),
    );
    const { error } = await setServantLocationRoles(client, servant.id, normalized);
    if (error) {
      setMessage(errorText(error));
      return false;
    }
    await loadData();
    setMessage(`Church-specific sound role qualifications updated for ${servant.full_name}.`);
    return true;
  }

  async function saveServantServiceEligibility(
    servant: Servant,
    eligibilityByLocation: import("../../../types").ServantRoleServiceEligibilityMatrix,
  ): Promise<boolean> {
    if (!client || !isAdmin) return false;
    try {
      const { error } = await setServantLocationRoleServiceEligibility(
        client,
        servant.id,
        eligibilityByLocation,
      );
      if (error) {
        setMessage(errorText(error));
        return false;
      }
      await loadData();
      setMessage(`Service-specific role eligibility updated for ${servant.full_name}. Existing assignments are not changed.`);
      return true;
    } catch (error) {
      setMessage(errorText(error));
      return false;
    }
  }

  return {
    linkServantAccount,
    mergeServantRecords,
    deleteServantRecord,
    savePerson,
    togglePerson,
    saveServantLocationRoles,
    saveServantServiceEligibility,
    saveMonthlyServingDaySoftLimit,
  };
}
