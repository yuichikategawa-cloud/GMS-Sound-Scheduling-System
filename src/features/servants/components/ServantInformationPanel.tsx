import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "./ServantInformationPanel.css";
import type { ReactNode } from "react";
import { ChevronDown, GitMerge, Plus, Trash2, X } from "lucide-react";
import type { Location, Role, ScheduleView, Servant, ServiceTemplate, ServantRoleServiceEligibilityMatrix } from "../../../types";
import { displayList, errorText, fmtDate } from "../../../shared/formatters";
import { dailyChurchColor } from "../../../shared/churchColors";

type ServantInformationPanelProps = {
  isAdmin: boolean;
  serviceEligibilityReady: boolean;
  serviceEligibilityError: string | null;
  servants: Servant[];
  memberDirectory: any[];
  accountCandidates: any[];
  locations: Location[];
  templates: ServiceTemplate[];
  schedules: ScheduleView[];
  requests: any[];
  onAdd: () => void;
  onToggle: (servant: Servant) => void;
  onSaveLocationRoles: (servant: Servant, rolesByLocation: Record<string, Role[]>) => Promise<boolean>;
  onSaveServiceEligibility: (servant: Servant, eligibilityByLocation: ServantRoleServiceEligibilityMatrix) => Promise<boolean>;
  onSaveMonthlyServingDaySoftLimit: (servant: Servant, limit: number | null) => Promise<boolean>;
  onLink: (servant: Servant, userId: string, verifiedNij: string) => Promise<boolean>;
  onMerge: (keepId: string, duplicateId: string, execute: boolean, transferSelection?: { availability_ids: string[]; rule_ids: string[]; preference_ids: string[] }, identityVerified?: boolean) => Promise<any | null>;
  onDelete: (servantId: string, execute: boolean) => Promise<any | null>;
};

