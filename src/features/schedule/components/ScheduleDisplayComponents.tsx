import { useEffect, useMemo, useRef, useState } from "react";
import { dailyChurchColor, dailyServiceCategory } from "../services/dailyDisplay";
import { CalendarDays, ChevronDown, ChevronUp, Pencil, Trash2, AlertTriangle } from "lucide-react";
import type { Role, ScheduleView } from "../../../types";
import { fmtDate, isScheduleUpcoming, isServingRequestWithinCutoff, servingRequestDeadlineDate, shortTime } from "../../../shared/formatters";
import { ROLES } from "../constants";
import { countUpcomingUniqueServingDaysForMonth, getMonthlyServingDayCarouselMonths } from "../../../shared/scheduling/servingDayWorkload";

export function MyUpcomingAssignments({items,servantId,onRequest}:{items:ScheduleView[];servantId:string;onRequest:(s:ScheduleView,kind:"replacement"|"swap")=>void}){
 const [,refreshCutoff]=useState(0);
 useEffect(()=>{
  const refresh=()=>refreshCutoff(value=>value+1);
  const interval=window.setInterval(refresh,30_000);
  const handleVisibilityChange=()=>{if(document.visibilityState==="visible")refresh();};
  document.addEventListener("visibilitychange",handleVisibilityChange);
  return ()=>{window.clearInterval(interval);document.removeEventListener("visibilitychange",handleVisibilityChange);};
 },[]);
 const actionable=(s:ScheduleView)=>isScheduleUpcoming(s.service_date,s.start_time);
 const requestWindowOpen=(s:ScheduleView)=>isServingRequestWithinCutoff(s.service_date);
 const grouped=[...new Map(items.map(s=>[s.location_id,{id:s.location_id,name:s.location_name}])).values()];
 return <section className="my-upcoming-panel"><div className="my-upcoming-panel-head"><div><h3>My upcoming serving assignments</h3><p className="subtle">Assignments are automatically confirmed at the D-1 checkpoint, the day before service. Request a swap or replacement if needed.</p></div><span>{items.length} upcoming</span></div>{!items.length?<p className="my-upcoming-empty">You have no upcoming published assignments.</p>:grouped.map(location=><div className="my-upcoming-location" key={location.id} style={{"--church-band":dailyChurchColor(location.name)} as React.CSSProperties}><h4>{location.name}</h4><div className="my-upcoming-list">{items.filter(s=>s.location_id===location.id).map(s=>{const own=s.assignments.find(a=>a.servant_id===servantId);const category=dailyServiceCategory(s.service_name,s.is_special);return <article className={`my-upcoming-item category-${category}`} key={s.id}><div className="my-upcoming-info"><b>{fmtDate(s.service_date)} · {s.service_name}{category==="special"&&<em className="service-category-label">SPECIAL</em>}</b><span>{shortTime(s.start_time)}–{shortTime(s.end_time)} · Your role: {own?.role??"Assigned"}</span></div>{actionable(s)&&<div className="my-upcoming-actions"><button type="button" className="btn tiny secondary request-swap-action" disabled={!requestWindowOpen(s)} onClick={()=>onRequest(s,"swap")}>Request swap</button><button type="button" className="btn tiny secondary request-replacement-action" disabled={!requestWindowOpen(s)} onClick={()=>onRequest(s,"replacement")}>Request replacement</button>{!requestWindowOpen(s)&&<small className="request-cutoff-note">Request window closed · Deadline: {fmtDate(servingRequestDeadlineDate(s.service_date))} at 11:59 PM WIB.</small>}</div>}</article>;})}</div></div>)}</section>;
}

