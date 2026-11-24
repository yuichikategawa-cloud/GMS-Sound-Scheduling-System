/// <reference lib="deno.ns" />

import {
  createDashboardLoadController,
} from "../../src/app/services/dashboardLoadController.ts";
import type { DashboardData } from "../../src/app/services/dashboardData.ts";

function assertEqual(actual: unknown, expected: unknown, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      message + "\nExpected: " + JSON.stringify(expected) + "\nActual: " + JSON.stringify(actual),
    );
  }
}

function deferred<Value>() {
  let resolve!: (value: Value) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<Value>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function dashboard(optionalErrors: string[] = []): DashboardData {
  return { optionalErrors } as DashboardData;
}

Deno.test("dashboard load controller preserves loading, message, warning, and hydration order", async () => {
  const events: string[] = [];
  const expected = dashboard(["Notifications could not be loaded."]);
  const controller = createDashboardLoadController({
    load: async userId => {
      events.push("load:" + userId);
      return expected;
    },
    hydrate: data => events.push(data === expected ? "hydrate" : "hydrate:unexpected"),
    setLoading: value => events.push("loading:" + value),
    clearMessage: () => events.push("clear-message"),
    setError: error => events.push("error:" + String(error)),
    reportOptionalErrors: errors => events.push("optional:" + errors.join("|")),
  });

  await controller.load("user-1");

  assertEqual(events, [
    "loading:true",
    "clear-message",
    "load:user-1",
    "optional:Notifications could not be loaded.",
    "hydrate",
    "loading:false",
  ], "A current successful load must preserve the established feedback and hydration sequence.");
});

Deno.test("dashboard load controller coalesces concurrent refreshes for the same user", async () => {
  const pending = deferred<DashboardData>();
  const events: string[] = [];
  let loadCount = 0;
  const controller = createDashboardLoadController({
    load: () => {
      loadCount += 1;
      return pending.promise;
    },
    hydrate: data => events.push(data.optionalErrors.length === 0 ? "hydrate" : "hydrate:unexpected"),
    setLoading: value => events.push("loading:" + value),
    clearMessage: () => events.push("clear-message"),
    setError: error => events.push("error:" + String(error)),
    reportOptionalErrors: () => events.push("optional"),
  });

  const first = controller.load("user-1");
  const duplicate = controller.load("user-1");
  assertEqual(first === duplicate, true,
    "Concurrent requests for the same authenticated user should share one in-flight promise.");

  await Promise.resolve();
  assertEqual(loadCount, 1, "Same-user refresh triggers must issue only one dashboard read.");

  pending.resolve(dashboard());
  await Promise.all([first, duplicate]);

  assertEqual(events, [
    "loading:true",
    "clear-message",
    "hydrate",
    "loading:false",
  ], "A coalesced request must hydrate once and own one loading lifecycle.");
});

Deno.test("dashboard load controller permits a new request after invalidation for the same user", async () => {
  const oldRequest = deferred<DashboardData>();
  const newRequest = deferred<DashboardData>();
  const pending = [oldRequest, newRequest];
  const hydrated: DashboardData[] = [];
  let loadCount = 0;
  const loading: boolean[] = [];
  const controller = createDashboardLoadController({
    load: () => {
      loadCount += 1;
      return pending.shift()!.promise;
    },
    hydrate: data => hydrated.push(data),
    setLoading: value => loading.push(value),
    clearMessage: () => undefined,
    setError: () => undefined,
    reportOptionalErrors: () => undefined,
  });

  const staleLoad = controller.load("user-1");
  controller.invalidate();
  const currentLoad = controller.load("user-1");

  await Promise.resolve();
  assertEqual(loadCount, 2,
    "Invalidation must release the single-flight key so a fresh session load can start.");

  const staleData = dashboard();
  oldRequest.resolve(staleData);
  await staleLoad;
  assertEqual(hydrated, [], "An invalidated same-user response must never hydrate shared state.");

  const currentData = dashboard();
  newRequest.resolve(currentData);
  await currentLoad;
  assertEqual(hydrated, [currentData], "The fresh request must hydrate after invalidation.");
  assertEqual(loading, [true, false, true, false],
    "Invalidation and the replacement request must preserve loading ownership.");
});

Deno.test("dashboard load controller ignores a stale completion after sign-out invalidation", async () => {
  const pending = deferred<DashboardData>();
  const events: string[] = [];
  const controller = createDashboardLoadController({
    load: () => pending.promise,
    hydrate: () => events.push("hydrate"),
    setLoading: value => events.push("loading:" + value),
    clearMessage: () => events.push("clear-message"),
    setError: error => events.push("error:" + String(error)),
    reportOptionalErrors: () => events.push("optional"),
  });

  const inFlight = controller.load("old-user");
  controller.invalidate();
  pending.resolve(dashboard(["stale optional failure"]));
  await inFlight;

  assertEqual(events, [
    "loading:true",
    "clear-message",
    "loading:false",
  ], "An invalidated request must not hydrate, report warnings, or overwrite messages.");
});

Deno.test("dashboard load controller lets only the newest different-user request update state", async () => {
  const first = deferred<DashboardData>();
  const second = deferred<DashboardData>();
  const pending = [first, second];
  const hydrated: DashboardData[] = [];
  const loading: boolean[] = [];
  const controller = createDashboardLoadController({
    load: () => pending.shift()!.promise,
    hydrate: data => hydrated.push(data),
    setLoading: value => loading.push(value),
    clearMessage: () => undefined,
    setError: () => undefined,
    reportOptionalErrors: () => undefined,
  });

  const firstLoad = controller.load("user-1");
  const secondLoad = controller.load("user-2");
  const staleData = dashboard();
  await Promise.resolve();
  first.resolve(staleData);
  await firstLoad;

  assertEqual(hydrated, [], "An older different-user response must not hydrate shared state.");
  assertEqual(loading, [true, true], "The older request must not clear loading while a newer request is active.");

  const currentData = dashboard();
  second.resolve(currentData);
  await secondLoad;

  assertEqual(hydrated, [currentData], "Only the latest user request may hydrate dashboard data.");
  assertEqual(loading, [true, true, false], "The current request must own the final loading transition.");
});

Deno.test("dashboard load controller reports the current request error and releases loading", async () => {
  const failure = new Error("Dashboard unavailable.");
  const events: string[] = [];
  const controller = createDashboardLoadController({
    load: async () => {
      throw failure;
    },
    hydrate: () => events.push("hydrate"),
    setLoading: value => events.push("loading:" + value),
    clearMessage: () => events.push("clear-message"),
    setError: error => events.push(error === failure ? "error:expected" : "error:unexpected"),
    reportOptionalErrors: () => events.push("optional"),
  });

  await controller.load("user-1");

  assertEqual(events, [
    "loading:true",
    "clear-message",
    "error:expected",
    "loading:false",
  ], "A current failure must surface its message and always release loading.");
});