export default function ServantInformationPanel({
  isAdmin,
  serviceEligibilityReady,
  serviceEligibilityError,
  servants,
  memberDirectory,
  accountCandidates,
  locations,
  templates,
  schedules,
  requests,
  onAdd,
  onToggle,
  onSaveLocationRoles,
  onSaveServiceEligibility,
  onSaveMonthlyServingDaySoftLimit,
  onLink,
  onMerge,
  onDelete,
}: ServantInformationPanelProps) {
  const [query, setQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [cgFilter, setCgFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [openSummary, setOpenSummary] = useState({
    overview: true,
    church: true,
    cg: true,
    leadership: false,
    health: false,
  });
  const [expanded, setExpanded] = useState<string[]>([]);
  const [linkChoices, setLinkChoices] = useState<Record<string, string>>({});
  const [linkNijs, setLinkNijs] = useState<Record<string, string>>({});
  const [linkBusy, setLinkBusy] = useState<Record<string, boolean>>({});
  const [linkErrors, setLinkErrors] = useState<Record<string, string>>({});
  const [linkingServant, setLinkingServant] = useState<Servant | null>(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeKeepId, setMergeKeepId] = useState("");
  const [mergeDuplicateId, setMergeDuplicateId] = useState("");
  const [mergeFormError, setMergeFormError] = useState("");
  const [mergePreview, setMergePreview] = useState<any | null>(null);
  const [mergeSelection, setMergeSelection] = useState({ availability_ids: [] as string[], rule_ids: [] as string[], preference_ids: [] as string[] });
  const [mergeSelectionValidated, setMergeSelectionValidated] = useState(false);
  const [mergeConfirm, setMergeConfirm] = useState("");
  const [mergeIdentityConfirmed, setMergeIdentityConfirmed] = useState(false);
  const [mergeBusy, setMergeBusy] = useState(false);
  const [deletingServant, setDeletingServant] = useState<Servant | null>(null);
  const [deletePreview, setDeletePreview] = useState<any | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [roleMatrixDrafts, setRoleMatrixDrafts] = useState<Record<string, Record<string, Role[]>>>({});
  const [roleBusy, setRoleBusy] = useState<Record<string, boolean>>({});
  const [serviceEligibilityDrafts, setServiceEligibilityDrafts] = useState<Record<string, ServantRoleServiceEligibilityMatrix>>({});
  const [serviceEligibilityBusy, setServiceEligibilityBusy] = useState<Record<string, boolean>>({});
  const [monthlyLimitDrafts, setMonthlyLimitDrafts] = useState<Record<string, string>>({});
  const [monthlyLimitBusy, setMonthlyLimitBusy] = useState<Record<string, boolean>>({});
  const [monthlyLimitErrors, setMonthlyLimitErrors] = useState<Record<string, string>>({});
  const soundRoles: Role[] = ["FOH", "Monitor", "Assistant"];


  useEffect(() => {
    if (!linkingServant) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLinkingServant(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [linkingServant?.id]);

  const profiles = new Map(memberDirectory.map((member: any) => [member.user_id, member]));
  const rows = servants.map(servant => ({
    servant,
    profile: profiles.get(servant.auth_user_id) as any,
  }));
  const linkableAccountCandidates = accountCandidates.filter((account: any) =>
    memberDirectory.some(member => member.user_id === account.user_id)
  );
  const value = (row: any, key: string) => row.profile?.[key] ?? row.servant?.[key] ?? "";
  const linked = rows.filter(row => !!row.servant.auth_user_id).length;
  const verified = rows.filter(row =>
    row.profile?.last_verified_at && Date.now() - new Date(row.profile.last_verified_at).getTime() <= 90 * 86400000
  ).length;
  const overdue = rows.filter(row =>
    !row.profile?.last_verified_at || Date.now() - new Date(row.profile.last_verified_at).getTime() > 90 * 86400000
  ).length;
  const missingPhone = rows.filter(row => !value(row, "phone_number")).length;
  const missingCg = rows.filter(row =>
    !value(row, "cg_category") || !value(row, "cg_number") || !value(row, "cg_status")
  ).length;

  const countBy = (getValue: (row: any) => string) => {
    const counts = new Map<string, number>();
    rows.forEach(row => {
      const key = getValue(row) || "Not recorded";
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  };

  const servantLocationNames = (servantId: string) => [
    ...new Set(
      schedules
        .filter(schedule => schedule.assignments.some(assignment => assignment.servant_id === servantId))
        .map(schedule => schedule.location_name)
        .filter(Boolean),
    ),
  ];
  const churchCounts = locations
    .map(location => [
      location.name,
      rows.filter(row => servantLocationNames(row.servant.id).includes(location.name)).length,
    ] as [string, number])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
  const unassignedLocationCount = rows.filter(row => servantLocationNames(row.servant.id).length === 0).length;
  if (unassignedLocationCount) churchCounts.push(["No serving assignment", unassignedLocationCount]);

  const cgCounts = countBy(row => value(row, "cg_category"));
  const roleCounts = countBy(row => value(row, "cg_status"));
  const domicileCounts = countBy(row => value(row, "domicile_area"));
  const filtered = rows.filter(row => {
    const haystack = [
      row.servant.full_name,
      row.profile?.email,
      row.profile?.username,
      value(row, "cg_number"),
      value(row, "cg_category"),
      value(row, "phone_number"),
    ].join(" ").toLowerCase();
    const selectedLocation = locations.find(location => location.id === locationFilter)?.name;
    return (!query || haystack.includes(query.toLowerCase()))
      && (!locationFilter || servantLocationNames(row.servant.id).some(name => selectedLocation === name))
      && (!cgFilter || value(row, "cg_category") === cgFilter)
      && (!statusFilter || (
        statusFilter === "linked" ? !!row.servant.auth_user_id
          : statusFilter === "unlinked" ? !row.servant.auth_user_id
            : row.servant.active
      ));
  });
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visiblePage = Math.min(currentPage, pageCount);
  const paginatedFiltered = filtered.slice((visiblePage - 1) * pageSize, visiblePage * pageSize);

  const toggle = (id: string) => setExpanded(current =>
    current.includes(id) ? current.filter(value => value !== id) : [...current, id]
  );

  const roleMatrixFor = (servant: Servant): Record<string, Role[]> => {
    const saved = servant.qualified_roles_by_location;
    const fallbackRoles = servant.qualified_roles ?? soundRoles;
    const matrix = roleMatrixDrafts[servant.id] ?? saved ??
      Object.fromEntries(locations.map((location) => [location.id, fallbackRoles.slice()]));
    return Object.fromEntries(locations.map((location) => [
      location.id,
      (matrix[location.id] ?? []).slice(),
    ]));
  };

  const saveLocationRoles = async (servant: Servant) => {
    const rolesByLocation = roleMatrixFor(servant);
    setRoleBusy((current) => ({ ...current, [servant.id]: true }));
    try {
      const saved = await onSaveLocationRoles(servant, rolesByLocation);
      if (saved) {
        setRoleMatrixDrafts((current) => {
          const next = { ...current };
          delete next[servant.id];
          return next;
        });
      }
    } finally {
      setRoleBusy((current) => ({ ...current, [servant.id]: false }));
    }
  };

  const serviceEligibilityFor = (servant: Servant): ServantRoleServiceEligibilityMatrix =>
    serviceEligibilityDrafts[servant.id] ?? servant.service_eligibility_by_location_role ?? {};

  const serviceNamesFor = (locationId: string, servant: Servant): string[] => {
    const savedNames = Object.values(serviceEligibilityFor(servant)[locationId] ?? {}).flatMap(names => names ?? []);
    return [...new Set([
      ...templates.filter(template => template.active && template.location_id === locationId).map(template => template.service_name),
      ...schedules.filter(schedule => schedule.location_id === locationId).map(schedule => schedule.service_name),
      ...savedNames,
    ].filter(Boolean))].sort((first, second) => first.localeCompare(second));
  };

  const normalizedServiceEligibility = (matrix: ServantRoleServiceEligibilityMatrix) =>
    Object.fromEntries(Object.entries(matrix).sort(([a], [b]) => a.localeCompare(b)).map(([locationId, roles]) => [
      locationId,
      Object.fromEntries(Object.entries(roles).sort(([a], [b]) => a.localeCompare(b)).map(([role, names]) => [
        role,
        [...new Set(names ?? [])].sort((a, b) => a.localeCompare(b)),
      ])),
    ]));

  const serviceEligibilityChanged = (servant: Servant) =>
    JSON.stringify(normalizedServiceEligibility(serviceEligibilityFor(servant))) !==
    JSON.stringify(normalizedServiceEligibility(servant.service_eligibility_by_location_role ?? {}));

  const toggleServiceEligibility = (servant: Servant, locationId: string, role: Role, enabled: boolean) => {
    const current = serviceEligibilityFor(servant);
    const nextRoles = { ...(current[locationId] ?? {}) };
    if (enabled) nextRoles[role] = serviceNamesFor(locationId, servant);
    else delete nextRoles[role];
    const next = { ...current };
    if (Object.keys(nextRoles).length) next[locationId] = nextRoles;
    else delete next[locationId];
    setServiceEligibilityDrafts(drafts => ({ ...drafts, [servant.id]: next }));
  };

  const toggleAllowedService = (servant: Servant, locationId: string, role: Role, serviceName: string, checked: boolean) => {
    const current = serviceEligibilityFor(servant);
    const nextRoles = { ...(current[locationId] ?? {}) };
    const currentNames = nextRoles[role] ?? [];
    nextRoles[role] = checked
      ? [...new Set([...currentNames, serviceName])].sort((a, b) => a.localeCompare(b))
      : currentNames.filter(name => name !== serviceName);
    setServiceEligibilityDrafts(drafts => ({
      ...drafts,
      [servant.id]: { ...current, [locationId]: nextRoles },
    }));
  };

  const saveServiceEligibility = async (servant: Servant) => {
    const current = serviceEligibilityFor(servant);
    const complete = Object.fromEntries(locations.map(location => [location.id, current[location.id] ?? {}]));
    setServiceEligibilityBusy(state => ({ ...state, [servant.id]: true }));
    try {
      const saved = await onSaveServiceEligibility(servant, complete);
      if (saved) setServiceEligibilityDrafts(drafts => {
        const next = { ...drafts };
        delete next[servant.id];
        return next;
      });
    } finally {
      setServiceEligibilityBusy(state => ({ ...state, [servant.id]: false }));
    }
  };

  const monthlyLimitValue = (servant: Servant) =>
    Object.prototype.hasOwnProperty.call(monthlyLimitDrafts, servant.id)
      ? monthlyLimitDrafts[servant.id]
      : servant.monthly_serving_day_soft_limit == null
      ? ""
      : String(servant.monthly_serving_day_soft_limit);

  const saveMonthlyLimit = async (servant: Servant) => {
    const raw = monthlyLimitValue(servant).trim();
    const limit = raw === "" ? null : Number(raw);
    if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 10)) {
      setMonthlyLimitErrors((current) => ({ ...current, [servant.id]: "Enter a whole number from 1 to 10, or leave it blank for no soft limit." }));
      return;
    }
    setMonthlyLimitBusy((current) => ({ ...current, [servant.id]: true }));
    try {
      const saved = await onSaveMonthlyServingDaySoftLimit(servant, limit);
      if (saved) {
        setMonthlyLimitDrafts((current) => {
          const next = { ...current };
          delete next[servant.id];
          return next;
        });
        setMonthlyLimitErrors((current) => ({ ...current, [servant.id]: "" }));
      }
    } finally {
      setMonthlyLimitBusy((current) => ({ ...current, [servant.id]: false }));
    }
  };

  const toggleLocationRole = (
    servant: Servant,
    locationId: string,
    role: Role,
    checked: boolean,
  ) => {
    const current = roleMatrixFor(servant);
    const selected = current[locationId] ?? [];
    const next = checked
      ? [...new Set([...selected, role])]
      : selected.filter((item) => item !== role);
    setRoleMatrixDrafts((drafts) => ({
      ...drafts,
      [servant.id]: { ...current, [locationId]: next },
    }));
  };

  const matrixHasChanges = (servant: Servant): boolean => {
    const current = roleMatrixFor(servant);
    const saved = servant.qualified_roles_by_location ??
      Object.fromEntries(locations.map((location) => [
        location.id,
        (servant.qualified_roles ?? soundRoles).slice(),
      ]));
    return locations.some((location) =>
      JSON.stringify([...(current[location.id] ?? [])].sort()) !==
      JSON.stringify([...(saved[location.id] ?? [])].sort())
    );
  };

  const submitLink = async (servant: Servant) => {
    const userId = linkChoices[servant.id] ?? "";
    const nij = linkNijs[servant.id] ?? "";
    if (!userId || !nij.trim()) {
      setLinkErrors(current => ({ ...current, [servant.id]: "Select an account and enter the verified NIJ." }));
      return;
    }
    setLinkBusy(current => ({ ...current, [servant.id]: true }));
    setLinkErrors(current => ({ ...current, [servant.id]: "" }));
    try {
      const success = await onLink(servant, userId, nij);
      if (success) {
        setLinkChoices(current => ({ ...current, [servant.id]: "" }));
        setLinkNijs(current => ({ ...current, [servant.id]: "" }));
        setLinkingServant(current => current?.id === servant.id ? null : current);
      } else {
        setLinkErrors(current => ({
          ...current,
          [servant.id]: "Linking was not completed. Review the error message above and resolve the issue before retrying.",
        }));
      }
    } catch (error) {
      setLinkErrors(current => ({ ...current, [servant.id]: errorText(error) }));
    } finally {
      setLinkBusy(current => ({ ...current, [servant.id]: false }));
    }
  };

  const section = (
    key: keyof typeof openSummary,
    title: string,
    subtitle: string,
    body: ReactNode,
  ) => (
    <details
      className="servant-summary-section"
      open={openSummary[key]}
      onToggle={event => {
        const isOpen = (event.currentTarget as HTMLDetailsElement).open;
        setOpenSummary(current => ({ ...current, [key]: isOpen }));
      }}
    >
      <summary>
        <span><b>{title}</b><small>{subtitle}</small></span>
        <ChevronDown size={18} />
      </summary>
      <div className="servant-summary-body">{body}</div>
    </details>
  );

  const bars = (items: [string, number][]) => (
    <div className="servant-bars">
      {items.map(([name, count]) => (
        <div className="servant-bar-row" key={name}>
          <div>
            <span>{name}</span>
            <b>{count} <small>({rows.length ? Math.round(count / rows.length * 100) : 0}%)</small></b>
          </div>
          <div className="servant-bar-track">
            <i style={{ width: `${rows.length ? count / rows.length * 100 : 0}%` }} />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="servant-info-page">
      <div className="toolbar">
        <div>
          <h2>Servant Information</h2>
          <p className="subtle">A complete overview of the serving community, CG structure and profile readiness.</p>
        </div>
        <div className="toolbar-actions">
          {isAdmin && <button className="btn secondary" onClick={() => { setMergeOpen(true); setMergePreview(null); setMergeSelection({ availability_ids: [], rule_ids: [], preference_ids: [] }); setMergeSelectionValidated(false); setMergeIdentityConfirmed(false); setMergeConfirm(""); }}><GitMerge size={16} /> Merge duplicate</button>}
          <button className="btn primary" onClick={onAdd}><Plus size={16} /> Add servant</button>
        </div>
      </div>

      <div className="servant-kpi-grid">
        <div className="servant-kpi"><span>TOTAL SERVANTS</span><b>{rows.length}</b><small>All registered servant records</small></div>
        <div className="servant-kpi"><span>ACTIVE SERVANTS</span><b>{rows.filter(row => row.servant.active).length}</b><small>Currently eligible for scheduling</small></div>
        <div className="servant-kpi"><span>LINKED ACCOUNTS</span><b>{linked} <small>/ {rows.length}</small></b><small>{rows.length ? Math.round(linked / rows.length * 100) : 0}% connected to login</small></div>
        <div className="servant-kpi"><span>PROFILE FOLLOW-UP</span><b>{overdue}</b><small>{verified} verified within 90 days</small></div>
      </div>

      {section("overview", "1. Servant overview", "Account access, active status and profile verification", (
        <div className="servant-mini-grid">
          <div><b>{rows.length - linked}</b><span>Not linked to login</span></div>
          <div><b>{rows.filter(row => !row.servant.active).length}</b><span>Inactive servants</span></div>
          <div><b>{missingPhone}</b><span>Missing phone number</span></div>
          <div><b>{missingCg}</b><span>Incomplete CG information</span></div>
          <div><b>{requests.filter((request: any) => request.status === "pending").length}</b><span>Pending serving requests</span></div>
          <div><b>{schedules.filter(schedule => schedule.status === "published").length}</b><span>Published services</span></div>
        </div>
      ))}
      {section("church", "2. Church distribution", "Servants by assigned serving location", bars(churchCounts))}
      {section("cg", "3. CG distribution", "Servants by community group and domicile", (
        <div className="servant-two-col">
          <div><h4>CG category</h4>{bars(cgCounts)}</div>
          <div><h4>Domicile area</h4>{bars(domicileCounts)}</div>
        </div>
      ))}
      {section("leadership", "4. CG leadership structure", "Team Leader, Coach, CG Leader, Sponsor and Member roles", bars(roleCounts))}
      {section("health", "5. Profile health", "Records requiring follow-up or verification", (
        <div className="servant-health-list">
          <div><span>Verified within 90 days</span><b>{verified}</b></div>
          <div><span>Verification overdue / not recorded</span><b>{overdue}</b></div>
          <div><span>Missing phone number</span><b>{missingPhone}</b></div>
          <div><span>Missing CG information</span><b>{missingCg}</b></div>
        </div>
      ))}

      <div className="servant-directory-block">
        <div className="servant-directory-heading">
          <div>
            <h3>Detailed servant information</h3>
            <p className="subtle">Expand an individual record to view personal, CG, leadership and account details.</p>
          </div>
          <b>{filtered.length} records</b>
        </div>
        <div className="servant-filters">
          <input aria-label="Search servant" placeholder="Search name, username, email, phone or CG" value={query} onChange={event => { setQuery(event.target.value); setCurrentPage(1); }} />
          <select value={locationFilter} onChange={event => { setLocationFilter(event.target.value); setCurrentPage(1); }}>
            <option value="">All locations</option>
            {locations.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}
          </select>
          <select value={cgFilter} onChange={event => { setCgFilter(event.target.value); setCurrentPage(1); }}>
            <option value="">All CG categories</option>
            {["AOG Teen", "AOG Youth", "Young Adult", "Family", "Senior"].map(category => <option key={category}>{category}</option>)}
          </select>
          <select value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setCurrentPage(1); }}>
            <option value="">All accounts/status</option>
            <option value="linked">Linked account</option>
            <option value="unlinked">Not linked</option>
            <option value="active">Active only</option>
          </select>
        </div>

        {filtered.length > pageSize && (
          <div className="servant-pagination">
            <span>Showing {(visiblePage - 1) * pageSize + 1}–{Math.min(visiblePage * pageSize, filtered.length)} of {filtered.length} servants</span>
            <nav className="servant-pagination-controls" aria-label="Servant record pages">
              <button type="button" className="btn tiny secondary" disabled={visiblePage === 1} onClick={() => setCurrentPage(Math.max(1, visiblePage - 1))}>Previous</button>
              <span aria-live="polite">Page {visiblePage} of {pageCount}</span>
              <button type="button" className="btn tiny secondary" disabled={visiblePage === pageCount} onClick={() => setCurrentPage(Math.min(pageCount, visiblePage + 1))}>Next</button>
            </nav>
          </div>
        )}

        <div className="servant-record-list">
          {filtered.length === 0 ? (
            <div className="servant-empty-state">
              <b>No servant records to display</b>
              <p>{servants.length === 0 ? "No servant rows were returned. Check the Supabase servants table and its SELECT policy for the admin role." : "No servants match the current search or filters."}</p>
              <button className="btn secondary" onClick={() => {
                setQuery("");
                setLocationFilter("");
                setCgFilter("");
                setStatusFilter("");
                setCurrentPage(1);
              }}>Clear filters</button>
            </div>
          ) : paginatedFiltered.map(({ servant, profile }) => (
            <article className="servant-record" key={servant.id}>
              <div className="servant-record-heading">
                <button className="servant-record-summary" onClick={() => toggle(servant.id)}>
                  <span className="servant-avatar">{servant.full_name.slice(0, 1).toUpperCase()}</span>
                  <span className="servant-record-name">
                    <b>{servant.full_name}</b>
                    <small>{value({ servant, profile }, "cg_category") || "CG not recorded"} · {servantLocationNames(servant.id).join(", ") || "No serving assignment"}</small>
                  </span>
                  <span className={`servant-account-chip ${servant.auth_user_id ? "linked" : "unlinked"}`}>{servant.auth_user_id ? "Linked" : "Not linked"}</span>
                  <ChevronDown size={18} />
                </button>
                {isAdmin && !servant.auth_user_id && servant.active && (
                  <button
                    type="button"
                    className="btn tiny secondary servant-link-trigger"
                    aria-haspopup="dialog"
                    aria-expanded={linkingServant?.id === servant.id}
                    onClick={() => setLinkingServant(servant)}
                  >Link account</button>
                )}
              </div>

              {expanded.includes(servant.id) && (
                <div className="servant-record-detail">
                  <div>
                    <h4>Personal information</h4>
                    <p><b>Email:</b> {profile?.email || "—"}</p>
                    <p><b>Gender:</b> {value({ servant, profile }, "gender") || "—"}</p>
                    <p><b>Date of birth:</b> {value({ servant, profile }, "date_of_birth") || "—"}</p>
                    <p><b>NIJ:</b> {value({ servant, profile }, "nij") || "—"}</p>
                    <p><b>Phone:</b> {value({ servant, profile }, "phone_number") || "—"}</p>
                    <p><b>Domicile:</b> {[value({ servant, profile }, "domicile_area"), value({ servant, profile }, "domicile_other")].filter(Boolean).join(" · ") || "—"}</p>
                  </div>
                  <div>
                    <h4>CG information</h4>
                    <p><b>Category:</b> {value({ servant, profile }, "cg_category") || "—"}</p>
                    <p><b>Status:</b> {value({ servant, profile }, "cg_status") || "—"}</p>
                    <p><b>CG number:</b> {value({ servant, profile }, "cg_number") || "—"}</p>
                    <p><b>Days:</b> {displayList(value({ servant, profile }, "cg_days")) || "—"}</p>
                    <p><b>Time:</b> {value({ servant, profile }, "cg_time") || "—"}</p>
                  </div>
                  <div>
                    <h4>Leadership &amp; account</h4>
                    <p><b>Team Leader:</b> {value({ servant, profile }, "team_leader_name") || "—"}</p>
                    <p><b>Coach:</b> {value({ servant, profile }, "coach_name") || "—"}</p>
                    <p><b>CG Leader:</b> {value({ servant, profile }, "cg_leader_name") || "—"}</p>
                    <p><b>Leader phone(s):</b> {displayList(value({ servant, profile }, "leader_phone_numbers")) || "—"}</p>
                    <p><b>Account:</b> {profile?.username || "No username linked"}</p>
                    <p><b>Profile verified:</b> {profile?.last_verified_at ? fmtDate(new Date(profile.last_verified_at).toLocaleDateString("en-CA")) : "Not yet verified"}</p>
                    <p><b>Serving status:</b> {servant.active ? "Active" : "Inactive"}</p>

                    <div className="servant-status-actions">
                      <button className={`btn tiny servant-status-toggle ${servant.active ? "danger" : "primary"}`} onClick={() => onToggle(servant)}>
                        {servant.active ? "Deactivate servant" : "Activate servant"}
                      </button>
                      {isAdmin && !servant.active && (
                        <button type="button" className="btn tiny danger" onClick={() => { setDeletingServant(servant); setDeletePreview(null); setDeleteConfirm(""); }}>
                          <Trash2 size={14}/> Delete servant
                        </button>
                      )}
                    </div>
                  </div>
                  <details className="servant-monthly-serving-limit" aria-label="Monthly serving day soft limit">
                    <summary className="servant-monthly-serving-limit-summary">
                      <div>
                        <span className="servant-role-qualification-eyebrow">MONTHLY WORKLOAD</span>
                        <h4>Unique serving-day soft limit</h4>
                      </div>
                      <span className="servant-monthly-serving-limit-current">
                        {servant.monthly_serving_day_soft_limit == null
                          ? "No limit set"
                          : "Limit: " + servant.monthly_serving_day_soft_limit + " days"}
                      </span>
                      <ChevronDown size={17} aria-hidden="true" />
                    </summary>
                    <div className={"servant-monthly-serving-limit-content" + (isAdmin ? "" : " is-readonly")}>
                      <p>Warn when this servant exceeds the configured number of unique serving dates in a calendar month. This is advisory only and never blocks an assignment.</p>
                      {isAdmin ? (
                        <>
                          <div className="servant-monthly-serving-limit-controls">
                            <label>
                              <span>Soft limit (days per month)</span>
                              <input
                                type="number"
                                min="1"
                                max="10"
                                step="1"
                                inputMode="numeric"
                                placeholder="No limit"
                                aria-label={"Monthly serving-day soft limit for " + servant.full_name}
                                value={monthlyLimitValue(servant)}
                                onChange={(event) => {
                                  setMonthlyLimitDrafts((current) => ({ ...current, [servant.id]: event.target.value }));
                                  setMonthlyLimitErrors((current) => ({ ...current, [servant.id]: "" }));
                                }}
                              />
                            </label>
                            <small>Leave blank to remove the limit · Allowed: 1–10.</small>
                            {monthlyLimitErrors[servant.id] && <p className="servant-monthly-serving-limit-error" role="alert">{monthlyLimitErrors[servant.id]}</p>}
                          </div>
                          <div className="servant-monthly-serving-limit-save">
                            <button
                              type="button"
                              className="btn tiny primary"
                              disabled={!!monthlyLimitBusy[servant.id] || monthlyLimitValue(servant).trim() === (servant.monthly_serving_day_soft_limit == null ? "" : String(servant.monthly_serving_day_soft_limit))}
                              onClick={() => void saveMonthlyLimit(servant)}
                            >{monthlyLimitBusy[servant.id] ? "Saving…" : "Save soft limit"}</button>
                          </div>
                        </>
                      ) : (
                        <p className="servant-monthly-serving-limit-readonly">
                          {servant.monthly_serving_day_soft_limit == null
                            ? "No monthly soft limit set."
                            : "Administrator soft limit: " + servant.monthly_serving_day_soft_limit + " unique serving days per month."}
                        </p>
                      )}
                    </div>
                  </details>
                  <details className="servant-role-qualification">
                    <summary className="servant-role-qualification-heading">
                      <div>
                        <span className="servant-role-qualification-eyebrow">SMART SCHEDULING</span>
                        <h4>Church-specific sound role qualifications</h4>
                        <p>Approve each position separately for every church. An unchecked church has no eligible roles for this servant.</p>
                      </div>
                      <span className="servant-role-qualification-count">
                        {locations.reduce((count, location) => count + roleMatrixFor(servant)[location.id].length, 0)} role permissions
                      </span>
                      <ChevronDown size={17} aria-hidden="true" />
                    </summary>
                    <div className="servant-role-qualification-content">
                    <div className="servant-location-role-grid">
                      {locations.map((location) => {
                        const selected = roleMatrixFor(servant)[location.id] ?? [];
                        return (
                          <section className="servant-location-role-card" key={location.id} aria-label={location.name + " qualifications"} style={{"--church-band":dailyChurchColor(location.name)} as React.CSSProperties}>
                            <div className="servant-location-role-heading">
                              <b>{location.name}</b>
                              <span>{selected.length ? selected.length + " of 3 roles" : "Not eligible"}</span>
                            </div>
                            {isAdmin ? (
                              <div className="servant-role-qualification-options">
                                {soundRoles.map((role) => {
                                  const checked = selected.includes(role);
                                  return (
                                    <label key={role} className={checked ? "is-selected" : ""}>
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(event) => toggleLocationRole(servant, location.id, role, event.target.checked)}
                                      />
                                      <span>{role}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="servant-role-readonly-list">
                                {selected.length
                                  ? selected.map((role) => <span key={role}>{role}</span>)
                                  : <small>Not qualified for this church.</small>}
                              </div>
                            )}
                          </section>
                        );
                      })}
                    </div>
                    {isAdmin && (
                      <div className="servant-location-role-actions">
                        <small>These permissions are enforced by Smart Scheduling and the database when assignments are saved.</small>
                        <button
                          type="button"
                          className="btn tiny primary"
                          disabled={roleBusy[servant.id] || !matrixHasChanges(servant)}
                          onClick={() => void saveLocationRoles(servant)}
                        >{roleBusy[servant.id] ? "Saving…" : "Save church qualifications"}</button>
                      </div>
                    )}
                    </div>
                  </details>
                  <details className="servant-role-service-eligibility">
                    <summary className="servant-role-service-eligibility-heading">
                      <div>
                        <span className="servant-role-qualification-eyebrow">SMART SCHEDULING</span>
                        <h4>Service-specific role eligibility</h4>
                        <p>Limit a role to exact services at each church. A role without a saved limit remains available for all services.</p>
                      </div>
                      <span className="servant-role-service-eligibility-count">
                        {serviceEligibilityReady
                          ? Object.values(serviceEligibilityFor(servant)).reduce((count, roles) => count + Object.keys(roles).length, 0) + " service rules"
                          : "Rules not verified"}
                      </span>
                      <ChevronDown size={17} aria-hidden="true" />
                    </summary>
                    <div className="servant-role-service-eligibility-content">
                      {!serviceEligibilityReady ? (
                        <p className="servant-service-eligibility-load-error" role="alert">
                          Existing service rules could not be verified. Editing and saving are disabled so an incomplete read cannot replace saved restrictions.
                          {serviceEligibilityError ? " " + serviceEligibilityError : ""}
                        </p>
                      ) : locations.map(location => {
                        const locationRules = serviceEligibilityFor(servant)[location.id] ?? {};
                        const serviceNames = serviceNamesFor(location.id, servant);
                        return (
                          <section className="servant-service-eligibility-location" key={location.id} style={{"--church-band":dailyChurchColor(location.name)} as React.CSSProperties}>
                            <h5>{location.name}</h5>
                            {soundRoles.map(role => {
                              const configured = Object.prototype.hasOwnProperty.call(locationRules, role);
                              const allowed = locationRules[role] ?? [];
                              return (
                                <div className="servant-service-eligibility-role" key={role}>
                                  {isAdmin ? (
                                    <label className="servant-service-eligibility-toggle">
                                      <input type="checkbox" checked={configured} onChange={event => toggleServiceEligibility(servant, location.id, role, event.target.checked)} />
                                      <span>Limit {role} to selected services</span>
                                      <small>{configured ? allowed.length + " allowed" : "All services"}</small>
                                    </label>
                                  ) : (
                                    <div className="servant-service-eligibility-readonly">
                                      <b>{role}</b>
                                      <span>{configured ? (allowed.length ? allowed.join(", ") : "No services allowed") : "All services"}</span>
                                    </div>
                                  )}
                                  {isAdmin && configured && (
                                    <div className="servant-service-eligibility-options">
                                      {serviceNames.map(serviceName => (
                                        <label key={serviceName}>
                                          <input type="checkbox" checked={allowed.includes(serviceName)} onChange={event => toggleAllowedService(servant, location.id, role, serviceName, event.target.checked)} />
                                          <span>{serviceName}</span>
                                        </label>
                                      ))}
                                      {!serviceNames.length && <small>No active service templates or existing services are available for this church yet.</small>}
                                      {!allowed.length && <small className="servant-service-eligibility-empty">No services selected. Automatic scheduling will not assign this role at this church.</small>}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </section>
                        );
                      })}
                      {isAdmin && (
                        <div className="servant-service-eligibility-actions">
                          <small>These limits affect automatic scheduling and shared team grouping only. An administrator can make a one-assignment manual override; this saved rule remains unchanged.</small>
                          <button type="button" className="btn tiny primary" disabled={!serviceEligibilityReady || !!serviceEligibilityBusy[servant.id] || !serviceEligibilityChanged(servant)} onClick={() => void saveServiceEligibility(servant)}>
                            {serviceEligibilityBusy[servant.id] ? "Saving…" : "Save service eligibility"}
                          </button>
                        </div>
                      )}
                    </div>
                  </details>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>

      {mergeOpen && typeof document !== "undefined" && createPortal(
        <div className="servant-link-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget && !mergeBusy) setMergeOpen(false);
        }}>
          <section className="servant-link-dialog servant-merge-dialog" role="dialog" aria-modal="true" aria-labelledby="servant-merge-title">
            <div className="servant-link-dialog-heading">
              <div><h3 id="servant-merge-title">Merge duplicate servant records</h3><p>Choose which record to keep and which record to deactivate.</p></div>
              <button type="button" className="icon-btn servant-link-dialog-close" aria-label="Close merge dialog" disabled={mergeBusy} onClick={() => setMergeOpen(false)}><X size={20}/></button>
            </div>
            <p className="servant-link-dialog-description">The primary account's personal and CG information will remain unchanged. Assignments and church qualifications will move from the duplicate record. Both login accounts remain intact; the duplicate servant record is deactivated.</p>
            <div className="servant-link-dialog-fields">
              <label>Keep this record
                <select value={mergeKeepId} onChange={event => { setMergeKeepId(event.target.value); setMergeFormError(""); setMergePreview(null); setMergeSelectionValidated(false); setMergeIdentityConfirmed(false); setMergeConfirm(""); }}>
                  <option value="">Choose primary record</option>
                  {servants.filter(s => s.active && s.auth_user_id).map(s => <option key={s.id} value={s.id}>{s.full_name} · {profiles.get(s.auth_user_id ?? "")?.email || (s.auth_user_id ?? "").slice(0,8)}</option>)}
                </select>
              </label>
              <label>Merge this duplicate
                <select value={mergeDuplicateId} onChange={event => { setMergeDuplicateId(event.target.value); setMergeFormError(""); setMergePreview(null); setMergeSelectionValidated(false); setMergeIdentityConfirmed(false); setMergeConfirm(""); }}>
                  <option value="">Choose duplicate record</option>
                  {servants.filter(s => s.active && s.auth_user_id).map(s => <option key={s.id} value={s.id}>{s.full_name} · {profiles.get(s.auth_user_id ?? "")?.email || (s.auth_user_id ?? "").slice(0,8)}</option>)}
                </select>
              </label>
            </div>
            {mergeFormError && <p className="servant-merge-form-error" role="alert" aria-live="assertive">{mergeFormError}</p>}
            <button type="button" className="btn secondary servant-link-dialog-submit" disabled={mergeBusy} onClick={async () => {
              setMergeFormError("");
              if (!mergeKeepId || !mergeDuplicateId) {
                setMergeFormError("Choose both the record to keep and the duplicate record before checking eligibility.");
                return;
              }
              if (mergeKeepId === mergeDuplicateId) {
                setMergeFormError("You selected the same servant record twice. Choose two different records to continue.");
                return;
              }
              setMergeBusy(true); setMergePreview(null); setMergeSelectionValidated(false);
              try { const result = await onMerge(mergeKeepId, mergeDuplicateId, false); if (result) { setMergePreview(result); setMergeSelection({ availability_ids: [], rule_ids: [], preference_ids: [] }); setMergeSelectionValidated(false); setMergeIdentityConfirmed(false); setMergeConfirm(""); } }
              finally { setMergeBusy(false); }
            }}>{mergeBusy ? "Checking records…" : "Check merge eligibility"}</button>
            {mergePreview && <div className="servant-merge-preview servant-merge-review">
              <div className="servant-merge-precheck"><b>Pre-check passed</b></div>
              <p>{mergePreview.assignments_to_move ?? 0} assignments · {mergePreview.church_qualifications_to_copy ?? 0} church qualifications</p>
              <p>Review future self-service information below. Only checked entries will be transferred; unchecked entries remain on the inactive duplicate.</p>
              <section aria-label="Future dated availability">
                <b>Future dated availability ({mergePreview.future_availability?.length ?? 0})</b>
                {(mergePreview.future_availability ?? []).length === 0 ? <p>No future dated availability entries.</p> :
                  mergePreview.future_availability.map((entry: any) => entry.id && (
                    <label key={entry.id} className="servant-merge-transfer-option">
                      <input type="checkbox" checked={mergeSelection.availability_ids.includes(entry.id)} onChange={event => {
                        setMergeConfirm("");
                        setMergeSelectionValidated(false);
                        setMergeSelection(current => ({ ...current, availability_ids: event.target.checked ? [...current.availability_ids, entry.id!] : current.availability_ids.filter(id => id !== entry.id) }));
                      }}/>
                      <span>{fmtDate(entry.service_date)} · {entry.status}{entry.notes ? " · " + entry.notes : ""}</span>
                    </label>
                  ))}
              </section>
              <section aria-label="Future recurring availability rules">
                <b>Recurring availability rules ({mergePreview.future_recurring_rules?.length ?? 0})</b>
                {(mergePreview.future_recurring_rules ?? []).length === 0 ? <p>No current or future recurring rules.</p> :
                  mergePreview.future_recurring_rules.map((rule: any) => rule.id && (
                    <label key={rule.id} className="servant-merge-transfer-option">
                      <input type="checkbox" checked={mergeSelection.rule_ids.includes(rule.id)} onChange={event => {
                        setMergeConfirm("");
                        setMergeSelectionValidated(false);
                        setMergeSelection(current => ({ ...current, rule_ids: event.target.checked ? [...current.rule_ids, rule.id!] : current.rule_ids.filter(id => id !== rule.id) }));
                      }}/>
                      <span>{rule.pattern} · {rule.status} · {fmtDate(rule.effective_from)} – {rule.effective_until ? fmtDate(rule.effective_until) : "No end date"}{rule.pattern === "custom_weekly" ? " · " + (rule.weekdays ?? []).map((day: number) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day % 7]).join(", ") + " · every " + (rule.interval_weeks ?? 1) + " week(s)" : rule.pattern === "nth_weekday" ? " · " + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][rule.weekday % 7] + " · ordinal " + rule.ordinal : ""}{rule.notes ? " · " + rule.notes : ""}</span>
                    </label>
                  ))}
              </section>
              <section aria-label="Future serving preferences">
                <b>Serving preferences ({mergePreview.future_serving_preferences?.length ?? 0})</b>
                {(mergePreview.future_serving_preferences ?? []).length === 0 ? <p>No active future serving preferences.</p> :
                  mergePreview.future_serving_preferences.map((preference: any) => (
                    <label key={preference.id} className="servant-merge-transfer-option">
                      <input type="checkbox" checked={mergeSelection.preference_ids.includes(preference.id)} onChange={event => {
                        setMergeConfirm("");
                        setMergeSelectionValidated(false);
                        setMergeSelection(current => ({ ...current, preference_ids: event.target.checked ? [...current.preference_ids, preference.id] : current.preference_ids.filter(id => id !== preference.id) }));
                      }}/>
                      <span>
                        {preference.rule_type.replace(/_/g, " ")}
                        {preference.specific_service_date ? " · " + fmtDate(preference.specific_service_date) : ""}
                        {preference.effective_from ? " · from " + fmtDate(preference.effective_from) : ""}
                        {preference.effective_until ? " · until " + fmtDate(preference.effective_until) : ""}
                        {preference.days_of_week?.length ? " · " + preference.days_of_week.map((day: number) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day % 7]).join(", ") : ""}
                        {preference.start_time && preference.end_time ? " · " + String(preference.start_time).slice(0,5) + "–" + String(preference.end_time).slice(0,5) : ""}
                        {preference.location_id ? " · " + (locations.find(location => location.id === preference.location_id)?.name ?? "Church-specific") : ""}
                        {preference.service_names?.length ? " · " + preference.service_names.join(", ") : ""}
                        {preference.notes ? " · " + preference.notes : ""}
                      </span>
                    </label>
                  ))}
              </section>
              <button type="button" className="btn primary servant-link-dialog-submit servant-merge-validate" disabled={mergeBusy} onClick={async () => {
                setMergeBusy(true);
                setMergeSelectionValidated(false);
                setMergeConfirm("");
                try {
                  const result = await onMerge(mergeKeepId, mergeDuplicateId, false, mergeSelection, false);
                  if (result) {
                    setMergePreview(result);
                    setMergeSelectionValidated(true);
                  }
                } finally { setMergeBusy(false); }
              }}>{mergeBusy ? "Validating selected data…" : "Validate selected transfers"}</button>
              <p className="servant-merge-validation-status" role="status">{mergeSelectionValidated ? "Selected future data passed the database conflict checks." : "Your selected transfers have not been validated yet. Revalidate after every selection change."}</p>
              <p>{mergePreview.availability_entries_retained_on_duplicate ?? 0} dated entries, {mergePreview.recurring_rules_retained_on_duplicate ?? 0} recurring rules, and {mergePreview.serving_preferences_retained_on_duplicate ?? 0} preferences remain on the inactive duplicate unless selected above.</p>
              <p>Both login accounts remain intact. The duplicate servant record will be deactivated.</p>
              <label className="servant-merge-identity-confirm servant-merge-identity-card">
                <input type="checkbox" checked={mergeIdentityConfirmed} onChange={event => { setMergeIdentityConfirmed(event.target.checked); setMergeConfirm(""); }}/>
                <span>I have independently verified that both linked accounts belong to the same person.</span>
              </label>
              <p><b>Selected:</b> {mergeSelection.availability_ids.length} dated entries · {mergeSelection.rule_ids.length} recurring rules · {mergeSelection.preference_ids.length} preferences</p>
              <label className="servant-merge-confirm-field">Type MERGE to confirm
                <input className="servant-merge-confirm-input" value={mergeConfirm} onChange={event => setMergeConfirm(event.target.value)} autoComplete="off" placeholder="MERGE"/>
              </label>
              <button type="button" className="btn danger servant-link-dialog-submit" disabled={mergeBusy || !mergeSelectionValidated || !mergeIdentityConfirmed || mergeConfirm !== "MERGE"} onClick={async () => {
                setMergeBusy(true);
                try {
                  const result = await onMerge(mergeKeepId, mergeDuplicateId, true, mergeSelection, mergeIdentityConfirmed);
                  if (result) {
                    setMergeOpen(false); setMergeKeepId(""); setMergeDuplicateId(""); setMergePreview(null);
                    setMergeSelection({ availability_ids: [], rule_ids: [], preference_ids: [] }); setMergeSelectionValidated(false); setMergeIdentityConfirmed(false); setMergeConfirm("");
                  }
                } finally { setMergeBusy(false); }
              }}>{mergeBusy ? "Merging records…" : "Confirm and merge records"}</button>
            </div>}
            <p className="servant-link-dialog-footnote">The database rechecks authorization, identity, assignment conflicts and availability conflicts inside one transaction. Failed checks make no changes.</p>
          </section>
        </div>, document.body
      )}
      {deletingServant && typeof document !== "undefined" && createPortal(
        <div className="servant-link-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget && !deleteBusy) setDeletingServant(null);
        }}>
          <section className="servant-link-dialog servant-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="servant-delete-title">
            <div className="servant-link-dialog-heading">
              <div><h3 id="servant-delete-title">Delete inactive servant</h3><p>Review the record and its dependencies before deletion.</p></div>
              <button type="button" className="icon-btn servant-link-dialog-close" aria-label="Close delete dialog" disabled={deleteBusy} onClick={() => setDeletingServant(null)}><X size={20}/></button>
            </div>
            <p className="servant-link-dialog-description"><b>{deletingServant.full_name}</b> is inactive. The database will recheck this requirement and all dependencies before deletion.</p>
            <button type="button" className="btn secondary servant-link-dialog-submit servant-delete-check-button" disabled={deleteBusy} onClick={async () => {
              setDeleteBusy(true); setDeletePreview(null);
              try { const result = await onDelete(deletingServant.id, false); if (result) setDeletePreview(result); }
              finally { setDeleteBusy(false); }
            }}>{deleteBusy ? "Checking record…" : "Check deletion eligibility"}</button>
            {deletePreview && (
              <div className="servant-merge-preview servant-delete-preview">
                {deletePreview.ready ? <>
                  <b>Deletion pre-check passed</b>
                  <p>{deletePreview.availability_entries_to_remove ?? 0} dated availability entries · {deletePreview.recurring_rules_to_remove ?? 0} recurring rules</p>
                  <p>{deletePreview.church_qualifications_to_remove ?? 0} church qualifications · {deletePreview.preferences_to_remove ?? 0} serving preferences</p>
                  <p>The login and profile will be retained with their existing Auth status, but the account will no longer be linked to a servant record and will appear as “Not linked to servant”. Only the inactive servant record and listed servant-specific settings will be removed. Assignment and serving-request history must be zero.</p>
                  <label className="servant-delete-confirm-field">Type DELETE to confirm
                    <input className="servant-delete-confirm-input" value={deleteConfirm} onChange={event => setDeleteConfirm(event.target.value)} autoComplete="off" placeholder="DELETE"/>
                  </label>
                  <button type="button" className="btn danger servant-link-dialog-submit" disabled={deleteBusy || deleteConfirm !== "DELETE"} onClick={async () => {
                    setDeleteBusy(true);
                    try { const result = await onDelete(deletingServant.id, true); if (result) { setDeletingServant(null); setDeletePreview(null); setDeleteConfirm(""); } }
                    finally { setDeleteBusy(false); }
                  }}>{deleteBusy ? "Deleting…" : "Permanently delete servant record"}</button>
                </> : <>
                  <b>Deletion blocked</b>
                  <p>{deletePreview.block_reason || "This servant still has protected history or dependencies."}</p>
                  <p>{deletePreview.assignments_found ?? 0} assignments · {deletePreview.serving_requests_found ?? 0} serving requests</p>
                </>}
              </div>
            )}
            <p className="servant-link-dialog-footnote">Deletion is administrator-only and revalidated in a database transaction. Active servants, records with assignments, and records with any serving-request history cannot be deleted. The login account is never deleted by this action.</p>
          </section>
        </div>, document.body
      )}
      {linkingServant && typeof document !== "undefined" && createPortal(
        <div
          className="servant-link-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setLinkingServant(null);
          }}
        >
          <section
            className="servant-link-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="servant-link-dialog-title"
          >
            <div className="servant-link-dialog-heading">
              <div>
                <h3 id="servant-link-dialog-title">Link existing account</h3>
                <p>Link an existing login to <b>{linkingServant.full_name}</b>.</p>
              </div>
              <button
                type="button"
                className="icon-btn servant-link-dialog-close"
                aria-label="Close account linking dialog"
                onClick={() => setLinkingServant(null)}
              >
                <X size={20} />
              </button>
            </div>
            <p className="servant-link-dialog-description">
              Select the member's existing login and verify the NIJ against their identity record before linking.
            </p>
            <div className="servant-link-dialog-fields">
              <label>
                Member account
                <select
                  value={linkChoices[linkingServant.id] ?? ""}
                  onChange={event => setLinkChoices(current => ({ ...current, [linkingServant.id]: event.target.value }))}
                >
                  <option value="">Choose a member account</option>
                  {linkableAccountCandidates.map((account: any) => (
                    <option key={account.user_id} value={account.user_id}>
                      {account.full_name} · {account.username || account.email || "No username"}{account.linked_servant ? ` (currently linked to ${account.linked_servant.full_name})` : " (not linked to a servant)"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Verify NIJ
                <input
                  type="password"
                  autoComplete="off"
                  value={linkNijs[linkingServant.id] ?? ""}
                  onChange={event => setLinkNijs(current => ({ ...current, [linkingServant.id]: event.target.value }))}
                  placeholder="Enter NIJ for identity verification"
                />
              </label>
            </div>
            {linkableAccountCandidates.length === 0 && (
              <p className="servant-link-dialog-note">
                No completed servant member profiles are available for linking. Ask the member to complete their profile first.
              </p>
            )}
            {linkErrors[linkingServant.id] && (
              <p className="servant-link-dialog-error" role="alert">{linkErrors[linkingServant.id]}</p>
            )}
            <button
              type="button"
              className="btn primary servant-link-dialog-submit"
              disabled={!!linkBusy[linkingServant.id] || !linkChoices[linkingServant.id] || !(linkNijs[linkingServant.id] ?? "").trim()}
              onClick={() => void submitLink(linkingServant)}
            >
              {linkBusy[linkingServant.id] ? "Linking account…" : "Link verified account"}
            </button>
            <p className="servant-link-dialog-footnote">
              Linking may consolidate an automatically created duplicate servant row. Historical assignment or request conflicts are blocked for manual review.
            </p>
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}