export function MyScheduleSummary({
  publishedSchedules,
  currentJakartaDate,
  upcoming,
  servantId,
}: {
  publishedSchedules: ScheduleView[];
  currentJakartaDate: string;
  upcoming: ScheduleView[];
  servantId: string;
}) {
  const currentMonthKey = currentJakartaDate.slice(0, 7);
  const monthKeys = useMemo(
    () => getMonthlyServingDayCarouselMonths(publishedSchedules, currentJakartaDate),
    [publishedSchedules, currentJakartaDate],
  );
  const availableMonths = monthKeys.length > 0 ? monthKeys : [currentMonthKey];
  const [activeMonthKey, setActiveMonthKey] = useState(currentMonthKey);
  const [slideDirection, setSlideDirection] = useState<"forward" | "backward">("forward");
  const [showMonthSwipeIndicator, setShowMonthSwipeIndicator] = useState(false);
  const indicatorHideTimer = useRef<number | null>(null);
  const activeMonthIndex = Math.max(0, availableMonths.indexOf(activeMonthKey));
  const displayedMonthKey = availableMonths[activeMonthIndex] ?? currentMonthKey;
  const displayedMonthLabel = useMemo(
    () => new Date(`${displayedMonthKey}-01T12:00:00Z`).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }),
    [displayedMonthKey],
  );
  const servingDaysCount = countUpcomingUniqueServingDaysForMonth(
    publishedSchedules,
    `${displayedMonthKey}-01`,
  );
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const first = upcoming[0];

  useEffect(() => {
    setActiveMonthKey(currentMonthKey);
  }, [currentMonthKey, servantId]);

  useEffect(() => {
    if (!availableMonths.includes(activeMonthKey)) {
      setActiveMonthKey(availableMonths[0] ?? currentMonthKey);
    }
  }, [availableMonths, activeMonthKey, currentMonthKey]);

  useEffect(() => () => {
    if (indicatorHideTimer.current !== null) window.clearTimeout(indicatorHideTimer.current);
  }, []);

  const hideMonthSwipeIndicator = () => {
    if (indicatorHideTimer.current !== null) {
      window.clearTimeout(indicatorHideTimer.current);
      indicatorHideTimer.current = null;
    }
    setShowMonthSwipeIndicator(false);
  };

  const moveMonth = (direction: -1 | 1, showSwipeDots = false) => {
    const nextMonth = availableMonths[activeMonthIndex + direction];
    if (!nextMonth) return false;
    setSlideDirection(direction > 0 ? "forward" : "backward");
    setActiveMonthKey(nextMonth);
    if (showSwipeDots) {
      setShowMonthSwipeIndicator(true);
      if (indicatorHideTimer.current !== null) window.clearTimeout(indicatorHideTimer.current);
      indicatorHideTimer.current = window.setTimeout(() => {
        setShowMonthSwipeIndicator(false);
        indicatorHideTimer.current = null;
      }, 900);
    } else {
      hideMonthSwipeIndicator();
    }
    return true;
  };

  return <section className="my-schedule-summary">
  <div
    className="my-days-card"
    onTouchStart={event => {
      const touch = event.changedTouches[0];
      swipeStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    }}
    onTouchMove={event => {
      const start = swipeStart.current;
      const touch = event.touches[0];
      if (!start || !touch) return;
      const deltaY = Math.abs(start.y - touch.clientY);
      const deltaX = Math.abs(start.x - touch.clientX);
      if (deltaY > 14 && deltaY > deltaX * 1.2 && availableMonths.length > 1) {
        if (indicatorHideTimer.current !== null) {
          window.clearTimeout(indicatorHideTimer.current);
          indicatorHideTimer.current = null;
        }
        setShowMonthSwipeIndicator(true);
      }
    }}
    onKeyDown={event => {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        if (!moveMonth(1)) hideMonthSwipeIndicator();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        if (!moveMonth(-1)) hideMonthSwipeIndicator();
      }
    }}
    tabIndex={0}
    onTouchEnd={event => {
      const touch = event.changedTouches[0];
      const start = swipeStart.current;
      swipeStart.current = null;
      if (!start || !touch) {
        hideMonthSwipeIndicator();
        return;
      }
      const deltaY = start.y - touch.clientY;
      const deltaX = start.x - touch.clientX;
      if (Math.abs(deltaY) < 45 || Math.abs(deltaY) < Math.abs(deltaX) * 1.2) {
        hideMonthSwipeIndicator();
        return;
      }
      if (!moveMonth(deltaY > 0 ? 1 : -1, true)) hideMonthSwipeIndicator();
    }}
    onTouchCancel={() => {
      swipeStart.current = null;
      hideMonthSwipeIndicator();
    }}
    role="group"
    aria-roledescription="carousel"
    aria-label={`Upcoming serving days for ${displayedMonthLabel}. Swipe up for the next month or down for the previous month.`}
  >
    <div className="my-days-card-heading">
      <span className="my-schedule-label">UPCOMING SERVING DAYS</span>
      {availableMonths.length > 1 && (
        <div className="my-days-desktop-controls" role="group" aria-label="Browse months">
          <span>BROWSE MONTHS</span>
          <button
            type="button"
            aria-label="Next month"
            title="Next month"
            disabled={activeMonthIndex >= availableMonths.length - 1}
            onClick={() => moveMonth(1)}
          >
            <ChevronUp size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Previous month"
            title="Previous month"
            disabled={activeMonthIndex === 0}
            onClick={() => moveMonth(-1)}
          >
            <ChevronDown size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
    {availableMonths.length > 1 && (
      <div
        className={`my-days-swipe-indicator${showMonthSwipeIndicator ? " visible" : ""}`}
        aria-hidden="true"
      >
        {availableMonths.map((monthKey, index) => (
          <span
            key={monthKey}
            className={`my-days-swipe-dot${index === activeMonthIndex ? " active" : ""}`}
          />
        ))}
      </div>
    )}
    <div className="my-days-slide-stage">
      <div key={displayedMonthKey} className={`my-days-slide my-days-slide-${slideDirection}`}>
        <strong aria-live="polite">{servingDaysCount}</strong>
        <small>Unique upcoming serving days in {displayedMonthLabel}</small>
      </div>
    </div>
  </div>
  <div className="my-next-card" style={first?{"--church-band":dailyChurchColor(first.location_name)} as React.CSSProperties:undefined}>
    <div className="my-next-card-header">
      <div className="my-next-heading"><CalendarDays size={17}/><b>My next serving schedule</b></div>
      {first && <div className="my-next-date">{fmtDate(first.service_date)}</div>}
    </div>
    {first
      ? [...new Map(upcoming.map(item=>[item.location_id,{id:item.location_id,name:item.location_name}])).values()].map(location=>(
        <div className="my-next-day-group" key={location.id}>
          <b className="my-next-location-label church-identity-label" style={{"--church-band":dailyChurchColor(location.name)} as React.CSSProperties}>{location.name}</b>
          <div className="my-next-services-grid">
            {upcoming.filter(item=>item.location_id===location.id).map(item=>{
              const role=item.assignments.find(assignment=>assignment.servant_id===servantId)?.role;
              return <div className={`my-next-service category-${dailyServiceCategory(item.service_name,item.is_special)}`} key={item.id}>
                <b>{item.service_name}</b>
                <span>{shortTime(item.start_time)}–{shortTime(item.end_time)} · Your role: <strong>{role??"Assigned"}</strong></span>
              </div>;
            })}
          </div>
        </div>
      ))
      : <p className="my-next-empty">No upcoming published assignment.</p>}
  </div>
 </section>;
}

export function DailySummary({date,items,isAdmin=true}:{date:string;items:ScheduleView[];isAdmin?:boolean}){
 const locations=[...new Map(items.map(item=>[item.location_id,{id:item.location_id,name:item.location_name}])).values()];
 const assigned=items.reduce((n,item)=>n+item.assignments.filter(a=>a.servant_id&&a.role!=="Assistant").length,0);
 const required=items.length*2;
 const servantLocations=new Map<string,Set<string>>();
 for(const item of items)for(const assignment of item.assignments){if(!assignment.servant_id)continue;const set=servantLocations.get(assignment.servant_id)??new Set<string>();set.add(item.location_id);servantLocations.set(assignment.servant_id,set);}
 const crossLocationConflicts=[...servantLocations.entries()].filter(([,ids])=>ids.size>1).map(([id])=>items.flatMap(i=>i.assignments.filter(a=>a.servant_id===id).map(a=>a.servant_name))[0]);
 const dayLabel=fmtDate(date);
 const compactDayLabel=dayLabel;
 const [activeLocationId,setActiveLocationId]=useState(locations[0]?.id??"");
 const activeLocation=locations.find(location=>location.id===activeLocationId)??locations[0];
 const activeServices=activeLocation?items.filter(item=>item.location_id===activeLocation.id).sort((a,b)=>a.start_time.localeCompare(b.start_time)):[];

 return <details className="daily-card">
  <summary className="daily-head"><div className="daily-head-copy"><div className="daily-date"><span className="daily-date-full">{dayLabel}</span><span className="daily-date-compact">{compactDayLabel}</span></div><div className="daily-subtitle">{items.length} services · {locations.length} {locations.length===1?"location":"locations"}</div></div><div className="daily-head-right">{isAdmin&&<div className={`coverage-pill ${assigned>=required?"complete":"pending"}`}>{assigned}/{required} required roles filled</div>}<ChevronDown size={19}/></div></summary>
  {crossLocationConflicts.length>0&&<div className="day-conflict-warning"><AlertTriangle size={16}/><span><b>Cross-location conflict:</b> {crossLocationConflicts.join(", ")} assigned at more than one church location on this date.</span></div>}
  <nav className="daily-church-tabs" role="tablist" aria-label={`Church locations for ${dayLabel}`}>
   {locations.map(location=><button type="button" role="tab" aria-selected={activeLocation?.id===location.id} className={activeLocation?.id===location.id?"selected":""} key={location.id} style={{"--church-band":dailyChurchColor(location.name)} as React.CSSProperties} onClick={()=>setActiveLocationId(location.id)}><b>{location.name}</b><span>{items.filter(item=>item.location_id===location.id).length} services</span></button>)}
  </nav>
  {activeLocation&&<section className="daily-location" role="tabpanel" aria-label={activeLocation.name+" services"}>
   <div className="daily-service-cards">
    {activeServices.map(item=>{
      const category=dailyServiceCategory(item.service_name,item.is_special);
      const assistantAssigned=item.assignments.some(a=>a.role==="Assistant"&&!!a.servant_id);
      const showAssistant=item.status!=="published"||assistantAssigned;
      const roles:Role[]=showAssistant?["FOH","Monitor","Assistant"]:["FOH","Monitor"];
      return <article className={`daily-service-card category-${category}`} key={item.id} style={{"--church-band":dailyChurchColor(activeLocation.name)} as React.CSSProperties}>
       <div className="daily-service-card-heading">
        <div><b>{item.service_name}</b><span>{shortTime(item.start_time)}–{shortTime(item.end_time)}</span><em className="service-category-label">{category==="special"?"SPECIAL":category==="vss"?"VSS":category==="aog"?"AOG":"Regular service"}</em></div>
        {isAdmin&&<small className={item.assignments.filter(a=>a.servant_id&&a.role!=="Assistant").length>=2?"service-ready":"service-pending"}>{item.assignments.filter(a=>a.servant_id&&a.role!=="Assistant").length}/2 required roles</small>}
       </div>
       <div className={`daily-service-role-grid roles-${roles.length}`}>
        {roles.map(role=>{
          const assignment=item.assignments.find(a=>a.role===role);
          const missing=!assignment&&role!=="Assistant";
          const optionalAssistant=role==="Assistant"&&item.status!=="published"&&!assignment;
          return <div className={`daily-service-role ${missing?"missing":optionalAssistant?"optional":""}`} key={role}>
           <span>{role}{role==="Assistant"&&item.status!=="published"?" · optional":""}</span>
           <b>{assignment?.servant_name??(role==="Assistant"?"Not assigned":"Unassigned")}</b>
          </div>;
        })}
       </div>
      </article>;
    })}
   </div>
  </section>}
 </details>;
}


export function MonthlyChurchOverview({groups,isAdmin=true}:{groups:Array<{date:string;items:ScheduleView[]}>;isAdmin?:boolean}){
 const locations=[...new Map(groups.flatMap(group=>group.items.map(item=>[item.location_id,{id:item.location_id,name:item.location_name}]))).values()];
 const [activeLocationId,setActiveLocationId]=useState(locations[0]?.id??"");
 const activeLocation=locations.find(location=>location.id===activeLocationId)??locations[0];
 const churchItems=activeLocation?groups.flatMap(group=>group.items.filter(item=>item.location_id===activeLocation.id).map(item=>({...item,service_date:group.date}))).sort((a,b)=>a.service_date.localeCompare(b.service_date)||a.start_time.localeCompare(b.start_time)):[];
 const dateGroups=[...new Map(churchItems.map(item=>[item.service_date,{date:item.service_date,items:churchItems.filter(candidate=>candidate.service_date===item.service_date)}])).values()];
 return <section className="monthly-church-overview" aria-label="Monthly schedule grouped by church">
  <nav className="monthly-church-tabs" role="tablist" aria-label="Church locations">
   {locations.map(location=>{
    const items=groups.flatMap(group=>group.items).filter(item=>item.location_id===location.id);
    const dates=new Set(items.map(item=>item.service_date)).size;
    return <button type="button" role="tab" aria-selected={activeLocation?.id===location.id} className={activeLocation?.id===location.id?"selected":""} key={location.id} onClick={()=>setActiveLocationId(location.id)}>
     <b>{location.name}</b><span>{items.length} services · {dates} dates</span>
    </button>;
   })}
  </nav>
  {activeLocation&&<section className="monthly-church-content" role="tabpanel" aria-label={activeLocation.name+" monthly schedule"}>
   {dateGroups.map(group=><section className="monthly-church-date" key={group.date}>
    <h4>{fmtDate(group.date)} <span>{group.items.length} {group.items.length===1?"service":"services"}</span></h4>
    <div className="daily-service-cards">
     {group.items.map(item=>{
      const category=dailyServiceCategory(item.service_name);
      const assistantAssigned=item.assignments.some(a=>a.role==="Assistant"&&!!a.servant_id);
      const showAssistant=item.status!=="published"||assistantAssigned;
      const roles:Role[]=showAssistant?["FOH","Monitor","Assistant"]:["FOH","Monitor"];
      return <article className={`daily-service-card category-${category}`} key={item.id} style={{"--church-band":dailyChurchColor(activeLocation.name)} as React.CSSProperties}>
       <div className="daily-service-card-heading">
        <div><b>{item.service_name}</b><span>{shortTime(item.start_time)}–{shortTime(item.end_time)}</span>{category==="special"&&<em className="service-category-label">SPECIAL</em>}</div>
        {isAdmin&&<small className={item.assignments.filter(a=>a.servant_id&&a.role!=="Assistant").length>=2?"service-ready":"service-pending"}>{item.assignments.filter(a=>a.servant_id&&a.role!=="Assistant").length}/2 required roles</small>}
       </div>
       <div className={`daily-service-role-grid roles-${roles.length}`}>
        {roles.map(role=>{
         const assignment=item.assignments.find(a=>a.role===role);
         const missing=!assignment&&role!=="Assistant";
         const optionalAssistant=role==="Assistant"&&item.status!=="published"&&!assignment;
         return <div className={`daily-service-role ${missing?"missing":optionalAssistant?"optional":""}`} key={role}>
          <span>{role}{role==="Assistant"&&item.status!=="published"?" · optional":""}</span>
          <b>{assignment?.servant_name??(role==="Assistant"?"Not assigned":"Unassigned")}</b>
         </div>;
        })}
       </div>
      </article>;
     })}
    </div>
   </section>)}
   {!dateGroups.length&&<p className="subtle">No services for this church match the selected filters.</p>}
  </section>}
 </section>;
}

export function ScheduleCard({item,isAdmin,onEdit,onDelete,onPublish,myServantId,onRequest}:{item:ScheduleView;isAdmin:boolean;onEdit:()=>void;onDelete:()=>void;onPublish:()=>void;myServantId:string;onRequest:(kind:"replacement"|"swap")=>void}){
 const own=item.assignments.find(a=>a.servant_id===myServantId&&a.confirmation_status!=="declined");
 const serviceUpcoming=isScheduleUpcoming(item.service_date,item.start_time);
 const requestWindowOpen=isServingRequestWithinCutoff(item.service_date);
 return <details className="schedule-card" open><summary className="schedule-card-summary"><div><div className="date-text">{fmtDate(item.service_date)} {isAdmin&&<span className={`status-chip ${item.status||"draft"}`}>{item.status||"draft"}</span>}</div><div className="location-text church-identity-label" style={{"--church-band":dailyChurchColor(item.location_name)} as React.CSSProperties}>{item.location_name}</div><div className={`service-title category-${dailyServiceCategory(item.service_name)}`}>{item.service_name}{dailyServiceCategory(item.service_name)==="special"&&<em className="service-category-label">SPECIAL</em>}</div><div className="time-text">{shortTime(item.start_time)} – {shortTime(item.end_time)}</div></div><ChevronDown size={19}/></summary>
  <div className="role-grid">{(item.status==="published"&&!item.assignments.some(a=>a.role==="Assistant")?["FOH","Monitor"]:ROLES).map(r=>{const a=item.assignments.find(x=>x.role===r);return <div className={`role-box ${r==="Assistant"&&item.status!=="published"?"optional":""}`} key={r}><small>{r}{r==="Assistant"&&item.status!=="published"?" · optional":""}</small><b>{a?.servant_name??"Unassigned"}</b></div>;})}</div>
  {!isAdmin&&!!own&&<div className="servant-card-actions"><div className="confirmation-line">Your confirmation: <b>{own?.confirmation_status||"pending"}</b></div>{serviceUpcoming&&<><button type="button" className="btn tiny secondary" disabled={!requestWindowOpen} onClick={()=>onRequest("replacement")}>Request replacement</button><button type="button" className="btn tiny secondary" disabled={!requestWindowOpen} onClick={()=>onRequest("swap")}>Request swap</button>{!requestWindowOpen&&<small className="request-cutoff-note">Request window closed · Deadline: {fmtDate(servingRequestDeadlineDate(item.service_date))} at 11:59 PM WIB.</small>}</>}</div>}
  {isAdmin&&<div className="card-actions"><button className="btn tiny secondary" onClick={onEdit}><Pencil size={13}/> Edit</button><button className="btn tiny secondary" onClick={onPublish}>{item.status==="published"?"Unpublish":"Publish"}</button><button className="btn tiny danger" onClick={onDelete}><Trash2 size={13}/> Delete</button></div>}
 </details>;
}

