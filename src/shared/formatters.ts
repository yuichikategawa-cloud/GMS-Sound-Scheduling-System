/** Shared, side-effect-free formatting and display helpers. */
export function localDateKey(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const today = () => localDateKey(new Date());

/** Current calendar date in the timezone used by service and deadline rules. */
export const todayInJakarta = (now = new Date()): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const current = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${current.year}-${current.month}-${current.day}`;
};


/** Swap and replacement requests are accepted through the end of D-3 in Asia/Jakarta. */
export function isServingRequestWithinCutoff(serviceDate: string, now = new Date()): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(serviceDate);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dateCheck = new Date(0);
  dateCheck.setUTCFullYear(year, month - 1, day);
  dateCheck.setUTCHours(0, 0, 0, 0);
  if (dateCheck.toISOString().slice(0, 10) !== serviceDate) return false;

  const today = todayInJakarta(now);
  const todayMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!todayMatch) return false;
  const todayUtc = Date.UTC(Number(todayMatch[1]), Number(todayMatch[2]) - 1, Number(todayMatch[3]));
  const serviceUtc = Date.UTC(year, month - 1, day);
  const calendarDaysUntilService = Math.round((serviceUtc - todayUtc) / 86_400_000);
  return calendarDaysUntilService >= 3;
}

/** Returns the calendar date of the D-3 request deadline, independent of device timezone. */
export function servingRequestDeadlineDate(serviceDate: string): string {
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(serviceDate);
  if (!match) return serviceDate;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  if (date.toISOString().slice(0, 10) !== serviceDate) return serviceDate;
  date.setUTCDate(date.getUTCDate() - 3);
  return date.toISOString().slice(0, 10);
}

/** Backwards-compatible alias for existing swap-specific callers and tests. */
export const isSwapRequestWithinCutoff = isServingRequestWithinCutoff;

/** True only while a service's Asia/Jakarta start time is still in the future. */
export function isScheduleUpcoming(serviceDate: string, startTime: string, now = new Date()): boolean {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(serviceDate);
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(startTime);
  if (!dateMatch || !timeMatch) return false;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = Number(timeMatch[3] ?? 0);
  if (month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 59) return false;

  const dateCheck = new Date(0);
  dateCheck.setUTCFullYear(year, month - 1, day);
  dateCheck.setUTCHours(0, 0, 0, 0);
  if (dateCheck.toISOString().slice(0, 10) !== serviceDate) return false;

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const current = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const nowWallTime = Date.UTC(Number(current.year), Number(current.month) - 1,
    Number(current.day), Number(current.hour), Number(current.minute), Number(current.second));
  const serviceWallTime = Date.UTC(year, month - 1, day, hour, minute, second);
  return serviceWallTime > nowWallTime;
}

/** Display dates consistently as "Fri, Nov 20, 2026" across the application. */
export const fmtDate = (value: string): string => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;

  const date = new Date(`${value}T12:00:00`);
  if (!Number.isFinite(date.getTime()) || localDateKey(date) !== value) return value;

  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

/** Display a timestamp with the shared date format and browser-local time. */
export const fmtDateTime = (value: string): string => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return `${fmtDate(localDateKey(date))} · ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
};

export const shortTime = (t: string) => t?.slice(0, 5) ?? "";

export const dayNameForTemplate = (d: number) =>
  Number(d) === 6 ? "Saturday" : "Sunday";

export const errorText = (e: unknown): string => {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object") {
    const value = e as Record<string, unknown>;
    const parts = [value.message, value.details, value.hint, value.code]
      .filter((part): part is string => typeof part === "string" && part.trim().length > 0);
    if (parts.length) return parts.join(" · ");
    try {
      return JSON.stringify(e);
    } catch {
      return "An unknown error occurred.";
    }
  }
  return String(e);
};

export const displayList = (v: unknown): string => {
  if (Array.isArray(v)) return v.filter(Boolean).join(", ");
  if (typeof v === "string") {
    try {
      const parsed = JSON.parse(v);
      if (Array.isArray(parsed)) return parsed.filter(Boolean).join(", ");
    } catch {
      // Keep the original text when it is not JSON.
    }
    return v;
  }
  return "";
};
