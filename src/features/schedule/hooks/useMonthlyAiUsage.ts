import { useEffect, useRef, useState } from "react";
import { resolveAiWorkerEndpoint } from "../services/aiSchedulingAssistant";

export type MonthlyAiUsageReport = {
  month: string;
  global: { modelCalls: number; requests: number; cacheHits: number; pendingCalls: number };
  admins: Array<{ admin: string; modelCalls: number; requests: number; cacheHits: number }>;
  limits: {
    workersRequestsDaily: number;
    workersRequestsDailySafety: number;
    workersObservabilityEventsDaily: number;
    workersAiNeuronsDaily: number;
    workersAiNeuronsDailySafety: number;
  };
  providerDailyNeurons: number | null;
  providerUsageDate: string | null;
  providerUsageStatus: string;
  workersRequestsToday: number | null;
  workersRequestsStatus: string;
  observabilityEventsToday: number | null;
  observabilityEventsStatus: string;
  refreshedAt: string;
};

type MonthlyAiUsagePayload = MonthlyAiUsageReport & {
  error?: string;
  retryAfterSeconds?: number;
};

/** Owns the read-only Cloudflare usage request, its cooldown, and refresh state. */
export function useMonthlyAiUsage(aiWorkerUrl?: string, aiAccessToken?: string) {
  const [aiUsage, setAiUsage] = useState<MonthlyAiUsageReport | null>(null);
  const [aiUsageError, setAiUsageError] = useState("");
  const [aiUsageBusy, setAiUsageBusy] = useState(false);
  const [aiUsageCooldown, setAiUsageCooldown] = useState(0);
  const aiUsageCooldownUntil = useRef(0);

  async function loadAiUsage() {
    if (!aiWorkerUrl || !aiAccessToken || aiUsageBusy || Date.now() < aiUsageCooldownUntil.current) return;
    setAiUsageBusy(true);
    aiUsageCooldownUntil.current = Date.now() + 60_000;
    setAiUsageCooldown(60);
    setAiUsageError("");
    try {
      const response = await fetch(resolveAiWorkerEndpoint(aiWorkerUrl), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${aiAccessToken}` },
        body: JSON.stringify({ kind: "usage_report", month: new Date().toISOString().slice(0, 7) }),
      });
      const payload = await response.json() as MonthlyAiUsagePayload;
      if (response.status === 429) {
        const retry = Number(payload?.retryAfterSeconds ?? 60);
        aiUsageCooldownUntil.current = Date.now() + Math.max(1, retry) * 1000;
        setAiUsageCooldown(Math.max(1, retry));
        throw new Error("Please wait before refreshing usage again.");
      }
      if (!response.ok || !payload?.global || !payload.limits) {
        throw new Error(payload?.error || "Usage report unavailable.");
      }
      aiUsageCooldownUntil.current = Date.now() + 60_000;
      setAiUsageCooldown(60);
      setAiUsage(payload);
    } catch (usageError) {
      setAiUsageError(usageError instanceof Error ? usageError.message : "Usage report unavailable.");
    } finally {
      setAiUsageBusy(false);
    }
  }

  useEffect(() => {
    if (aiUsageCooldown <= 0) return;
    const timer = window.setTimeout(() => setAiUsageCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [aiUsageCooldown]);

  return { aiUsage, aiUsageError, aiUsageBusy, aiUsageCooldown, loadAiUsage };
}
