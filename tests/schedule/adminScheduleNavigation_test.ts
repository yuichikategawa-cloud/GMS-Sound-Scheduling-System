/// <reference lib="deno.ns" />
const workspace = await Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.tsx", import.meta.url));
const hook = await Deno.readTextFile(new URL("../../src/features/schedule/hooks/useScheduleWorkspace.ts", import.meta.url));
Deno.test("admin Schedule defaults to Calendar and separates views from tasks", () => {
  if (!hook.includes('useState<AdminScheduleView>("calendar")')) throw new Error("Calendar must be the default");
  const views = workspace.match(/aria-pressed=\{adminScheduleView === "(calendar|overview)"\}/g);
  if (views?.length !== 2) throw new Error("Expected two primary views");
  if (!workspace.includes("Back to schedule") || !workspace.includes('className="schedule-admin-actions"')) throw new Error("Missing contextual task navigation");
});

Deno.test("admin tasks return to the originating primary view", () => {
  if (!workspace.includes('setReturnView(adminScheduleView === "overview" ? "overview" : "calendar")')) throw new Error("Task must remember origin");
  if (!workspace.includes("setAdminScheduleView(returnView)")) throw new Error("Back must restore origin");
});
