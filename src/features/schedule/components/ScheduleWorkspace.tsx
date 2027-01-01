import ChapelIcon from "../../../shared/components/ChapelIcon";
import { lazy, Suspense, useState } from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { GMS_MOTION_TRANSITION } from "../../../shared/motion";
import { BarChart3, CalendarDays, Users, Plus, Download, Search, Filter, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import "./ScheduleWorkspace-Controls.css";
import "./ScheduleWorkspace-DailyServiceCards.css";
import "./ScheduleWorkspace-DailyServiceCardCategories.css";
import "./ScheduleWorkspace-BulkAssignmentSelect.css";
import "./ScheduleWorkspace-BulkAssignmentCenter.css";
import "./ScheduleWorkspace-GenerationGuidance.css";
import "./ScheduleWorkspace-TemplatePicker.css";
import "./ScheduleWorkspace-TemplatePickerOptions.css";
import "./ScheduleWorkspace-NewTemplateForm.css";
import "./ScheduleWorkspace-BulkApplyFooter.css";
import "./ScheduleWorkspace-BulkAssignmentMatrixStickyActions.css";
import "./ScheduleWorkspace-BulkAssignmentMatrixResponsive.css";
import "./ScheduleWorkspace-BulkAssignmentGroupResponsive.css";
import "./ScheduleManagementPanels-AssignmentOverview.css";
import "./ScheduleWorkspace-PersonalScheduleSummary.css";
import "./ScheduleWorkspace-PersonalUpcomingAssignments.css";
import "./ScheduleWorkspace-RecurringGenerationFooter.css";
import "./ScheduleWorkspace.css";
import "./ScheduleWorkspace-PersonalScheduleSummaryResponsive.css";
import "./ScheduleWorkspace-PersonalScheduleSummaryTheme.css";
import "./ScheduleWorkspace-SwapDialogFoundation.css";
import "./ScheduleWorkspace-RecurringGenerationPanel.css";
import "./ScheduleWorkspace-NewTemplateFormControls.css";
import "./ScheduleWorkspace-DailyServiceCardTypography.css";
import "./ScheduleWorkspace-MonthlyChurchDateHeader.css";
import "./ScheduleWorkspace-MyNextServiceCards.css";
import "./ScheduleWorkspace-PersonalMyDaysCardResponsive.css";
import "./ScheduleWorkspace-MyDaysCarousel.css";
import "./ScheduleWorkspace-PersonalMyNextPanel.css";
import "./ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css";
import "./ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css";
import "./ScheduleWorkspace-PersonalUpcomingAssignmentsTypography.css";
import "./ScheduleWorkspace-DailyOverviewHeader.css";
import "./ScheduleWorkspace-BulkAssignmentMatrixSizing.css";
import "./ScheduleWorkspace-BulkAssignmentMatrixTheme.css";
import "./ScheduleWorkspace-BulkAssignmentCellTheme.css";
import "./ScheduleWorkspace-BulkAssignmentFeedback.css";
import "./ScheduleWorkspace-SwapDialogHeader.css";
import "./ScheduleWorkspace-SwapDialog.css";
import "./ScheduleWorkspace-TemplatePickerResponsive.css";
import "./ScheduleWorkspace-DailyServiceCardsResponsive.css";
import "./ScheduleWorkspace-DailyServiceRoleTypography.css";
import "./ScheduleWorkspace-Tabs.css";
import "./ScheduleWorkspace-BulkAssignmentRowActions.css";
import "./ScheduleWorkspace-ChurchBulkActions.css";
import type { Location, ScheduleView, Servant } from "../../../types";
import type { ScheduleWorkspaceState } from "../hooks/useScheduleWorkspace";
import type { MonthlyPlanApplyInput } from "../services/schedulePersistence";
const AssignmentOverview = lazy(() => import("./ScheduleManagementPanels").then((module) => ({ default: module.AssignmentOverview })));
const BulkAssignmentCenter = lazy(() => import("./ScheduleManagementPanels").then((module) => ({ default: module.BulkAssignmentCenter })));
const ChurchBulkActions = lazy(() => import("./ScheduleManagementPanels").then((module) => ({ default: module.ChurchBulkActions })));
const GeneratePanel = lazy(() => import("./ScheduleManagementPanels").then((module) => ({ default: module.GeneratePanel })));
const MonthlyChurchOverview = lazy(() => import("./ScheduleDisplayComponents").then((module) => ({ default: module.MonthlyChurchOverview })));
const MyScheduleSummary = lazy(() => import("./ScheduleDisplayComponents").then((module) => ({ default: module.MyScheduleSummary })));
const MyUpcomingAssignments = lazy(() => import("./ScheduleDisplayComponents").then((module) => ({ default: module.MyUpcomingAssignments })));
const MonthlySmartScheduler = lazy(() => import("./MonthlySmartScheduler"));

type ScheduleWorkspaceProps = {
  workspace: ScheduleWorkspaceState;
  isAdmin: boolean;
  schedules: ScheduleView[];
  requests: any[];
  servants: Servant[];
  availability: any[];
  preferences: any[];
  scheduleGenerationErrors: string[];
  locations: Location[];
  templates: any[];
  loading: boolean;
  myServant: Servant | undefined;
  aiWorkerUrl?: string;
  aiAccessToken?: string;
  onOpenNewSchedule: () => void;
  onAddLocation: () => void;
  onAddRecurringTemplate: () => void;
  onPublishLocation: (locationId: string) => void;
  onUnpublishLocation: (locationId: string) => void;
  onDeleteLocationSchedules: (locationId: string) => void;
  onApplyBulkAssignments: (rows: any[]) => Promise<boolean>;
  onApplyMonthlyPlan: (input: MonthlyPlanApplyInput) => Promise<boolean>;
  onEditSchedule: (schedule: ScheduleView) => void;
  onPublishSchedule: (schedule: ScheduleView) => void;
  onDeleteSchedule: (schedule: ScheduleView) => void;
  onSwapAssignments: (firstAssignmentId:string,secondAssignmentId:string)=>Promise<boolean>;
  onGenerate: (date: string, weeks: number, templateIds: string[], mode: "add" | "replace") => void;
  onAddTemplate: (locationId: string, day: number, name: string, start: string, end: string) => Promise<void>;
  onDeleteTemplate: (template: any) => Promise<void>;
  onExportCsv: () => void;
  onExportScheduleHistory: () => void;
  onSubmitServingRequest: (schedule: ScheduleView, kind: "replacement" | "swap") => void;
  onOpenRequests: (requestId?: string) => void;
};

export default function ScheduleWorkspace({
  workspace, isAdmin, schedules, requests, servants, availability, preferences,
  scheduleGenerationErrors, locations, templates, loading, myServant, aiWorkerUrl, aiAccessToken, onOpenNewSchedule,
  onAddLocation, onAddRecurringTemplate, onPublishLocation, onUnpublishLocation,
  onDeleteLocationSchedules, onApplyBulkAssignments, onApplyMonthlyPlan, onEditSchedule,
  onPublishSchedule, onDeleteSchedule, onSwapAssignments, onGenerate, onAddTemplate,
  onDeleteTemplate, onExportCsv, onExportScheduleHistory,
  onSubmitServingRequest, onOpenRequests
}: ScheduleWorkspaceProps) {
  const {
    adminScheduleView, setAdminScheduleView,
    calendarView, setCalendarView,
    personFilter, setPersonFilter,
    locationFilter, setLocationFilter,
    serviceFilter, setServiceFilter,
    fromDate, setFromDate,
    toDate, setToDate,
    myPublishedSchedules, currentJakartaDate, nextMySchedule, myUpcomingSchedules,
    dailyGroups, calendarSections
  } = workspace;
  const [selectedWeekKey, setSelectedWeekKey] = useState("");
  const [selectedMonthKey, setSelectedMonthKey] = useState("");
  const [publishedChurch, setPublishedChurch] = useState("");
  const [publishedFilterOpen,setPublishedFilterOpen] = useState(false);
  const hasPublishedFilters = Boolean(personFilter || locationFilter || serviceFilter || fromDate || toDate);
  const publishedWeeks = [...new Set(dailyGroups.map(group => {
    const date = new Date(group.date+"T12:00:00Z");
    date.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));
    return date.toISOString().slice(0,10);
  }))].map(key => {
    const end = new Date(key+"T12:00:00Z"); end.setUTCDate(end.getUTCDate()+6);
    return {key, end:end.toISOString().slice(0,10), groups:dailyGroups.filter(group=>group.date>=key&&group.date<=end.toISOString().slice(0,10))};
  });
  const months = [...new Set(dailyGroups.map(group=>group.date.slice(0,7)))];
  const monthIndex = Math.max(0,months.indexOf(selectedMonthKey));
  const month = months[monthIndex];
  const monthWeeks = publishedWeeks.filter(week=>month&&week.key.slice(0,7)<=month&&week.end.slice(0,7)>=month);
  const selectedWeek = monthWeeks.find(week=>week.key===selectedWeekKey)??monthWeeks.find(week=>week.key<=currentJakartaDate&&week.end>=currentJakartaDate)??monthWeeks[0];
  const weekRange = (key: string) => {
    const start = new Date(`${key}T12:00:00Z`);
    const end = new Date(start); end.setUTCDate(start.getUTCDate() + 6);
    const monthLabel = (date: Date) => date.toLocaleDateString("en-GB", {month:"short",timeZone:"UTC"});
    const full = (date: Date) => date.toLocaleDateString("en-GB", {day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
    return {days:`${start.getUTCDate()}–${end.getUTCDate()}`, months:start.getUTCMonth()===end.getUTCMonth()?monthLabel(start):`${monthLabel(start)}–${monthLabel(end)}`, label:`${full(start)} to ${full(end)}`};
  };
  const clearFilters = () => {
    setPersonFilter("");
    setLocationFilter("");
    setServiceFilter("");
    setFromDate("");
    setToDate("");
  };

  return (
    <Suspense fallback={<div className="workspace-loading"><span className="spinner" aria-hidden="true"/>Loading schedule tools…</div>}>
    <>
      {!isAdmin && <MyScheduleSummary publishedSchedules={myPublishedSchedules} currentJakartaDate={currentJakartaDate} upcoming={nextMySchedule} servantId={myServant?.id ?? ""}/>}
      {!isAdmin && <MyUpcomingAssignments items={myUpcomingSchedules} servantId={myServant?.id ?? ""} onRequest={onSubmitServingRequest}/>}
      {isAdmin ? (
        <>
          <div className="toolbar schedule-page-heading"><div><h2>Schedule management</h2><p className="subtle">Manage coverage, servant assignments and service calendars across all church locations.</p></div></div>
          <div className="schedule-workspace-tabs" role="tablist" aria-label="Schedule workspace">
            <button type="button" role="tab" aria-selected={adminScheduleView === "overview"} className={adminScheduleView === "overview" ? "selected" : ""} onClick={() => setAdminScheduleView("overview")}><BarChart3 size={16}/> Overview</button>
            <button type="button" role="tab" aria-selected={adminScheduleView === "assignments"} className={adminScheduleView === "assignments" ? "selected" : ""} onClick={() => setAdminScheduleView("assignments")}><Users size={16}/> Build schedule</button>
            <button type="button" role="tab" aria-selected={adminScheduleView === "setup"} className={adminScheduleView === "setup" ? "selected" : ""} onClick={() => setAdminScheduleView("setup")}><ChapelIcon size={20}/> Service setup</button>
            <button type="button" role="tab" aria-selected={adminScheduleView === "calendar"} className={adminScheduleView === "calendar" ? "selected" : ""} onClick={() => setAdminScheduleView("calendar")}><CalendarDays size={16}/> View calendar</button>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <m.div key={adminScheduleView} className="schedule-tab-panel-motion" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -3 }} transition={GMS_MOTION_TRANSITION}>
          {adminScheduleView === "overview" && <section className="schedule-workspace-panel" role="tabpanel" aria-label="Schedule overview">
            <AssignmentOverview schedules={schedules} requests={requests} servants={servants} availability={availability} preferences={preferences} onOpenRequests={onOpenRequests}/>
          </section>}
          {adminScheduleView === "assignments" && <section className="schedule-workspace-panel" role="tabpanel" aria-label="Assignment management">
            <div className="toolbar assignment-workspace-heading">
              <div><h2>Build schedule</h2><p className="subtle">Generate and review the monthly serving plan. Add special and one-off services directly in the Monthly Smart Scheduler below.</p></div>
            </div>
            <MonthlySmartScheduler locations={locations} templates={templates} schedules={schedules} servants={servants} availability={availability} preferences={preferences} requests={requests} inputErrors={scheduleGenerationErrors} aiWorkerUrl={aiWorkerUrl} aiAccessToken={aiAccessToken} onApplyPlan={onApplyMonthlyPlan}/>
            <details className="assignment-tools-section assignment-tools-manual">
              <summary className="assignment-tools-summary" aria-label="Expand or collapse manual assignment tools">
                <div>
                  <h2>Manual assignment</h2>
                  <p>Bulk Assignment Center · Edit multiple services, copy previous assignments and generate recurring weekend slots.</p>
                </div>
                <ChevronDown size={20} aria-hidden="true"/>
              </summary>
              <div className="assignment-tools-content">
                <BulkAssignmentCenter schedules={schedules} servants={servants} availability={availability} preferences={preferences} requests={requests} disabled={loading} onApply={onApplyBulkAssignments} onEditSchedule={onEditSchedule} onPublishSchedule={onPublishSchedule} onDeleteSchedule={onDeleteSchedule} onSwapAssignments={onSwapAssignments}/>

              </div>
            </details>
          </section>}
          {adminScheduleView === "setup" && <section className="schedule-workspace-panel" role="tabpanel" aria-label="Service setup">
            <div className="toolbar assignment-workspace-heading">
              <div><h2>Service setup</h2><p className="subtle">Create one-off services, configure recurring templates and generate weekend slots.</p></div>
              <div className="toolbar-actions assignment-management-actions">
                <button className="btn primary" onClick={onOpenNewSchedule}><Plus size={16}/> Add special service</button>
                <button className="btn secondary" onClick={onAddLocation}><Plus size={16}/> Add church</button>
                <button className="btn secondary" onClick={onAddRecurringTemplate}><Plus size={16}/> Add recurring service</button>
              </div>
            </div>
            <details className="assignment-tools-section church-wide-actions">
              <summary className="assignment-tools-summary"><div><h2>Church-wide actions</h2><p>Publish, unpublish or permanently delete schedules for one church or all church locations.</p></div><ChevronDown size={20} aria-hidden="true"/></summary>
              <div className="assignment-tools-content"><ChurchBulkActions locations={locations} disabled={loading} onPublish={onPublishLocation} onUnpublish={onUnpublishLocation} onDelete={onDeleteLocationSchedules}/></div>
            </details>
            <details className="assignment-tools-section assignment-tools-manual">
              <summary className="assignment-tools-summary"><div><h2>Recurring service templates</h2><p>Manage each church's weekly services and generate recurring weekend slots.</p></div><ChevronDown size={20} aria-hidden="true"/></summary>
              <div className="assignment-tools-content"><GeneratePanel templates={templates} locations={locations} onGenerate={onGenerate} onAddTemplate={onAddTemplate} onDeleteTemplate={onDeleteTemplate}/></div>
            </details>
          </section>}
          {adminScheduleView === "calendar" && <section className="schedule-workspace-panel" role="tabpanel" aria-label="Schedule calendar">
            <div className="toolbar calendar-workspace-heading">
              <div><h2>Schedule calendar</h2><p className="subtle">Browse the daily schedule by church. Use Assignments to edit, publish or remove individual services.</p></div>
              <div className="toolbar-actions">
                <button className="btn secondary" onClick={onExportCsv}><Download size={16}/> Export</button>
                <button className="btn secondary" onClick={() => void onExportScheduleHistory()}><Download size={16}/> History CSV</button>
              </div>
            </div>
            <div className="calendar-switch"><span>Calendar grouping</span><button className={calendarView === "week" ? "selected" : ""} onClick={() => setCalendarView("week")}>Weekly</button><button className={calendarView === "month" ? "selected" : ""} onClick={() => setCalendarView("month")}>Monthly</button></div>
            <details className="filter-panel filter-panel-collapsible">
              <summary className="filter-title"><span><Search size={17}/> <b>Filter schedule</b></span><ChevronDown size={18}/></summary>
              <div className="filters">
                <label className="search-field"><span>Servant name · any role</span><input value={personFilter} onChange={event => setPersonFilter(event.target.value)} placeholder="Search servant name"/></label>
                <label><span>Church location</span><select value={locationFilter} onChange={event => setLocationFilter(event.target.value)}><option value="">All locations</option>{locations.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
                <label><span>Service</span><select value={serviceFilter} onChange={event => setServiceFilter(event.target.value)}><option value="">All services</option>{[...new Set(schedules.map(schedule => schedule.service_name))].sort().map(name => <option key={name}>{name}</option>)}</select></label>
                <label><span>From</span><input type="date" value={fromDate} onChange={event => setFromDate(event.target.value)}/></label>
                <label><span>To</span><input type="date" value={toDate} onChange={event => setToDate(event.target.value)}/></label>
              </div>
              <button className="clear-btn" onClick={clearFilters}>Clear all filters</button>
            </details>
            <details className="collapsible-panel">
              <summary><span><b>{calendarView === "week" ? "Weekly calendar" : "Monthly calendar"} · Daily overview</b><small>{dailyGroups.length} days · summary by church location</small></span><ChevronDown size={20}/></summary>
              {calendarSections.length > 0 ? calendarSections.map((section,index) => calendarView==="week" ? <details className="calendar-period-accordion" key={section.key} open={index===0}><summary><b>{section.label}</b><small>{section.groups.length} days · {section.groups.reduce((total,group)=>total+group.items.length,0)} services</small><ChevronDown size={18}/></summary><div className="daily-overview"><MonthlyChurchOverview groups={section.groups} isAdmin={isAdmin}/></div></details> : <section className="calendar-period" key={section.key}><h3>{section.label}</h3><div className="daily-overview"><MonthlyChurchOverview groups={section.groups} isAdmin={isAdmin}/></div></section>) : <div className="empty-state"><b>No published schedules match these filters.</b><p>Draft and unpublished schedules remain available in Assignment management.</p></div>}
            </details>
          </section>}
            </m.div>
          </AnimatePresence>
        </>
      ) : (
        <>
          <section className="published-calendar" aria-label="Published calendar">
          <div className="published-toolbar"><h2>Published schedules</h2><div className="published-toolbar-actions"><button type="button" className="btn secondary published-icon-action" aria-label={hasPublishedFilters?"Filter schedule, filters active":"Filter schedule"} title="Filter schedule" aria-expanded={publishedFilterOpen} aria-controls="published-filter-fields" onClick={()=>setPublishedFilterOpen(open=>!open)}><Filter size={18} aria-hidden="true"/>{hasPublishedFilters&&<span className="published-filter-indicator" aria-hidden="true"/>}</button><button type="button" className="btn secondary published-icon-action" aria-label="Export schedule" title="Export schedule" onClick={onExportCsv}><Download size={18} aria-hidden="true"/></button></div></div>
          <div className="published-filter" id="published-filter-fields" hidden={!publishedFilterOpen}>
            <div className="published-filter-fields">
              <label className="search-field"><span>Servant name</span><input value={personFilter} onChange={event => setPersonFilter(event.target.value)} placeholder="Search across all roles"/></label>
              <label><span>Church location</span><select value={locationFilter} onChange={event => setLocationFilter(event.target.value)}><option value="">All locations</option>{locations.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
              <label><span>Service</span><select value={serviceFilter} onChange={event => setServiceFilter(event.target.value)}><option value="">All services</option>{[...new Set(schedules.map(schedule => schedule.service_name))].sort().map(name => <option key={name}>{name}</option>)}</select></label>
            <label><span>From</span><span className="published-date-control" data-empty={!fromDate}><span className="published-date-placeholder" aria-hidden="true">Any date</span><input type="date" value={fromDate} onChange={event => setFromDate(event.target.value)}/></span></label>
                <label><span>To</span><span className="published-date-control" data-empty={!toDate}><span className="published-date-placeholder" aria-hidden="true">Any date</span><input type="date" value={toDate} onChange={event => setToDate(event.target.value)}/></span></label>
              </div>
              <div className="published-filter-actions"><span>{hasPublishedFilters?"Filters active":"No active filters"}</span><button type="button" className="btn secondary" disabled={!hasPublishedFilters} onClick={clearFilters}>Reset filters</button><button type="button" className="btn secondary" onClick={()=>setPublishedFilterOpen(false)}>Done</button></div>
            </div>
          <div className="published-week-heading">
            <button type="button" className="btn secondary" aria-label="Previous month" disabled={monthIndex===0} onClick={()=>setSelectedMonthKey(months[monthIndex-1])}><ChevronLeft size={18}/></button>
            <h3>{month && new Date(month+"-01T12:00:00Z").toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"})}</h3>
            <button type="button" className="btn secondary" aria-label="Next month" disabled={monthIndex>=months.length-1} onClick={()=>setSelectedMonthKey(months[monthIndex+1])}><ChevronRight size={18}/></button>
          </div>
              {monthWeeks.length === 0 ? <div className="empty-state"><b>No published schedules match these filters.</b><p>Try clearing or adjusting the filters.</p></div> : <>
                <div className="published-week-selector" role="group" aria-label="Select week" style={{gridTemplateColumns:`repeat(${monthWeeks.length},minmax(0,1fr))`}}>
                  {monthWeeks.map(section=><button type="button" className="btn secondary published-week-choice" key={section.key} aria-pressed={section.key===selectedWeek?.key} aria-label={weekRange(section.key).label} onClick={()=>setSelectedWeekKey(section.key)}><b>{weekRange(section.key).days}</b><small>{weekRange(section.key).months}</small></button>)}
                </div>
                {selectedWeek && <p className="published-week-count" aria-live="polite">{selectedWeek.groups.reduce((total,group)=>total+group.items.length,0)} {hasPublishedFilters?"matching services":"services"} this week</p>}
                {selectedWeek && <div className="daily-overview"><MonthlyChurchOverview groups={selectedWeek.groups} churchLocations={locations} isAdmin={false} preferredLocationId={publishedChurch} onLocationChange={setPublishedChurch}/></div>}
              </>}
            </section>
        </>
      )}
    </>
    </Suspense>
  );
}
