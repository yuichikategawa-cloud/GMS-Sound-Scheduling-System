export type Role = "FOH" | "Monitor" | "Assistant";
export type Profile = { id: string; display_name: string | null; role: "admin" | "servant" };
export type Location = { id: string; name: string };
export type Servant = {
  id: string;
  full_name: string;
  active: boolean;
  auth_user_id: string | null;
  /** Admin-configured warning threshold for unique serving days in the calendar month. Null means no soft limit. */
  monthly_serving_day_soft_limit?: number | null;
  /** Compatibility union of roles qualified at one or more church locations. */
  qualified_roles?: Role[];
  /** Authoritative role permissions keyed by church location ID. An empty array means no role is allowed at that church. */
  qualified_roles_by_location?: Record<string, Role[]>;
  /**
   * Optional service allow-lists keyed by church and role. A missing role key is
   * unrestricted; a configured empty list disallows every service for that role.
   */
  service_eligibility_by_location_role?: ServantRoleServiceEligibilityMatrix;
};
export type ServantRoleServiceEligibilityMatrix =
  Record<string, Partial<Record<Role, string[]>>>;
export type Schedule = {
  id: string; service_date: string; location_id: string; service_name: string; is_special?: boolean;
  start_time: string; end_time: string; status?: "draft" | "published";
};
export type Assignment = { id: string; schedule_id: string; servant_id: string; role: Role; confirmation_status?: "pending" | "confirmed" | "declined" };
export type ScheduleView = Schedule & {
  location_name: string;
  assignments: { id?: string; role: Role; servant_id: string; servant_name: string; confirmation_status?: string }[];
};
export type ServiceTemplate = {
  id: string;
  location_id: string;
  day_of_week: number;
  service_name: string;
  start_time: string;
  end_time: string;
  active: boolean;
};
export type ServingNotificationRecord = {
  id: string;
  recipient_user_id: string;
  title: string;
  body: string;
  created_at: string;
  is_read: boolean;
  notification_type?: string;
  schedule_id?: string | null;
  request_id?: string | null;
};
