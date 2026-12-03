import { useEffect, useMemo, useState } from "react";
import type { ScheduleView } from "../../../types";
import { fmtDate, isScheduleUpcoming, today, todayInJakarta } from "../../../shared/formatters";

export type CalendarView = "week" | "month";
export type AdminScheduleView = "overview" | "assignments" | "setup" | "calendar";

export function useScheduleWorkspace({
  schedules,
  isAdmin,
  myServantId,
  sessionUserId
}: {
  schedules: ScheduleView[];
  isAdmin: boolean;
  myServantId?: string;
  sessionUserId?: string;
}) {
  const [calendarView, setCalendarView] = useState<CalendarView>("week");
  const [adminScheduleView, setAdminScheduleView] = useState<AdminScheduleView>("overview");
  const [personFilter, setPersonFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [serviceFilter, setServiceFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [nowTimestamp, setNowTimestamp] = useState(() => Date.now());

  // This hook is owned by the app shell and survives sign-out/sign-in. Clear
  // every schedule filter when the authenticated account or role changes so
  // one person's search cannot carry into another person's published calendar.
  useEffect(() => {
    setPersonFilter("");
    setLocationFilter("");
    setServiceFilter("");
    setFromDate("");
    setToDate("");
  }, [sessionUserId, isAdmin]);

  useEffect(() => {
    const interval = window.setInterval(() => setNowTimestamp(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);
  const now = new Date(nowTimestamp);

  const myPublishedSchedules = useMemo(
    () => myServantId
      ? schedules.filter(schedule =>
          schedule.status === "published" &&
          schedule.assignments.some(assignment => assignment.servant_id === myServantId)
        )
      : [],
    [schedules, myServantId]
  );
  const thirtyDaysAgoForMyStats = new Date(Date.now() - 30 * 86400000).toLocaleDateString("en-CA");
  const myDaysServed = new Set(
    myPublishedSchedules
      .filter(schedule => schedule.service_date >= thirtyDaysAgoForMyStats && schedule.service_date < today())
      .map(schedule => schedule.service_date)
  ).size;

  const currentJakartaDate = todayInJakarta(now);
  const currentMonthStartKey = `${currentJakartaDate.slice(0, 7)}-01`;
  const currentMonthEndDate = new Date(`${currentMonthStartKey}T00:00:00Z`);
  currentMonthEndDate.setUTCMonth(currentMonthEndDate.getUTCMonth() + 1);
  currentMonthEndDate.setUTCDate(0);
  const currentMonthEndKey = currentMonthEndDate.toISOString().slice(0, 10);
  const currentMonthUniqueServingDays = new Set(
    myPublishedSchedules
      .filter(schedule =>
        schedule.service_date >= currentMonthStartKey &&
        schedule.service_date <= currentMonthEndKey &&
        isScheduleUpcoming(schedule.service_date, schedule.start_time, now)
      )
      .map(schedule => schedule.service_date)
  ).size;
  const currentMonthLabel = new Date(`${currentMonthStartKey}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long", year: "numeric", timeZone: "UTC",
  });
  const sortedNextSchedules = [...myPublishedSchedules]
    .filter(schedule => isScheduleUpcoming(schedule.service_date, schedule.start_time, now))
    .sort((a, b) => a.service_date.localeCompare(b.service_date) || a.start_time.localeCompare(b.start_time));
  const firstUpcomingDate = sortedNextSchedules[0]?.service_date;
  const nextMySchedule = firstUpcomingDate
    ? sortedNextSchedules.filter(schedule => schedule.service_date === firstUpcomingDate)
    : [];
  const myUpcomingSchedules = [...myPublishedSchedules]
    .filter(schedule => isScheduleUpcoming(schedule.service_date, schedule.start_time, now))
    .sort((a, b) => a.service_date.localeCompare(b.service_date) || a.start_time.localeCompare(b.start_time));

  const filtered = useMemo(() => {
    const query = personFilter.trim().toLowerCase();
    return schedules.filter(schedule =>
      isScheduleUpcoming(schedule.service_date, schedule.start_time, now) &&
      schedule.status === "published" &&
      (!query || schedule.assignments.some(assignment => assignment.servant_name.toLowerCase().includes(query))) &&
      (!locationFilter || schedule.location_id === locationFilter) &&
      (!serviceFilter || schedule.service_name === serviceFilter) &&
      (!fromDate || schedule.service_date >= fromDate) &&
      (!toDate || schedule.service_date <= toDate)
    );
  }, [schedules, personFilter, locationFilter, serviceFilter, fromDate, toDate, nowTimestamp]);

  const dailyGroups = useMemo(() => {
    const groups = new Map<string, ScheduleView[]>();
    for (const item of filtered) {
      const current = groups.get(item.service_date) ?? [];
      current.push(item);
      groups.set(item.service_date, current);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, items]) => ({ date, items }));
  }, [filtered]);

  const calendarSections = useMemo(() => {
    const buckets = new Map<string, { key: string; label: string; groups: typeof dailyGroups }>();
    for (const group of dailyGroups) {
      const date = new Date(`${group.date}T12:00:00`);
      let key: string;
      let label: string;
      if (calendarView === "month") {
        key = group.date.slice(0, 7);
        label = date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      } else {
        const monday = new Date(date);
        monday.setDate(date.getDate() - ((date.getDay() + 6) % 7));
        key = monday.toLocaleDateString("en-CA");
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        label = `Week of ${fmtDate(monday.toLocaleDateString("en-CA"))} – ${fmtDate(sunday.toLocaleDateString("en-CA"))}`;
      }
      const existing = buckets.get(key) ?? { key, label, groups: [] };
      existing.groups.push(group);
      buckets.set(key, existing);
    }
    return [...buckets.values()];
  }, [dailyGroups, calendarView]);

  return {
    calendarView, setCalendarView,
    adminScheduleView, setAdminScheduleView,
    personFilter, setPersonFilter,
    locationFilter, setLocationFilter,
    serviceFilter, setServiceFilter,
    fromDate, setFromDate,
    toDate, setToDate,
    myPublishedSchedules, myDaysServed, currentMonthUniqueServingDays, currentMonthLabel, nextMySchedule,
    myUpcomingSchedules, filtered, dailyGroups, calendarSections
  };
}

export type ScheduleWorkspaceState = ReturnType<typeof useScheduleWorkspace>;
