import ServingRoleIcon from "../../../shared/components/ServingRoleIcon";
import ChapelIcon from "../../../shared/components/ChapelIcon";
import { useEffect, useMemo, useRef, useState } from "react";
import NumberFlow from "@number-flow/react";
import { dailyChurchColor, dailyServiceCategory } from "../services/dailyDisplay";
import { CalendarDays, Pencil, Trash2, ChevronDown, ChevronUp, AlertTriangle, Info, Check, CheckCircle2 } from "lucide-react";
import type { Role, ScheduleView } from "../../../types";
import { fmtDate, isScheduleUpcoming, isServingRequestWithinCutoff, servingRequestDeadlineDate, shortTime } from "../../../shared/formatters";
import { ROLES } from "../constants";
import { countUpcomingUniqueServingDaysForMonth, getMonthlyServingDayCarouselMonths } from "../../../shared/scheduling/servingDayWorkload";

function CalendarDateTile({date,className="calendar-date-tile"}:{date:string;className?:string}){
 const month=new Intl.DateTimeFormat("en-US",{month:"short",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));
 return <span className={className} aria-hidden="true"><span>{month}</span><strong>{Number(date.slice(8,10))}</strong></span>;
}

export function MyUpcomingAssignments({items,servantId,onRequest}:{items:ScheduleView[];servantId:string;onRequest:(s:ScheduleView,kind:"replacement"|"swap")=>void}){
 const actionable=(s:ScheduleView)=>isScheduleUpcoming(s.service_date,s.start_time);
 const requestWindowOpen=(s:ScheduleView)=>isServingRequestWithinCutoff(s.service_date);
 const grouped=[...new Map(items.map(s=>[s.location_id,{id:s.location_id,name:s.location_name}])).values()];
 return <section className="my-upcoming-panel"><div className="my-upcoming-panel-head"><div className="my-upcoming-heading-copy"><h3>Upcoming assignments</h3><p className="subtle">{items.length} {items.length===1?"assignment":"assignments"}</p></div><details className="my-upcoming-policy"><summary aria-label="Assignment information" title="Assignment information"><Info size={20} aria-hidden="true"/></summary><div className="my-upcoming-policy-copy"><strong>Assignment information</strong><p>Assignments are automatically confirmed one calendar day before service. Swap and replacement requests close three days before service at 11:59 PM WIB.</p></div></details></div>{!items.length?<p className="my-upcoming-empty">You have no upcoming published assignments.</p>:grouped.map(location=><div className="my-upcoming-location" key={location.id} style={{"--church-band":dailyChurchColor(location.name)} as React.CSSProperties}><h4><ChapelIcon size={18}/>{location.name}</h4><div className="my-upcoming-list">{items.filter(s=>s.location_id===location.id).map(s=>{const own=s.assignments.find(a=>a.servant_id===servantId);const category=dailyServiceCategory(s.service_name,s.is_special);return <article className={`my-upcoming-item category-${category}`} key={s.id}><div className="my-upcoming-info"><span className="my-upcoming-date">{fmtDate(s.service_date)}</span><b className="type-heading">{s.service_name}{category==="special"&&<em className="service-category-label">SPECIAL</em>}</b><span className="my-upcoming-metadata"><span>{shortTime(s.start_time)}–{shortTime(s.end_time)}</span><strong className="serving-role-label"><ServingRoleIcon role={own?.role}/>{own?.role??"Assigned"}</strong></span></div>{actionable(s)&&<div className="my-upcoming-actions"><button type="button" className="btn tiny secondary request-swap-action" disabled={!requestWindowOpen(s)} onClick={()=>onRequest(s,"swap")}>Request swap</button><button type="button" className="btn tiny secondary request-replacement-action" disabled={!requestWindowOpen(s)} onClick={()=>onRequest(s,"replacement")}>Request replacement</button>{!requestWindowOpen(s)&&<small className="request-cutoff-note">Request window closed · Deadline: {fmtDate(servingRequestDeadlineDate(s.service_date))} at 11:59 PM WIB.</small>}</div>}</article>;})}</div></div>)}</section>;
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
  const [reduceMotion,setReduceMotion] = useState(() => document.documentElement.dataset.reduceMotion === "true" || window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(media.matches || document.documentElement.dataset.reduceMotion === "true");
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement,{attributes:true,attributeFilter:["data-reduce-motion"]});
    media.addEventListener("change",sync);
    sync();
    return () => { observer.disconnect(); media.removeEventListener("change",sync); };
  },[]);
  const [activeMonthKey, setActiveMonthKey] = useState(currentMonthKey);
  const [slideDirection, setSlideDirection] = useState<"forward" | "backward">("forward");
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

  const moveMonth = (direction: -1 | 1) => {
    const nextMonth = availableMonths[activeMonthIndex + direction];
    if (!nextMonth) return;
    setSlideDirection(direction > 0 ? "forward" : "backward");
    setActiveMonthKey(nextMonth);
  };
  const indicatorStart = Math.max(0, Math.min(activeMonthIndex - 2, availableMonths.length - 5));
  const indicatorMonths = availableMonths.slice(indicatorStart, indicatorStart + 5);

  return <section className="my-schedule-summary">
  <div
    className="my-days-card"
    onKeyDown={event => {
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        moveMonth(event.key === "ArrowDown" ? 1 : -1);
      }
    }}
    tabIndex={0}
    role="group"
    aria-roledescription="carousel"
    aria-label={`Upcoming serving days for ${displayedMonthLabel}. Swipe up for the next month or down for the previous month.`}
  >
    <div className="my-days-card-heading">
      <CalendarDays size={16} aria-hidden="true" />
      <span className="my-schedule-label">Upcoming serving days</span>
    </div>
    <div className="my-days-carousel-body">
      <div className="my-days-slide-stage">
        <div key={displayedMonthKey} className={`my-days-slide my-days-slide-${slideDirection}`}>
          <div className="my-days-metric"><strong className="type-heading" aria-live="polite"><NumberFlow value={servingDaysCount} locales="en-US" animated={!reduceMotion} /></strong><span>days</span></div>
          <small aria-live="polite">{displayedMonthLabel}</small>
        </div>
      </div>
      {availableMonths.length > 1 && <div className="my-days-navigation"
        onTouchStart={event => {
          const touch = event.changedTouches[0];
          swipeStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchEnd={event => {
          const touch = event.changedTouches[0];
          const start = swipeStart.current;
          swipeStart.current = null;
          if (!start || !touch) return;
          const deltaY = start.y - touch.clientY;
          const deltaX = start.x - touch.clientX;
          if (Math.abs(deltaY) < 45 || Math.abs(deltaY) < Math.abs(deltaX) * 1.2) return;
          moveMonth(deltaY > 0 ? 1 : -1);
        }}
        onTouchCancel={() => { swipeStart.current = null; }}>
        <div className="my-days-position" aria-hidden="true">
          {indicatorMonths.map(monthKey => <span key={monthKey} className={`my-days-position-dot${monthKey === displayedMonthKey ? " active" : ""}`} />)}
        </div>
        <div className="my-days-month-controls" role="group" aria-label="Browse months">
          <button type="button" aria-label="Previous month" title="Previous month" disabled={activeMonthIndex === 0} onClick={() => moveMonth(-1)}><ChevronUp size={16} aria-hidden="true" /></button>
          <button type="button" aria-label="Next month" title="Next month" disabled={activeMonthIndex >= availableMonths.length - 1} onClick={() => moveMonth(1)}><ChevronDown size={16} aria-hidden="true" /></button>
        </div>
      </div>}
    </div>
    <small className="my-days-description">Unique upcoming serving dates</small>
  </div>
  <div className="my-next-card" style={first?{"--church-band":dailyChurchColor(first.location_name)} as React.CSSProperties:undefined}><div className="my-next-heading"><CalendarDays size={17}/><b>My next serving schedule</b></div>
   {first?<><div className="my-next-date"><CalendarDateTile date={first.service_date} className="my-next-date-tile"/><div className="my-next-date-copy"><b className="type-heading" aria-label={fmtDate(first.service_date)}>{new Intl.DateTimeFormat("en-US",{weekday:"long",timeZone:"UTC"}).format(new Date(first.service_date+"T00:00:00Z"))}{first.service_date.slice(0,4)!==new Intl.DateTimeFormat("en-US",{year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date())?` · ${first.service_date.slice(0,4)}`:""}</b><span>{upcoming.length} serving {upcoming.length===1?"assignment":"assignments"}</span></div></div>{[...new Map(upcoming.map(item=>[item.location_id,{id:item.location_id,name:item.location_name}])).values()].map(location=><div className="my-next-day-group" key={location.id}><b className="church-identity-label" style={{"--church-band":dailyChurchColor(location.name)} as React.CSSProperties}><ChapelIcon size={16}/>{location.name}</b>{upcoming.filter(item=>item.location_id===location.id).map(item=>{const role=item.assignments.find(assignment=>assignment.servant_id===servantId)?.role;return <div className={`my-next-service category-${dailyServiceCategory(item.service_name,item.is_special)}`} key={item.id}><div className="my-next-service-copy"><b>{item.service_name}</b><div className="my-next-metadata"><span>{shortTime(item.start_time)}–{shortTime(item.end_time)}</span><span className="my-next-role"><strong className="serving-role-label"><ServingRoleIcon role={role}/>{role??"Assigned"}</strong></span></div></div></div>;})}</div>)}</>:<p className="my-next-empty">No upcoming published assignment.</p>}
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
  <summary className="daily-head"><div className="daily-head-copy"><CalendarDateTile date={date}/><div className="calendar-date-copy"><div className="daily-date type-heading"><span className="daily-date-full">{dayLabel}</span><span className="daily-date-compact">{compactDayLabel}</span></div><div className="daily-subtitle">{items.length} services · {locations.length} {locations.length===1?"location":"locations"}</div></div></div><div className="daily-head-right">{isAdmin&&<div className={`coverage-pill ${assigned>=required?"complete":"pending"}`}>{assigned}/{required} required roles filled</div>}<ChevronDown size={19}/></div></summary>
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
       <div className="calendar-timeline-time"><span>{shortTime(item.start_time)}</span><span>{shortTime(item.end_time)}</span></div><div className="calendar-timeline-marker" aria-hidden="true"/><div className="calendar-timeline-content"><div className="daily-service-card-heading">
        <div><b>{item.service_name}</b>{item.service_name.trim().toLowerCase()!==category&&<em className="service-category-label">{category==="special"?"SPECIAL":category==="vss"?"VSS":category==="aog"?"AOG":"Regular service"}</em>}</div>
        {isAdmin&&<small className={item.assignments.filter(a=>a.servant_id&&a.role!=="Assistant").length>=2?"service-ready":"service-pending"}>{item.assignments.filter(a=>a.servant_id&&a.role!=="Assistant").length}/2 required roles</small>}
       </div>
       <div className={`daily-service-role-grid roles-${roles.length}`}>
        {roles.map(role=>{
          const assignment=item.assignments.find(a=>a.role===role);
          const missing=!assignment&&role!=="Assistant";
          const optionalAssistant=role==="Assistant"&&item.status!=="published"&&!assignment;
          return <div className={`daily-service-role ${missing?"missing":optionalAssistant?"optional":""}`} key={role}>
           <span className="serving-role-label"><ServingRoleIcon role={role}/>{role}{role==="Assistant"&&item.status!=="published"?" · optional":""}</span>
           <b>{assignment?.servant_name??(role==="Assistant"?"Not assigned":"Unassigned")}</b>
          </div>;
        })}
       </div></div>
      </article>;
    })}
   </div>
  </section>}
 </details>;
}


