import { ArrowLeftRight, Bell, CalendarCheck, CalendarDays, ClipboardList, UserRoundPlus } from "lucide-react";

const icons = {
  assignment: CalendarCheck,
  swap: ArrowLeftRight,
  replacement: UserRoundPlus,
  availability: CalendarDays,
  request: ClipboardList,
  other: Bell,
};

export default function InboxKindIcon({ kind }: { kind: keyof typeof icons }) {
  const Icon = icons[kind];
  return <Icon size={20} strokeWidth={1.75} aria-hidden="true" />;
}
