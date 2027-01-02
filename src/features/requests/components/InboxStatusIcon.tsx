import { CheckCircle2, Clock, XCircle } from "lucide-react";

export default function InboxStatusIcon({ state }: { state: "approved" | "declined" | "pending" }) {
  const Icon = state === "approved" ? CheckCircle2 : state === "declined" ? XCircle : Clock;
  return <Icon size={16} strokeWidth={1.75} aria-hidden="true" className="inbox-status-icon" />;
}
