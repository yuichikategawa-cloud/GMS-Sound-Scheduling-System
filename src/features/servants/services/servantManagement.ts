import type { Role, Servant, ServiceTemplate, ServantRoleServiceEligibilityMatrix } from "../../../types";

export interface ServantManagementResponse {
  data?: unknown | null;
  error: unknown | null;
}

export interface ServantRecordsResponse {
  data: Servant[] | null;
  error: unknown | null;
}

export interface ServantLocationRoleRecord {
  servant_id: string;
  location_id: string;
  role: Role;
}

export interface ServantLocationRoleRecordsResponse {
  data: ServantLocationRoleRecord[] | null;
  error: unknown | null;
}

export interface ServantLocationRoleServiceEligibilityRecord {
  servant_id: string;
  location_id: string;
  role: Role;
  allowed_service_names: string[];
}

export interface ServantLocationRoleServiceEligibilityRecordsResponse {
  data: ServantLocationRoleServiceEligibilityRecord[] | null;
  error: unknown | null;
}

/**
 * Returns only active, reusable recurring service-template names for one church.
 * Existing schedule names are deliberately excluded because they may be one-off services.
 */
export function getActiveRecurringServiceNames(
  templates: readonly ServiceTemplate[],
  locationId: string,
): string[] {
  return [...new Set(
    templates
      .filter(template => template.active && template.location_id === locationId)
      .map(template => template.service_name.trim())
      .filter(Boolean),
  )].sort((first, second) => first.localeCompare(second));
}

/**
 * Removes obsolete one-off names from saved allow-lists while preserving an
 * explicit empty list (which intentionally disables the role at that church).
 */
export function retainActiveRecurringServiceEligibility(
  matrix: ServantRoleServiceEligibilityMatrix,
  templates: readonly ServiceTemplate[],
): ServantRoleServiceEligibilityMatrix {
  const result: ServantRoleServiceEligibilityMatrix = {};
  for (const [locationId, roles] of Object.entries(matrix)) {
    const activeNames = new Set(getActiveRecurringServiceNames(templates, locationId));
    const retainedRoles: Partial<Record<Role, string[]>> = {};
    for (const [role, names] of Object.entries(roles) as Array<[Role, string[]]>) {
      const uniqueNames = [...new Set(names ?? [])];
      if (uniqueNames.length === 0) {
        retainedRoles[role] = [];
        continue;
      }
      const retained = uniqueNames
        .filter(name => activeNames.has(name))
        .sort((first, second) => first.localeCompare(second));
      if (retained.length) retainedRoles[role] = retained;
    }
    if (Object.keys(retainedRoles).length) result[locationId] = retainedRoles;
  }
  return result;
}

export interface ServantManagementClient {
  from(tableName: "servants" | "servant_location_roles" | "servant_location_role_service_eligibility"): any;
  rpc(
    functionName: "admin_link_servant_account",
    args: {
      p_servant_id: string;
      p_user_id: string;
      p_verified_nij: string;
    },
  ): PromiseLike<ServantManagementResponse>;
  rpc(
    functionName: "admin_merge_servant_records",
    args: {
      p_keep_servant_id: string;
      p_duplicate_servant_id: string;
      p_execute: boolean;
      p_transfer_selection: {
        availability_ids: string[];
        rule_ids: string[];
        preference_ids: string[];
      };
      p_identity_verified: boolean;
    },
  ): PromiseLike<ServantManagementResponse>;
  rpc(
    functionName: "admin_delete_servant_record",
    args: { p_servant_id: string; p_execute: boolean },
  ): PromiseLike<ServantManagementResponse>;
  rpc(
    functionName: "admin_set_servant_location_roles",
    args: {
      p_servant_id: string;
      p_roles_by_location: Record<string, Role[]>;
    },
  ): PromiseLike<ServantManagementResponse>;
  rpc(
    functionName: "admin_set_servant_location_role_service_eligibility",
    args: {
      p_servant_id: string;
      p_eligibility_by_location: import("../../../types").ServantRoleServiceEligibilityMatrix;
    },
  ): PromiseLike<ServantManagementResponse>;
}

/** Loads required servant records using the existing full-row, name-ordered query. */
export function loadServantRecords(
  client: ServantManagementClient,
): PromiseLike<ServantRecordsResponse> {
  return client.from("servants").select("*").order("full_name");
}

/** Loads the per-church role permissions used by the admin directory and scheduler. */
export function loadServantLocationRoleRecords(
  client: ServantManagementClient,
): PromiseLike<ServantLocationRoleRecordsResponse> {
  return client.from("servant_location_roles").select("*");
}

