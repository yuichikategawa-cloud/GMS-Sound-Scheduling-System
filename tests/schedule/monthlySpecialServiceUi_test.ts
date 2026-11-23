/// <reference lib="deno.ns" />

function assertIncludes(source: string, expected: string, message: string): void {
  if (!source.includes(expected)) {
    throw new Error(message + "\nMissing source fragment: " + expected);
  }
}

Deno.test("Monthly Smart Scheduler keeps the one-off special-service UI connected to generation", async () => {
  const source = await Deno.readTextFile(
    "src/features/schedule/components/MonthlySmartScheduler.tsx",
  );

  assertIncludes(source, 'const [specialServices, setSpecialServices] = useState<MonthlySpecialServiceInput[]>([])',
    "The planner must retain a typed collection of pending special services.");
  assertIncludes(source, "Add one-off / special service",
    "The one-off service editor must remain visible in the monthly planner.");
  assertIncludes(source, "Single service",
    "Admins must be able to add one custom service.");
  assertIncludes(source, "Generate full church lineup",
    "Admins must be able to copy a Saturday or Sunday church lineup.");
  assertIncludes(source, "const addSpecialService = () =>",
    "The editor must have an explicit add action.");
  assertIncludes(source, "additionKeys.some((key) => existingKeys.has(key))",
    "The editor must reject duplicate services before adding them.");
  assertIncludes(source, 'type="date" value={specialServiceDate} min={month + "-01"} max={specialServiceDateMax}',
    "Special-service dates must be constrained to the selected planning month.");
  assertIncludes(source, "specialServices,\n      pendingRequestScheduleIds",
    "The authored one-off services must be passed into monthly slot generation.");
  assertIncludes(source, "setSpecialServices((current) => current.filter",
    "Admins must be able to remove a pending one-off service.");
  assertIncludes(source, "current.filter((service) => service.location_id !== location.id)",
    "Draft services for a deselected church must not block generation for the remaining churches.");
});
