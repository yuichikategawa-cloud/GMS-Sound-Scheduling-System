import AccessibilitySettings from "./app/components/AccessibilitySettings";
import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import "./App.css";
import { useBrowserLifecycle } from "./app/hooks/useBrowserLifecycle";
import {
  createInitialDashboardState,
  dashboardStateReducer,
  type DashboardState,
} from "./app/state/dashboardState";
import { X, WifiOff } from "lucide-react";
import { supabase, isSupabaseConfigured } from "./supabase";
import { useDashboardLoader } from "./app/hooks/useDashboardLoader";
import {
  loadAvailabilityRefreshData,
  loadRequestRefreshData,
  loadScheduleRefreshData,
  loadServantRefreshData,
} from "./app/services/dashboardRefresh";
import { createProfileLoadGuard } from "./app/services/profileLoadGuard";
import type { Profile, ScheduleView } from "./types";
import { errorText, today } from "./shared/formatters";
import GmsLoader from "./shared/components/GmsLoader";
import ActionDialog, { type ActionDialogState } from "./shared/components/ActionDialog";
import Sidebar from "./app/components/Sidebar";
import MobileNavigation from "./app/components/MobileNavigation";
import AppHeader from "./app/components/AppHeader";
import AppLayout from "./app/components/AppLayout";
import { lockAppScroll } from "./shared/appScrollLock";
import type { AuthMode } from "./features/auth/components/AuthScreen";



import { useAuthenticationActions } from "./features/auth/hooks/useAuthenticationActions";
import { startAuthSessionLifecycle } from "./features/auth/services/sessionLifecycle";
import { loadMemberAccountProfile } from "./features/auth/services/memberProfile";
import { useMemberProfileActions } from "./features/auth/hooks/useMemberProfileActions";



import { useAvailabilityActions } from "./features/availability/hooks/useAvailabilityActions";


import { useServantActions } from "./features/servants/hooks/useServantActions";

import { buildServantAccountCandidates, loadServantDirectoryData } from "./features/servants/services/servantDirectory";
import { loadRecentAuditLogs } from "./features/audit/services/auditData";



import { useNotificationActions } from "./features/notifications/hooks/useNotificationActions";
import { usePushNotificationActions } from "./features/notifications/hooks/usePushNotificationActions";
import { useRequestActions } from "./features/requests/hooks/useRequestActions";
import type { GroupedSwapClient } from "./features/requests/services/groupedSwapOffers";





import { useAuditActions } from "./features/audit/hooks/useAuditActions";

import { useScheduleExportActions } from "./features/schedule/hooks/useScheduleExportActions";
import { useScheduleActions } from "./features/schedule/hooks/useScheduleActions";
import { useScheduleWorkspace } from "./features/schedule/hooks/useScheduleWorkspace";





const AuthScreen = lazy(() => import("./features/auth/components/AuthScreen"));
const PasswordRecoveryScreen = lazy(() => import("./features/auth/components/PasswordRecoveryScreen"));
const SupabaseSetupScreen = lazy(() => import("./features/auth/components/SupabaseSetupScreen"));
const MemberProfilePanel = lazy(() => import("./features/auth/components/MemberProfilePanel"));
const AvailabilityWorkspace = lazy(() => import("./features/availability/components/AvailabilityWorkspace"));
const AddServantDialog = lazy(() => import("./features/servants/components/AddServantDialog"));
const PushNotificationSettings = lazy(() => import("./features/notifications/components/PushNotificationSettings"));
const ServantInformationPanel = lazy(() => import("./features/servants/components/ServantInformationPanel"));
const ServantInbox = lazy(() => import("./features/requests/components/ServantInbox"));
const RequestsPanel = lazy(() => import("./features/requests/components/RequestsPanel"));
const CoverageWorkspace = lazy(() => import("./features/coverage/components/CoverageWorkspace"));
const AuditPanel = lazy(() => import("./features/audit/components/AuditPanel"));
const StatisticsPanel = lazy(() => import("./features/statistics/components/StatisticsPanel"));
const ScheduleWorkspace = lazy(() => import("./features/schedule/components/ScheduleWorkspace"));
const ScheduleModal = lazy(async () => {
  const dialogs = await import("./features/schedule/components/ScheduleDialogs");
  return { default: dialogs.ScheduleModal };
});
const DirectSwapModal = lazy(async () => {
  const dialogs = await import("./features/schedule/components/ScheduleDialogs");
  return { default: dialogs.DirectSwapModal };
});