function missingRequiredRoles(item:ScheduleView){return (["FOH","Monitor"] as const).filter(role=>!item.assignments.some(a=>a.role===role&&!!a.servant_id)).length;}

export function MonthlyChurchOverview({groups,isAdmin=true,preferredLocationId,onLocationChange,churchLocations}:{churchLocations?:Array<{id:string;name:string}>;groups:Array<{date:string;items:ScheduleView[]}>;isAdmin?:boolean;preferredLocationId?:string;onLocationChange?:(id:string)=>void}){
 const locations=[...(churchLocations??[...new Map(groups.flatMap(group=>group.items.map(item=>[item.location_id,{id:item.location_id,name:item.location_name}]))).values()])].sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 const [activeLocationId,setActiveLocationId]=useState(locations[0]?.id??"");
 const activeLocation=locations.find(location=>location.id===(preferredLocationId||activeLocationId))??locations[0];
 const churchItems=activeLocation?groups.flatMap(group=>group.items.filter(item=>item.location_id===activeLocation.id).map(item=>({...item,service_date:group.date}))).sort((a,b)=>a.service_date.localeCompare(b.service_date)||a.start_time.localeCompare(b.start_time)):[];
 const churchHasAssistant=churchItems.some(item=>(isAdmin&&item.status!=="published")||item.assignments.some(a=>a.role==="Assistant"&&!!a.servant_id));
 const dateGroups=[...new Map(churchItems.map(item=>[item.service_date,{date:item.service_date,items:churchItems.filter(candidate=>candidate.service_date===item.service_date)}])).values()];
 return <section className="monthly-church-overview published-church-overview" aria-label="Monthly schedule grouped by church">
  <nav className="monthly-church-tabs" role="tablist" aria-label="Church locations">
   {locations.map(location=>{
    return <button type="button" role="tab" aria-selected={activeLocation?.id===location.id} className={activeLocation?.id===location.id?"selected":""} key={location.id} onClick={()=>{setActiveLocationId(location.id);onLocationChange?.(location.id);}}>
     <b>{location.name.replace(/^GMS\s+/i,"")}</b>
    </button>;
   })}
  </nav>
  {isAdmin&&activeLocation&&churchItems.length>0&&<p className="published-week-count">{churchItems.length} {churchItems.length===1?"service":"services"} at {activeLocation.name.replace(/^GMS\s+/i,"")}</p>}
  {activeLocation&&<section className={`monthly-church-content published-timeline${churchHasAssistant?" has-assistant":""}`} role="tabpanel" aria-label={activeLocation.name+" monthly schedule"}>
   {dateGroups.map(group=>{const incomplete=group.items.filter(item=>missingRequiredRoles(item)>0).length;return <section className="monthly-church-date" key={group.date}>
    <h4><CalendarDateTile date={group.date}/><span className="calendar-date-copy"><strong><time dateTime={group.date} aria-label={fmtDate(group.date)}>{new Intl.DateTimeFormat("en-US",{weekday:"long",timeZone:"UTC"}).format(new Date(group.date+"T00:00:00Z"))}{group.date.slice(0,4)!==new Intl.DateTimeFormat("en-US",{year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date())?` · ${group.date.slice(0,4)}`:""}</time></strong><span>{group.items.length} {group.items.length===1?"service":"services"}</span></span>{isAdmin&&<span className={`calendar-coverage-summary ${incomplete?"is-incomplete":"is-complete"}`} >{incomplete?<AlertTriangle size={16} aria-hidden="true"/>:<CheckCircle2 size={16} aria-hidden="true"/>}<span>{incomplete?`${incomplete} ${incomplete===1?"service":"services"} incomplete`:"All roles assigned"}</span></span>}</h4>
    <div className="daily-service-cards">
     {group.items.map(item=>{
      const category=dailyServiceCategory(item.service_name);
      const missingCount=missingRequiredRoles(item);
      const assistantAssigned=item.assignments.some(a=>a.role==="Assistant"&&!!a.servant_id);
      const showAssistant=item.status!=="published"||assistantAssigned;
      const roles:Role[]=(isAdmin?showAssistant:churchHasAssistant)?["FOH","Monitor","Assistant"]:["FOH","Monitor"];
      return <article className={`daily-service-card category-${category}`} key={item.id} style={{"--church-band":dailyChurchColor(activeLocation.name)} as React.CSSProperties}>
       <div className="calendar-timeline-time"><span>{shortTime(item.start_time)}</span><span>{shortTime(item.end_time)}</span></div><div className="calendar-timeline-marker" aria-hidden="true"/><div className="calendar-timeline-content"><div className="daily-service-card-heading">
        <div><b>{item.service_name}</b>{(category==="special"&&!/special/i.test(item.service_name))&&<em className="service-category-label">{category==="special"?"SPECIAL":category==="vss"?"VSS":category==="aog"?"AOG":"Regular service"}</em>}</div>
        {isAdmin&&<span className={`calendar-row-coverage ${missingCount?"is-incomplete":"is-complete"}`} aria-label={missingCount?undefined:"All required roles assigned"} role={missingCount?undefined:"img"}>{missingCount?<><AlertTriangle size={16} aria-hidden="true"/><span>{missingCount} {missingCount===1?"role":"roles"} unassigned</span></>:<Check size={16} aria-hidden="true"/>}</span>}
       </div>
       <div className={`daily-service-role-grid roles-${roles.length}`}>
        {roles.map(role=>{
         const assignment=item.assignments.find(a=>a.role===role);
         if(!isAdmin&&role==="Assistant"&&!assistantAssigned)return null;
         const missing=!assignment?.servant_id&&role!=="Assistant";
         const optionalAssistant=role==="Assistant"&&item.status!=="published"&&!assignment;
         return <div className={`daily-service-role ${missing?"missing":optionalAssistant?"optional":""}`} key={role}>
          <span className="serving-role-label"><ServingRoleIcon role={role}/>{role}{role==="Assistant"&&item.status!=="published"?" · optional":""}</span>
          <b>{assignment?.servant_name??(role==="Assistant"?"Not assigned":"Unassigned")}</b>
         </div>;
        })}
       </div></div>
      </article>;
     })}
    </div>
   </section>})}
   {!dateGroups.length&&<p className="subtle">No matching services</p>}
  </section>}
 </section>;
}

export function ScheduleCard({item,isAdmin,onEdit,onDelete,onPublish,myServantId,onRequest}:{item:ScheduleView;isAdmin:boolean;onEdit:()=>void;onDelete:()=>void;onPublish:()=>void;myServantId:string;onRequest:(kind:"replacement"|"swap")=>void}){
 const own=item.assignments.find(a=>a.servant_id===myServantId);
 return <details className="schedule-card" open><summary className="schedule-card-summary"><div><div className="date-text">{fmtDate(item.service_date)} {isAdmin&&<span className={`status-chip ${item.status||"draft"}`}>{item.status||"draft"}</span>}</div><div className="location-text church-identity-label" style={{"--church-band":dailyChurchColor(item.location_name)} as React.CSSProperties}>{item.location_name}</div><div className={`service-title type-heading category-${dailyServiceCategory(item.service_name)}`}>{item.service_name}{dailyServiceCategory(item.service_name)==="special"&&<em className="service-category-label">SPECIAL</em>}</div><div className="time-text">{shortTime(item.start_time)} – {shortTime(item.end_time)}</div></div><ChevronDown size={19}/></summary>
  <div className="role-grid">{(item.status==="published"&&!item.assignments.some(a=>a.role==="Assistant")?["FOH","Monitor"]:ROLES).map(r=>{const a=item.assignments.find(x=>x.role===r);return <div className={`role-box ${r==="Assistant"&&item.status!=="published"?"optional":""}`} key={r}><small>{r}{r==="Assistant"&&item.status!=="published"?" · optional":""}</small><b>{a?.servant_name??"Unassigned"}</b></div>;})}</div>
  {!isAdmin&&!!own&&<div className="servant-card-actions"><div className="confirmation-line">Your confirmation: <b>{own?.confirmation_status||"pending"}</b></div>{isScheduleUpcoming(item.service_date,item.start_time)&&<><button type="button" className="btn tiny secondary request-replacement-action" disabled={!isServingRequestWithinCutoff(item.service_date)} onClick={()=>onRequest("replacement")}>Request replacement</button><button type="button" className="btn tiny secondary request-swap-action" disabled={!isServingRequestWithinCutoff(item.service_date)} onClick={()=>onRequest("swap")}>Request swap</button>{!isServingRequestWithinCutoff(item.service_date)&&<small className="request-cutoff-note">Request window closed · Deadline: {fmtDate(servingRequestDeadlineDate(item.service_date))} at 11:59 PM WIB.</small>}</>}</div>}
  {isAdmin&&<div className="card-actions"><button className="btn tiny secondary" onClick={onEdit}><Pencil size={13}/> Edit</button><button className="btn tiny secondary" onClick={onPublish}>{item.status==="published"?"Unpublish":"Publish"}</button><button className="btn tiny danger" onClick={onDelete}><Trash2 size={13}/> Delete</button></div>}
 </details>;
}