/** Loads exact service allow-lists for each servant, church and sound role. */
export function loadServantLocationRoleServiceEligibilityRecords(
  client: ServantManagementClient,
): PromiseLike<ServantLocationRoleServiceEligibilityRecordsResponse> {
  return client.from("servant_location_role_service_eligibility").select("*");
}

/** Replaces a servant's complete church-specific role matrix in one guarded transaction. */
export function setServantLocationRoles(
  client: ServantManagementClient,
  servantId: string,
  rolesByLocation: Record<string, Role[]>,
): PromiseLike<ServantManagementResponse> {
  const normalized = Object.fromEntries(
    Object.entries(rolesByLocation).map(([locationId, roles]) => [
      locationId,
      [...new Set(roles)],
    ]),
  );
  return client.rpc("admin_set_servant_location_roles", {
    p_servant_id: servantId,
    p_roles_by_location: normalized,
  });
}

/** Replaces the full service eligibility matrix without changing role qualifications. */
export function setServantLocationRoleServiceEligibility(
  client: ServantManagementClient,
  servantId: string,
  eligibilityByLocation: import("../../../types").ServantRoleServiceEligibilityMatrix,
): PromiseLike<ServantManagementResponse> {
  const normalized = Object.fromEntries(
    Object.entries(eligibilityByLocation).map(([locationId, roles]) => [
      locationId,
      Object.fromEntries(
        Object.entries(roles).map(([role, names]) => [
          role,
          [...new Set(names.map(name => name.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
        ]),
      ),
    ]),
  );
  return client.rpc("admin_set_servant_location_role_service_eligibility", {
    p_servant_id: servantId,
    p_eligibility_by_location: normalized,
  });
}

/** Creates an active servant record; authorization remains with the caller and database. */
export function createServantRecord(
  client: ServantManagementClient,
  fullName: string,
): PromiseLike<ServantManagementResponse> {
  return client.from("servants").insert({
    full_name: fullName,
    active: true,
  });
}

/** Stores an administrator-managed month-wide serving-day warning threshold. Null removes the threshold. */
export function setServantMonthlyServingDaySoftLimit(
  client: ServantManagementClient,
  servantId: string,
  limit: number | null,
): PromiseLike<ServantManagementResponse> {
  if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 10)) {
    throw new Error("Monthly serving-day soft limit must be between 1 and 10, or null.");
  }
  return client.from("servants")
    .update({ monthly_serving_day_soft_limit: limit })
    .eq("id", servantId);
}

/** Changes only the existing servant row's active flag, filtered by its ID. */
export function setServantActive(
  client: ServantManagementClient,
  servantId: string,
  active: boolean,
): PromiseLike<ServantManagementResponse> {
  return client.from("servants").update({ active }).eq("id", servantId);
}

/** Updates only the roles a servant is approved to fill; database policies enforce admin access. */
export function setServantQualifiedRoles(
  client: ServantManagementClient,
  servantId: string,
  roles: Role[],
): PromiseLike<ServantManagementResponse> {
  const uniqueRoles = [...new Set(roles)];
  return client.from("servants").update({ qualified_roles: uniqueRoles }).eq("id", servantId);
}

/**
 * Links an existing member account through the existing guarded admin RPC.
 * The RPC owns all identity checks, duplicate consolidation, history conflict
 * checks, audit logging, and transactional behavior.
 */
export function linkServantAccountRecord(
  client: ServantManagementClient,
  input: {
    servantId: string;
    userId: string;
    verifiedNij: string;
  },
): PromiseLike<ServantManagementResponse> {
  return client.rpc("admin_link_servant_account", {
    p_servant_id: input.servantId,
    p_user_id: input.userId,
    p_verified_nij: input.verifiedNij.trim(),
  });
}


/** Runs a guarded preview or transactional execution of an administrator servant merge. */
export function mergeServantRecords(
  client: ServantManagementClient,
  keepServantId: string,
  duplicateServantId: string,
  execute: boolean,
  transferSelection: {
    availability_ids: string[];
    rule_ids: string[];
    preference_ids: string[];
  } = { availability_ids: [], rule_ids: [], preference_ids: [] },
  identityVerified = false,
): PromiseLike<ServantManagementResponse> {
  return client.rpc("admin_merge_servant_records", {
    p_keep_servant_id: keepServantId,
    p_duplicate_servant_id: duplicateServantId,
    p_execute: execute,
    p_transfer_selection: transferSelection,
    p_identity_verified: identityVerified,
  });
}


/** Previews or executes an audited hard delete guarded by inactive status and zero protected history. */
export function deleteServantRecord(
  client: ServantManagementClient,
  servantId: string,
  execute: boolean,
): PromiseLike<ServantManagementResponse> {
  return client.rpc("admin_delete_servant_record", {
    p_servant_id: servantId,
    p_execute: execute,
  });
}
