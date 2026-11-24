import type { DashboardData } from "./dashboardData";

export interface DashboardLoadControllerDependencies {
  load(userId: string): Promise<DashboardData>;
  hydrate(data: DashboardData): void;
  setLoading(loading: boolean): void;
  clearMessage(): void;
  setError(error: unknown): void;
  reportOptionalErrors(errors: string[]): void;
}

export interface DashboardLoadController {
  load(userId: string): Promise<void>;
  invalidate(): void;
}

type ActiveDashboardRequest = {
  requestId: number;
  userId: string;
  promise: Promise<void>;
};

/**
 * Coordinates dashboard reads and shares an in-flight request for the same user.
 *
 * A newer request for another user or explicit invalidation makes older
 * completions inert, preventing stale sessions from hydrating shared state.
 * Concurrent refresh triggers for one authenticated user reuse the same
 * promise so they do not issue duplicate reads against every dashboard table.
 */
export function createDashboardLoadController(
  dependencies: DashboardLoadControllerDependencies,
): DashboardLoadController {
  let requestSequence = 0;
  let activeRequest: ActiveDashboardRequest | null = null;

  function invalidate(): void {
    requestSequence += 1;
    activeRequest = null;
    dependencies.setLoading(false);
  }

  function load(userId: string): Promise<void> {
    if (activeRequest?.userId === userId) {
      return activeRequest.promise;
    }

    const requestId = ++requestSequence;
    dependencies.setLoading(true);
    dependencies.clearMessage();

    // Defer the read by one microtask so activeRequest is installed before
    // dependencies.load can resolve or throw synchronously.
    const promise = Promise.resolve()
      .then(() => dependencies.load(userId))
      .then(
        dashboard => {
          if (requestId !== requestSequence) return;

          if (dashboard.optionalErrors.length > 0) {
            dependencies.reportOptionalErrors(dashboard.optionalErrors);
          }
          dependencies.hydrate(dashboard);
        },
        error => {
          if (requestId === requestSequence) {
            dependencies.setError(error);
          }
        },
      )
      .finally(() => {
        if (requestId !== requestSequence) return;

        if (activeRequest?.requestId === requestId) {
          activeRequest = null;
        }
        dependencies.setLoading(false);
      });

    activeRequest = { requestId, userId, promise };
    return promise;
  }

  return { load, invalidate };
}
