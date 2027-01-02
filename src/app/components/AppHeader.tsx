import "./AppHeader.css";
import {
  SlidersHorizontal,
  Moon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun
} from "lucide-react";
import type { SidebarTab } from "./Sidebar";

type AppHeaderProps = {
  activeTab: SidebarTab;
  inboxUnreadCount?: number;
  isAdmin: boolean;
  pwaInstalled: boolean;
  theme: "light" | "dark";
  onInstallApp: () => void;
  onToggleTheme: () => void;
  onOpenAccessibility: () => void;
  onRefresh: () => void;
};

const PAGE_TITLES: Record<SidebarTab, string> = {
  schedule: "Schedule",
  servantInfo: "Servants",
  availability: "Availability",
  statistics: "Statistics",
  audit: "Audit log",
  profile: "My profile",
  inbox: "Inbox",
  requests: "Requests & notifications"
};

export default function AppHeader({
  activeTab,
  inboxUnreadCount,
  isAdmin,
  pwaInstalled,
  theme,
  onInstallApp,
  onToggleTheme,
  onOpenAccessibility,
  onRefresh
}: AppHeaderProps) {
  return (
    <header className="topbar">
      <div>
        <h1>{isAdmin && activeTab === "requests" ? "Inbox" : PAGE_TITLES[activeTab]}</h1>
        {!isAdmin && activeTab === "inbox" && !!inboxUnreadCount && <span className="header-inbox-unread">{inboxUnreadCount} unread</span>}
      </div>
      <div className="top-actions">
        <span className="role-tag">
          <ShieldCheck size={14} />{isAdmin ? "Admin access" : "View access"}
        </span>
        {!pwaInstalled && (
          <button className="btn secondary pwa-install-button" onClick={onInstallApp}>
            <Smartphone size={15} /> Install app
          </button>
        )}
        <button className="icon-btn display-preferences-trigger" onClick={onOpenAccessibility} aria-label="Display preferences" title="Display preferences"><SlidersHorizontal size={20} aria-hidden="true"/></button>
        <button
          className="icon-btn theme-toggle"
          onClick={onToggleTheme}
          aria-pressed={theme === "dark"}
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button className="icon-btn" onClick={onRefresh} title="Refresh" aria-label="Refresh">
          <RefreshCw size={17} />
        </button>
      </div>
    </header>
  );
}
