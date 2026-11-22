export function MonthlyAiUsageAllowanceNote({
  dailyNeurons,
  providerStatus,
  workersRequests,
  workersRequestsStatus,
  observabilityEvents,
  observabilityEventsStatus,
  limits,
}: {
  dailyNeurons: number | null;
  providerStatus: string;
  workersRequests: number | null;
  workersRequestsStatus: string;
  observabilityEvents: number | null;
  observabilityEventsStatus: string;
  limits: {
    workersRequestsDaily: number;
    workersRequestsDailySafety: number;
    workersObservabilityEventsDaily: number;
    workersAiNeuronsDaily: number;
    workersAiNeuronsDailySafety: number;
  };
}) {
  const statusText = (status: string) => ({
    available: "Reported by Cloudflare.",
    estimated: "Cloudflare adaptive analytics estimate; sampling may apply.",
    not_configured: "Cloudflare account credentials are not configured.",
    permission_denied: "The API token does not have the required permission.",
    metric_not_returned: "Cloudflare did not return this metric.",
    logs_not_available: "Workers Observability data is not available for this account or Worker.",
    provider_unavailable: "Cloudflare's usage service is temporarily unavailable.",
  }[status] ?? status.replace(/_/g, " "));

  const metricValue = (value: number | null, status: string, limit: number) =>
    value === null ? `— / ${limit.toLocaleString()}` :
      `${status === "estimated" ? "≈" : ""}${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} / ${limit.toLocaleString()}`;

  return (
    <div className="monthly-smart-ai-allowance" aria-label="Cloudflare daily usage and GMS safety ceilings">
      <div className="monthly-smart-ai-allowance-card is-neurons">
        <span>Workers AI Neurons today</span>
        <strong>{metricValue(dailyNeurons, providerStatus, limits.workersAiNeuronsDailySafety)}</strong>
        <p>GMS safety ceiling: {limits.workersAiNeuronsDailySafety.toLocaleString()} Neurons/day (75% of Cloudflare's {limits.workersAiNeuronsDaily.toLocaleString()} Free allowance).</p>
        <small>{statusText(providerStatus)} Neurons measure GPU compute, not tokens.</small>
      </div>
      <div className="monthly-smart-ai-allowance-card">
        <span>Workers requests today</span>
        <strong>{metricValue(workersRequests, workersRequestsStatus, limits.workersRequestsDailySafety)}</strong>
        <p>GMS safety ceiling: {limits.workersRequestsDailySafety.toLocaleString()} requests/day (75% of Cloudflare's {limits.workersRequestsDaily.toLocaleString()} Free account allowance).</p>
        <small>{statusText(workersRequestsStatus)} Counts are account-wide across Cloudflare Workers.</small>
      </div>
      <div className="monthly-smart-ai-allowance-card">
        <span>Observability events today</span>
        <strong>{metricValue(observabilityEvents, observabilityEventsStatus, limits.workersObservabilityEventsDaily)}</strong>
        <p>Cloudflare Workers Logs allowance: {limits.workersObservabilityEventsDaily.toLocaleString()} events/day.</p>
        <small>{statusText(observabilityEventsStatus)} Counts include only Workers with invocation logging enabled.</small>
      </div>
    </div>
  );
}