export default function App() {
  const groupedSwapClient = supabase as unknown as GroupedSwapClient;
  const [session,setSession] = useState<any>(null);
  const [profile,setProfile] = useState<Profile|null>(null);
  const [profileError,setProfileError] = useState("");
  const profileLoadGuard = useMemo(() => createProfileLoadGuard(), []);
  const [authLoading,setAuthLoading] = useState(true);
  const [loading,setLoading] = useState(false);
  const [message,setMessage] = useState("");
  const previousSessionUserId = useRef<string | undefined>(undefined);
  const [scheduleError,setScheduleError] = useState("");
  const [dashboardState, dispatchDashboardState] = useReducer(
    dashboardStateReducer,
    createInitialDashboardState(),
  );
  const {
    schedules,
    locations,
    servants,
    templates,
    availability,
    availabilityRules,
    servingPreferences,
    requests,
    requestReads,
    notifications,
    notificationPrefs,
    auditLogs,
    availabilityDeadline,
    scheduleGenerationErrors,
    memberProfile,
    memberDirectory,
    accountProfiles,
  } = dashboardState;
  const setNotifications: Dispatch<SetStateAction<DashboardState["notifications"]>> =
    update => dispatchDashboardState({ type: "set-notifications", update });
  const setNotificationPrefs: Dispatch<SetStateAction<DashboardState["notificationPrefs"]>> =
    update => dispatchDashboardState({ type: "set-notification-preferences", update });
  const setRequestReads: Dispatch<SetStateAction<DashboardState["requestReads"]>> =
    update => dispatchDashboardState({ type: "set-request-reads", update });
  const setAvailabilityDeadline = (value: string) =>
    dispatchDashboardState({ type: "set-availability-deadline", value });

  const [tab,setTab] = useState<"schedule"|"servantInfo"|"availability"|"statistics"|"audit"|"profile"|"inbox"|"requests">("schedule");
  const [focusedReplacementRequestId,setFocusedReplacementRequestId] = useState<string | null>(null);
  const previousTab = useRef(tab);
  const lazyTabDataState = useRef({
    auditLoadedUserId: null as string | null,
    auditRequestId: 0,
    directoryLoadedUserId: null as string | null,
    directoryRequestId: 0,
  });
  const [auditDataLoading, setAuditDataLoading] = useState(false);
  const [directoryDataLoading, setDirectoryDataLoading] = useState(false);
  const [lazyTabDataRefresh, setLazyTabDataRefresh] = useState(0);
  useEffect(() => {
    if (previousTab.current !== tab) {
      previousTab.current = tab;
      // A page-specific result should not remain visible after navigating elsewhere.
      setMessage("");
    }
  }, [tab]);

  const [swapDraft,setSwapDraft] = useState<ScheduleView|null>(null);
  const [theme,setTheme] = useState<"light"|"dark">(()=>{
    try { return window.localStorage.getItem("gms-sound-theme")==="dark"?"dark":"light"; }
    catch { return "light"; }
  });
  const [accessibilityOpen,setAccessibilityOpen] = useState(false);
  const [modal,setModal] = useState<"schedule"|"person"|null>(null);
  const [editing,setEditing] = useState<ScheduleView|null>(null);
  const [authMode,setAuthMode] = useState<AuthMode>("login");
  const [recoveryMode,setRecoveryMode] = useState(false);
  const [signupCgStatus,setSignupCgStatus] = useState("");
  const [mobileNav,setMobileNav] = useState(false);
  const [actionDialog,setActionDialog] = useState<ActionDialogState|null>(null);
  const [actionDialogInput,setActionDialogInput] = useState("");
  const actionDialogResolver = useRef<((accepted:boolean)=>void)|null>(null);
  const actionTextResolver = useRef<((value:string|null)=>void)|null>(null);

  const { loadData: loadCoreDashboard, invalidateDashboardLoad } = useDashboardLoader({
    client: supabase,
    userId: session?.user?.id,
    isAdmin: profile?.role === "admin",
    dispatchDashboardState,
    setLoading,
    setMessage,
  });

  const loadData = useCallback(async () => {
    await loadCoreDashboard();
    // Core hydration intentionally leaves deferred datasets empty. Mark both as stale
    // after every full reload; the corresponding admin tab fetches them only when opened.
    lazyTabDataState.current.auditLoadedUserId = null;
    lazyTabDataState.current.directoryLoadedUserId = null;
    setLazyTabDataRefresh(value => value + 1);
  }, [loadCoreDashboard]);

  const markSmartSchedulerStale = useCallback((reason: string) => {
    dispatchDashboardState({ type: "add-schedule-generation-error", value: reason });
  }, []);

  const refreshScheduleData = useCallback(async () => {
    if (!supabase) return;
    try {
      let nextServants = servants;
      let data = await loadScheduleRefreshData(supabase, nextServants);
      const previousLocationIds = locations.map(location => location.id).sort();
      const nextLocationIds = data.locations.map(location => location.id).sort();
      if (JSON.stringify(previousLocationIds) !== JSON.stringify(nextLocationIds)) {
        // A newly added/removed church changes the qualification matrix used by
        // Smart Scheduling. Rebuild it before applying the new Schedule views.
        const servantData = await loadServantRefreshData(supabase, data.locations, data.templatesVerified ? data.templates : undefined);
        dispatchDashboardState({
          type: "set-service-eligibility-status",
          ready: servantData.serviceEligibilityReady,
          error: servantData.serviceEligibilityError,
        });
        if (servantData.qualificationError) {
          throw new Error("Church-specific servant qualifications could not be refreshed.");
        }
        nextServants = servantData.servants;
        data = await loadScheduleRefreshData(supabase, nextServants);
        dispatchDashboardState({ type: "set-servants", value: nextServants });
        dispatchDashboardState({
          type: "set-service-eligibility-status",
          ready: servantData.serviceEligibilityReady,
          error: servantData.serviceEligibilityError,
        });
      }
      dispatchDashboardState({
        type: "set-schedule-workspace",
        locations: data.locations,
        templates: data.templates,
        schedules: data.schedules,
      });
    } catch (error) {
      markSmartSchedulerStale("Schedule data could not be refreshed after a change. Run a full dashboard refresh before using Smart Scheduling.");
      throw error;
    }
  }, [servants, locations, markSmartSchedulerStale]);

  const refreshAvailabilityData = useCallback(async () => {
    if (!supabase) return;
    try {
      const data = await loadAvailabilityRefreshData(supabase);
      // Do not replace trusted state with incomplete inputs. Block generation until
      // a full hydration can verify every scheduling dependency again.
      if (data.generationErrors.length > 0) {
        data.generationErrors.forEach(markSmartSchedulerStale);
        throw new Error(data.generationErrors.join(" "));
      }
      dispatchDashboardState({
        type: "set-availability-workspace",
        availability: data.availability,
        availabilityRules: data.rules,
        servingPreferences: data.preferences,
        availabilityDeadline: data.deadline,
      });
    } catch (error) {
      markSmartSchedulerStale("Availability data could not be refreshed after a change. Run a full dashboard refresh before using Smart Scheduling.");
      throw error;
    }
  }, [markSmartSchedulerStale]);

  const refreshServantData = useCallback(async () => {
    if (!supabase) return;
    try {
      const data = await loadServantRefreshData(supabase, locations, scheduleGenerationErrors.length === 0 ? templates : undefined);
      dispatchDashboardState({
        type: "set-service-eligibility-status",
        ready: data.serviceEligibilityReady,
        error: data.serviceEligibilityError,
      });
      if (data.qualificationError) {
        throw new Error("Church-specific servant qualifications could not be refreshed.");
      }
      const scheduleData = await loadScheduleRefreshData(supabase, data.servants);
      // Apply both related datasets only after both reads succeed.
      dispatchDashboardState({ type: "set-servants", value: data.servants });
      dispatchDashboardState({
        type: "set-service-eligibility-status",
        ready: data.serviceEligibilityReady,
        error: data.serviceEligibilityError,
      });
      dispatchDashboardState({
        type: "set-schedule-workspace",
        locations: scheduleData.locations,
        templates: scheduleData.templates,
        schedules: scheduleData.schedules,
      });
      lazyTabDataState.current.directoryLoadedUserId = null;
      setLazyTabDataRefresh(value => value + 1);
    } catch (error) {
      markSmartSchedulerStale("Servant or qualification data could not be refreshed. Run a full dashboard refresh before using Smart Scheduling.");
      throw error;
    }
  }, [locations, templates, scheduleGenerationErrors, markSmartSchedulerStale]);

  const refreshRequestData = useCallback(async () => {
    if (!supabase) return;
    try {
      const [requests, scheduleData] = await Promise.all([
        loadRequestRefreshData(supabase),
        loadScheduleRefreshData(supabase, servants),
      ]);
      dispatchDashboardState({ type: "set-requests", ...requests });
      dispatchDashboardState({
        type: "set-schedule-workspace",
        locations: scheduleData.locations,
        templates: scheduleData.templates,
        schedules: scheduleData.schedules,
      });
    } catch (error) {
      markSmartSchedulerStale("Serving request or assignment data could not be refreshed. Run a full dashboard refresh before using Smart Scheduling.");
      throw error;
    }
  }, [servants, markSmartSchedulerStale]);

  const { installPrompt, pwaInstalled, isOnline, clearInstallPrompt } = useBrowserLifecycle({
    profileId: profile?.id,
    userId: session?.user?.id,
    refreshData: loadData,
    setMessage,
  });

  const pushActions = usePushNotificationActions({
    client: supabase,
    userId: session?.user?.id,
    setMessage
  });
  function askAction(title:string,message:string,confirmLabel="Continue",danger=false):Promise<boolean>{
    return new Promise(resolve=>{actionDialogResolver.current=resolve;setActionDialog({title,message,confirmLabel,danger});});
  }
  function askText(title:string,message:string,inputLabel:string,requiredText?:string,defaultValue="",summary?:ActionDialogState["summary"]):Promise<string|null>{
    return new Promise(resolve=>{actionTextResolver.current=resolve;setActionDialogInput(defaultValue);setActionDialog({title,message,inputLabel,requiredText,confirmLabel:"Continue",danger:false,summary});});
  }
  function closeActionDialog(accepted:boolean){
    setActionDialog(null);
    if(actionTextResolver.current){actionTextResolver.current(accepted?actionDialogInput:null);actionTextResolver.current=null;}
    else {actionDialogResolver.current?.(accepted);actionDialogResolver.current=null;}
    setActionDialogInput("");
  }

  useEffect(()=>{
    const overlayOpen=!!modal||!!swapDraft||!!actionDialog;
    if(overlayOpen) return lockAppScroll();
  },[modal,swapDraft,actionDialog]);

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return; }
    const lifecycle = startAuthSessionLifecycle(supabase, {
      setSession,
      setRecoveryMode,
      setAuthLoading,
      setMessage,
      errorText
    });
    return () => lifecycle.stop();
  }, []);

  useEffect(() => {
    const currentUserId = session?.user?.id as string | undefined;
    if (previousSessionUserId.current !== currentUserId) {
      setMessage("");
      previousSessionUserId.current = currentUserId;
      lazyTabDataState.current = {
        auditLoadedUserId: null,
        auditRequestId: lazyTabDataState.current.auditRequestId + 1,
        directoryLoadedUserId: null,
        directoryRequestId: lazyTabDataState.current.directoryRequestId + 1,
      };
    }
  }, [session?.user?.id]);

  useEffect(() => {
    const userId = session?.user?.id as string | undefined;
    const requestId = profileLoadGuard.begin();
    setTab("schedule");
    setMobileNav(false);
    setProfile(null);
    setProfileError("");
    dispatchDashboardState({ type: "clear-member-data" });
    if (!userId || !supabase) return;
    void loadProfile(userId, requestId);
    return () => {
      if (profileLoadGuard.isCurrent(requestId)) profileLoadGuard.invalidate();
    };
  },[session?.user?.id]);

  useEffect(()=>{
    document.documentElement.dataset.theme=theme;
    const themeColor=document.querySelector('meta[name="theme-color"]');
    themeColor?.setAttribute("content",theme==="dark"?"#101727":"#171d35");
    try { window.localStorage.setItem("gms-sound-theme",theme); } catch {}
  },[theme]);

  const toggleTheme=()=>setTheme(current=>current==="dark"?"light":"dark");

  async function loadProfile(userId: string, requestId: number) {
    if (!supabase) return;
    try {
      const {data,error} = await loadMemberAccountProfile(supabase,userId);
      if (!profileLoadGuard.isCurrent(requestId)) return;
      if (error) {
        setProfileError(errorText(error));
        return;
      }
      if (!data) {
        setProfileError("Your GMS account profile could not be found. Please retry or sign out and contact an administrator.");
        return;
      }
      setProfileError("");
      setProfile(data as Profile);
    } catch (error) {
      if (profileLoadGuard.isCurrent(requestId)) setProfileError(errorText(error));
    }
  }

  const memberProfileActions = useMemberProfileActions({
    client: supabase,
    userId: session?.user?.id,
    currentEmail: memberProfile?.email,
    loadData,
    setMessage
  });

  const authenticationActions = useAuthenticationActions({
    client: supabase,
    mode: authMode,
    setMode: setAuthMode,
    setAuthLoading,
    setMessage,
    setRecoveryMode
  });

  useEffect(()=>{if(profile) void loadData();},[profile]);



  async function installGmsApp(){
    if(installPrompt){try{await installPrompt.prompt();await installPrompt.userChoice;}catch(e){console.warn("PWA install prompt was not completed",e);}finally{clearInstallPrompt();}return;}
    const ua=navigator.userAgent.toLowerCase();
    const ios=/iphone|ipad|ipod/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
    const message=ios?"On your iPhone, open this page in Safari, tap Share, choose Add to Home Screen, turn on Open as Web App, then tap Add. If Add to Home Screen is missing, scroll to Edit Actions and enable it. Open GMS from the new Home Screen icon before enabling notifications.":"To install Sound Scheduling: open your browser menu and choose Install app or Add to Home Screen. If the install option is not shown, refresh the page once and try again.";
    await askAction("Install app",message,"Got it",false);
  }

  async function signOut(){
    const userId=session?.user?.id;
    invalidateDashboardLoad();
    const pushCleanup = pushActions.cleanupForSignOut(userId);
    setTab("schedule");setMobileNav(false);
    await pushCleanup;

    try{
      if(supabase){
        // Use local sign-out deliberately. The global logout endpoint can return
        // 403 for sessions whose refresh token is stale/revoked; calling it is
        // unnecessary to remove this device's credentials and can make logout fail.
        const {error}=await supabase.auth.signOut({scope:"local"});
        if(error){
          console.warn("Supabase local sign-out returned an error; clearing local auth storage.",error);
          try {
            const projectUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
            const projectRef = projectUrl ? new URL(projectUrl).hostname.split(".")[0] : "";
            if(projectRef) window.localStorage.removeItem(`sb-${projectRef}-auth-token`);
          } catch (storageError) { console.warn("Could not clear the cached GMS session.",storageError); }
        }
      }
    }catch(e){
      console.error("Sign-out failed; clearing this device session locally.",e);
      try{
        const projectUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
        const projectRef = projectUrl ? new URL(projectUrl).hostname.split(".")[0] : "";
        if(projectRef) window.localStorage.removeItem(`sb-${projectRef}-auth-token`);
      }catch{}
    }finally{
      setProfile(null);
      setSession(null);
      dispatchDashboardState({ type: "clear-member-data" });
    }
  }
  const isAdmin=profile?.role==="admin";

  useEffect(() => {
    const userId = session?.user?.id as string | undefined;
    if (!isAdmin || !userId || !supabase) return;

    let auditRequestId: number | null = null;
    let directoryRequestId: number | null = null;

    if (tab === "audit" && lazyTabDataState.current.auditLoadedUserId !== userId) {
      auditRequestId = ++lazyTabDataState.current.auditRequestId;
      setAuditDataLoading(true);
      const cutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      void loadRecentAuditLogs(supabase, cutoff).then(({ data, error }) => {
        if (lazyTabDataState.current.auditRequestId !== auditRequestId ||
            session?.user?.id !== userId) return;
        if (error) {
          setMessage(errorText(error));
          return;
        }
        dispatchDashboardState({ type: "set-audit-logs", value: data ?? [] });
        lazyTabDataState.current.auditLoadedUserId = userId;
      }).catch(error => {
        if (lazyTabDataState.current.auditRequestId === auditRequestId) setMessage(errorText(error));
      }).finally(() => {
        if (lazyTabDataState.current.auditRequestId === auditRequestId) setAuditDataLoading(false);
      });
    }

    if (tab === "servantInfo" && lazyTabDataState.current.directoryLoadedUserId !== userId) {
      directoryRequestId = ++lazyTabDataState.current.directoryRequestId;
      setDirectoryDataLoading(true);
      void loadServantDirectoryData(supabase).then(result => {
        if (lazyTabDataState.current.directoryRequestId !== directoryRequestId ||
            session?.user?.id !== userId) return;
        const errors = [result.memberProfiles.error, result.accountProfiles.error].filter(Boolean);
        if (errors.length) {
          setMessage(errors.map(error => error!.message).join(" "));
          return;
        }
        dispatchDashboardState({
          type: "set-servant-directory",
          memberDirectory: result.memberProfiles.data ?? [],
          accountProfiles: result.accountProfiles.data ?? [],
        });
        lazyTabDataState.current.directoryLoadedUserId = userId;
      }).catch(error => {
        if (lazyTabDataState.current.directoryRequestId === directoryRequestId) setMessage(errorText(error));
      }).finally(() => {
        if (lazyTabDataState.current.directoryRequestId === directoryRequestId) setDirectoryDataLoading(false);
      });
    }

    return () => {
      if (auditRequestId !== null && lazyTabDataState.current.auditRequestId === auditRequestId) {
        lazyTabDataState.current.auditRequestId += 1;
        setAuditDataLoading(false);
      }
      if (directoryRequestId !== null && lazyTabDataState.current.directoryRequestId === directoryRequestId) {
        lazyTabDataState.current.directoryRequestId += 1;
        setDirectoryDataLoading(false);
      }
    };
  }, [tab, isAdmin, session?.user?.id, lazyTabDataRefresh]);

  // Keep feature routes split from the entry bundle, but warm their chunks after
  // the first workspace is ready so a first navigation does not wait on a cold download.
  useEffect(() => {
    if (!profile || !session?.user?.id) return;
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? "")) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const preloads: Array<Promise<unknown>> = [
        import("./features/availability/components/AvailabilityWorkspace"),
      ];
      if (isAdmin) {
        preloads.push(
          import("./features/servants/components/ServantInformationPanel"),
          import("./features/statistics/components/StatisticsPanel"),
          import("./features/audit/components/AuditPanel"),
          import("./features/requests/components/RequestsPanel"),
          import("./features/coverage/components/CoverageWorkspace"),
          import("./features/schedule/components/MonthlySmartScheduler"),
          import("./features/schedule/components/ScheduleManagementPanels"),
          import("./features/schedule/components/ScheduleDisplayComponents"),
        );
      } else {
        preloads.push(
          import("./features/requests/components/ServantInbox"),
          import("./features/auth/components/MemberProfilePanel"),
        );
      }
      void Promise.allSettled(preloads);
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [profile?.id, session?.user?.id, isAdmin]);

  const servantAccountCandidates=useMemo(
    ()=>buildServantAccountCandidates(memberDirectory,accountProfiles,servants),
    [memberDirectory,accountProfiles,servants]
  );

  // Push notification clicks open the authenticated user's primary notification area.
  // Servants land in Inbox; administrators land in Servant Requests / notification history.
  useEffect(()=>{
    if(!profile)return;
    const requestedTab=new URLSearchParams(window.location.search).get("tab");
    if(requestedTab==="notifications")setTab(isAdmin?"requests":"inbox");
    else if(requestedTab==="inbox"&&!isAdmin)setTab("inbox");
    if(requestedTab)window.history.replaceState({},document.title,window.location.pathname);
  },[profile?.id,isAdmin]);
  const myServant=servants.find(p=>p.auth_user_id===session?.user?.id);
  const scheduleActions = useScheduleActions({
    client: supabase, isAdmin, schedules, locations, servants, availability,
    servingPreferences, templates, editing, askAction, askText, loadData: refreshScheduleData,
    setLoading, setMessage, setScheduleError, setModal, setEditing
  });
  const scheduleWorkspace = useScheduleWorkspace({
    schedules, isAdmin, myServantId: myServant?.id, sessionUserId: session?.user?.id
  });
  // Statistics has its own stable scope; Schedule-page search and filters are local to that page.
  const statisticsSchedules = useMemo(
    () => schedules.filter(schedule =>
      schedule.status === "published" && schedule.service_date >= today()
    ),
    [schedules]
  );
  const scheduleExportActions = useScheduleExportActions({
    client: supabase,
    isAdmin,
    filteredSchedules: scheduleWorkspace.filtered,
    setMessage
  });
  const requestActions = useRequestActions({
    client: supabase,
    isAdmin,
    schedules,
    myServant,
    sessionUserId: session?.user?.id,
    swapDraft,
    setSwapDraft,
    setRequestReads,
    askText,
    loadData: refreshRequestData,
    setMessage
  });
  const notificationActions = useNotificationActions({
    client: supabase,
    sessionUserId: session?.user?.id,
    setNotificationPrefs,
    setNotifications,
    setMessage
  });
  const auditActions = useAuditActions({
    client: supabase,
    isAdmin,
    setMessage
  });

  const availabilityActions = useAvailabilityActions({
    client: supabase, isAdmin, servants, sessionUserId: session?.user?.id,
    availability, availabilityRules, servingPreferences, schedules, deadline: availabilityDeadline,
    loadData: refreshAvailabilityData, setLoading, setMessage, setScheduleError, setAvailabilityDeadline
  });
  const servantActions = useServantActions({
    client: supabase,
    isAdmin,
    loadData: refreshServantData,
    setLoading,
    setMessage,
    setScheduleError,
    setModal
  });

  if(!isSupabaseConfigured)return <Suspense fallback={<div className="center-screen"><GmsLoader label="Loading setup screen…"/></div>}><SupabaseSetupScreen/></Suspense>;
  if(authLoading)return <div className="center-screen"><GmsLoader label={authMode==="reset"?"Preparing secure password recovery…":"Preparing your workspace…"}/></div>;
  if(recoveryMode && session)return <Suspense fallback={<div className="center-screen"><GmsLoader label="Loading password recovery…"/></div>}><PasswordRecoveryScreen loading={authLoading} message={message} onSubmit={authenticationActions.updateRecoveredPassword}/></Suspense>;
  if(!session)return <Suspense fallback={<div className="center-screen"><GmsLoader label="Loading sign-in…"/></div>}><AuthScreen mode={authMode} loading={authLoading} message={message} signupCgStatus={signupCgStatus} onModeChange={setAuthMode} onSignupCgStatusChange={setSignupCgStatus} onClearMessage={()=>setMessage("")} onResetSignupCgStatus={()=>setSignupCgStatus("")} onSubmitAuth={authenticationActions.submitAuth} onSendPasswordReset={authenticationActions.sendPasswordReset}/></Suspense>;
  if(!profile)return profileError
    ? <div className="center-screen"><section className="auth-card" role="alert" aria-live="polite">
        <h2>We couldn't load your profile</h2><p className="subtle">{profileError}</p>
        <div className="toolbar-actions">
          <button className="btn primary" onClick={() => {
            const requestId = profileLoadGuard.begin();
            setProfileError("");
            void loadProfile(session.user.id, requestId);
          }}>Retry</button>
          <button className="btn secondary" onClick={() => void signOut()}>Sign out</button>
        </div>
      </section></div>
    : <div className="center-screen"><GmsLoader label="Loading your profile…"/></div>;

  return (
    <AppLayout
      theme={theme}
      sidebar={<Sidebar
      activeTab={tab}
      isAdmin={isAdmin}
      displayName={profile.display_name || session.user.email || "G"}
      unreadServantRequestCount={requests.filter(r =>
        r.requester_servant_id === myServant?.id &&
        ["approved", "declined", "rejected"].includes(String(r.status).toLowerCase()) &&
        !requestReads.some(x => x.request_id === r.id && x.user_id === session?.user?.id)
      ).length + notifications.filter(n => n.recipient_user_id === session?.user?.id && !n.is_read).length}
      adminRequestCount={
        requests.filter(r => r.status === "pending").length +
        notifications.filter(n => n.recipient_user_id === session?.user?.id && !n.is_read).length
      }
      onSelectTab={setTab}
      onCloseMobileNav={() => setMobileNav(false)}
      onSignOut={signOut}
    />}
      header={<AppHeader
      inboxUnreadCount={!isAdmin && tab === "inbox" ? notifications.filter(n => n.recipient_user_id === session?.user?.id && !n.is_read).length : undefined}
      activeTab={tab}
      isAdmin={isAdmin}
      pwaInstalled={pwaInstalled}
      theme={theme}
      onInstallApp={installGmsApp}
      onToggleTheme={toggleTheme}
      onOpenAccessibility={()=>setAccessibilityOpen(true)}
      onRefresh={loadData}
    />}
      mobileNavigation={<MobileNavigation
      activeTab={tab}
      isAdmin={isAdmin}
      open={mobileNav}
      pwaInstalled={pwaInstalled}
      theme={theme}
      showInboxBadge={(isAdmin ? (requests.filter(r => r.status === "pending").length + notifications.filter(n => n.recipient_user_id === session?.user?.id && !n.is_read).length) : (requests.filter(r => r.requester_servant_id === myServant?.id && ["approved", "declined", "rejected"].includes(String(r.status).toLowerCase()) && !requestReads.some(x => x.request_id === r.id && x.user_id === session?.user?.id)).length + notifications.filter(n => n.recipient_user_id === session?.user?.id && !n.is_read).length)) > 0}
      onSelectTab={setTab}
      onToggleMenu={() => setMobileNav(value => !value)}
      onCloseMenu={() => setMobileNav(false)}
      onToggleTheme={toggleTheme}
      onOpenAccessibility={()=>setAccessibilityOpen(true)}
      onInstallApp={() => { void installGmsApp(); }}
      onSignOut={signOut}
    />}
      overlays={
        <>
          <AccessibilitySettings open={accessibilityOpen} onClose={()=>setAccessibilityOpen(false)} />
          {actionDialog&&<ActionDialog dialog={actionDialog} inputValue={actionDialogInput} onInputChange={setActionDialogInput} onClose={closeActionDialog}/> }
          <Suspense fallback={<div className="dialog-loading"><GmsLoader label="Loading dialog…"/></div>}>
    {modal==="schedule"&&<ScheduleModal locations={locations} servants={servants.filter(s=>s.active)} availability={availability} preferences={servingPreferences} schedules={schedules} editing={editing} onClose={()=>{setScheduleError("");setModal(null);setEditing(null);}} onSave={scheduleActions.saveSchedule} onSwapAssignments={scheduleActions.swapSameDayAssignments} error={scheduleError}/>}
    {modal==="person"&&<AddServantDialog onClose={()=>setModal(null)} onSave={servantActions.savePerson}/>}
    {swapDraft&&<DirectSwapModal source={swapDraft} schedules={schedules} locations={locations} servantId={myServant?.id??""} onClose={()=>setSwapDraft(null)} onSubmit={requestActions.submitDirectSwap}/>}
          </Suspense>
        </>
      }
    >

        {!isAdmin&&memberProfile?.last_verified_at&&((Date.now()-new Date(memberProfile.last_verified_at).getTime())>90*86400000)&&<div className="message-banner profile-reminder"><span><b>Profile verification reminder:</b> Please review your member information. It has been more than 3 months since your last verification.</span><button className="btn tiny secondary" onClick={()=>setTab("profile")}>Review profile</button></div>}{message&&<div className="message-banner app-message-banner" role="status" aria-live="polite"><span>{message}</span><button className="icon-btn" aria-label="Dismiss message" onClick={()=>setMessage("")}><X size={16}/></button></div>}{!isOnline&&<div className="offline-status-banner"><WifiOff size={16}/>You are offline. Schedule data is not refreshed or saved for offline use; reconnect before making assignment changes.</div>}
        <Suspense fallback={<div className="workspace-loading"><GmsLoader label="Loading workspace…"/></div>}>
        {tab==="schedule" ? <ScheduleWorkspace
          workspace={scheduleWorkspace} isAdmin={isAdmin} schedules={schedules}
          requests={requests} servants={servants} availability={availability}
          preferences={servingPreferences} locations={locations} templates={templates}
          scheduleGenerationErrors={scheduleGenerationErrors}
          loading={loading} myServant={myServant}
          aiWorkerUrl={import.meta.env.VITE_GMS_AI_WORKER_URL as string | undefined}
          aiAccessToken={session?.access_token as string | undefined}
          onOpenNewSchedule={()=>{setScheduleError("");setEditing(null);setModal("schedule");}}
          onAddLocation={scheduleActions.addLocation}
          onAddRecurringTemplate={scheduleActions.addRecurringTemplate}
          onPublishLocation={id=>void scheduleActions.bulkSetLocationStatus(id,"published")}
          onUnpublishLocation={id=>void scheduleActions.bulkSetLocationStatus(id,"draft")}
          onDeleteLocationSchedules={id=>void scheduleActions.deleteAllLocationSchedules(id)}
          onApplyBulkAssignments={scheduleActions.applyBulkAssignments}
          onApplyMonthlyPlan={scheduleActions.applyMonthlyPlan}
          onEditSchedule={schedule=>{setScheduleError("");setEditing(schedule);setModal("schedule");}}
          onPublishSchedule={scheduleActions.publishSchedule}
          onDeleteSchedule={scheduleActions.deleteSchedule}
          onGenerate={scheduleActions.generateWeekend}
          onAddTemplate={scheduleActions.addServiceTemplate}
          onDeleteTemplate={scheduleActions.archiveServiceTemplate}
          onExportCsv={scheduleExportActions.exportCsv} onExportScheduleHistory={scheduleExportActions.exportScheduleHistory}
          onSwapAssignments={scheduleActions.swapSameDayAssignments} onSubmitServingRequest={requestActions.submitServingRequest}
          onOpenRequests={(requestId)=>{setFocusedReplacementRequestId(requestId ?? null);setTab("requests");}}
        />:tab==="servantInfo"?(directoryDataLoading?<div className="workspace-loading"><GmsLoader label="Loading servant directory…"/></div>:<ServantInformationPanel isAdmin={isAdmin} serviceEligibilityReady={dashboardState.serviceEligibilityReady} serviceEligibilityError={dashboardState.serviceEligibilityError} servants={servants} memberDirectory={memberDirectory} accountCandidates={servantAccountCandidates} locations={locations} templates={templates} schedules={schedules} requests={requests} onAdd={()=>setModal("person")} onToggle={servantActions.togglePerson} onSaveLocationRoles={servantActions.saveServantLocationRoles} onSaveServiceEligibility={servantActions.saveServantServiceEligibility} onSaveMonthlyServingDaySoftLimit={servantActions.saveMonthlyServingDaySoftLimit} onLink={servantActions.linkServantAccount} onMerge={servantActions.mergeServantRecords} onDelete={servantActions.deleteServantRecord}/>):tab==="inbox"&&!isAdmin?<ServantInbox client={groupedSwapClient} servantId={myServant?.id??""} locationNames={Object.fromEntries(locations.map(location=>[location.id,location.name]))} onMessage={setMessage} requests={requests.filter(r=>r.requester_servant_id===myServant?.id)} schedules={schedules} reads={requestReads} onRead={requestActions.markRequestRead} notifications={notifications.filter(n=>n.recipient_user_id===session?.user?.id)} notificationSettings={<PushNotificationSettings enabled={pushActions.pushEnabled} busy={pushActions.pushBusy} onEnable={pushActions.enablePushNotifications} onDisable={pushActions.disablePushNotifications} preferences={notificationPrefs} onSavePreferences={notificationActions.saveNotificationPreferences}/>} onNotificationRead={notificationActions.markNotificationRead}/>:tab==="requests"&&isAdmin?<RequestsPanel client={groupedSwapClient} requests={requests} schedules={schedules} servants={servants} focusedRequestId={focusedReplacementRequestId} coverageContent={<CoverageWorkspace requests={requests} schedules={schedules} servants={servants} availability={availability} preferences={servingPreferences} loading={loading} focusedRequestId={focusedReplacementRequestId} onAssignCover={requestActions.resolveReplacement} onDecline={request=>requestActions.reviewRequest(request,false)}/>} onReview={requestActions.reviewRequest} notifications={notifications.filter(n=>n.recipient_user_id===session?.user?.id)} notificationSettings={<PushNotificationSettings enabled={pushActions.pushEnabled} busy={pushActions.pushBusy} onEnable={pushActions.enablePushNotifications} onDisable={pushActions.disablePushNotifications} preferences={notificationPrefs} onSavePreferences={notificationActions.saveNotificationPreferences}/>} onNotificationRead={notificationActions.markNotificationRead}/>:tab==="availability"?<AvailabilityWorkspace client={supabase} servants={servants} availability={availability} rules={availabilityRules} preferences={servingPreferences} locations={locations} schedules={schedules} templates={templates} isAdmin={isAdmin} currentUserId={session.user.id} onSave={availabilityActions.saveAvailability} onBulkSave={availabilityActions.saveBulkAvailability} onSaveRule={availabilityActions.saveAvailabilityRule} onSavePreference={availabilityActions.saveServingPreference} onDeletePreference={availabilityActions.deleteServingPreference} onDeleteRule={async(id)=>{const ok=await askAction("Delete recurring restriction?","Future dates generated by this rule will no longer be treated as unavailable. Existing dated availability records will remain unchanged.","Delete rule",true);if(ok)await availabilityActions.deleteAvailabilityRule(id);}} onDelete={availabilityActions.deleteAvailability} onRequestRemoval={availabilityActions.requestAvailabilityRemoval} onReviewRemoval={availabilityActions.reviewAvailabilityRemoval} deadline={availabilityDeadline} onSaveDeadline={availabilityActions.saveDeadline}/>:tab==="statistics"?<StatisticsPanel schedules={statisticsSchedules} servants={servants}/>:tab==="audit"?(auditDataLoading?<div className="workspace-loading"><GmsLoader label="Loading audit history…"/></div>:<AuditPanel logs={auditLogs} onDownload={auditActions.exportAuditHistory}/>):(!isAdmin&&tab==="profile")?<MemberProfilePanel profile={memberProfile} isAdmin={false} directory={[]} onSave={memberProfileActions.saveProfile}/>:null}
        </Suspense>
      </AppLayout>
  );
}

