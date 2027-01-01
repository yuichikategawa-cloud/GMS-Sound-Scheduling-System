import ServingRoleIcon from "../../../shared/components/ServingRoleIcon";
import { useState } from "react";
import type { FormEvent } from "react";
import { X, AlertTriangle, Info, CheckCircle2, ShieldCheck, ArrowLeftRight } from "lucide-react";
import type { Location, Role, ScheduleView, Servant } from "../../../types";
import { today, fmtDate, shortTime, isScheduleUpcoming } from "../../../shared/formatters";
import { ROLES } from "../constants";
import { getAvailabilityStatusForDate } from "../services/assignmentValidation";
import { countAssignedUniqueServingDaysForMonth, countUniqueServingDaysForMonth } from "../../../shared/scheduling/servingDayWorkload";

export function DirectSwapModal({source,schedules,locations,servantId,onClose,onSubmit}:{source:ScheduleView;schedules:ScheduleView[];locations:Location[];servantId:string;onClose:()=>void;onSubmit:(sourceAssignmentIds:string[],targetServantId:string,targetDate:string,targetLocationId:string,details:string)=>Promise<string|null>}){
  const dayServiceRows=schedules.filter(schedule=>schedule.service_date===source.service_date&&schedule.location_id===source.location_id&&schedule.status==="published"&&isScheduleUpcoming(schedule.service_date,schedule.start_time)).sort((a,b)=>a.start_time.localeCompare(b.start_time));
  // A swap offer represents every upcoming published service assigned to
  // the requester at this church on this date. It is independent of which
  // service row opened the dialog, so clicking Service 3 or Service 4 yields
  // the same complete source bundle.
  const sourceBundle=dayServiceRows.flatMap(schedule=>{
    const assignment=schedule.assignments.find(a=>a.servant_id===servantId&&a.id);
    return assignment?[{schedule,assignment}]:[];
  });

  const selectedSourceIds=sourceBundle.map(row=>row.assignment.id).filter((id):id is string=>Boolean(id));
  const [locationId,setLocationId]=useState("");
  const [serviceDate,setServiceDate]=useState("");
  const [targetServantId,setTargetServantId]=useState("");
  const [details,setDetails]=useState("");
  const [validationError,setValidationError]=useState("");
  const candidates=schedules.filter(schedule=>schedule.status==="published"&&isScheduleUpcoming(schedule.service_date,schedule.start_time)&&schedule.id!==source.id);
  const churchSchedules=candidates.filter(schedule=>schedule.location_id===locationId);
  const availableDates=[...new Set(churchSchedules.map(schedule=>schedule.service_date))].sort();
  const dateSchedules=churchSchedules.filter(schedule=>schedule.service_date===serviceDate);
  const targetServants=[...new Map(dateSchedules.flatMap(schedule=>schedule.assignments.filter(a=>a.id&&a.servant_id&&a.servant_id!==servantId).map(a=>[a.servant_id!,{id:a.servant_id!,name:a.servant_name}]))).values()];
  const selectedServices=dateSchedules.flatMap(schedule=>schedule.assignments.filter(a=>a.servant_id===targetServantId).map(a=>({schedule,assignment:a}))).sort((a,b)=>a.schedule.start_time.localeCompare(b.schedule.start_time));
  const sourceConflict=schedules.find(item=>item.id!==source.id&&item.service_date===source.service_date&&item.location_id!==source.location_id&&item.assignments.some(a=>a.servant_id===servantId));
  const targetConflict=targetServantId&&serviceDate?schedules.find(item=>item.service_date===serviceDate&&item.location_id!==locationId&&item.assignments.some(a=>a.servant_id===targetServantId)):null;
  // Check both servants on both exchange dates. In particular, the requester
  // must not retain an assignment at another church on the date they receive.
  const sourceBlockScheduleIds=sourceBundle.map(row=>row.schedule.id);
  const targetBlockScheduleIds=[...new Set(selectedServices.map(row=>row.schedule.id))];
  // When the exchange is on the same date, the source and target blocks are
  // moving to one another's churches. Exclude those blocks from the retained
  // cross-church conflict check; unrelated assignments at another church
  // still block the offer.
  const requesterDestinationConflict=targetServantId&&serviceDate
    ? schedules.find(item=>item.service_date===serviceDate&&item.location_id!==locationId&&
        !sourceBlockScheduleIds.includes(item.id)&&item.assignments.some(a=>a.servant_id===servantId))
    : null;
  const recipientSourceConflict=targetServantId
    ? schedules.find(item=>item.service_date===source.service_date&&item.location_id!==source.location_id&&
        !targetBlockScheduleIds.includes(item.id)&&item.assignments.some(a=>a.servant_id===targetServantId))
    : null;
  const offerBlocked=Boolean(!locationId||!serviceDate||!targetServantId||!selectedSourceIds.length||!selectedServices.length||sourceConflict||targetConflict||requesterDestinationConflict||recipientSourceConflict);
  const handleSubmit=async()=>{
    if(sourceConflict){setValidationError(`You already have a service at ${sourceConflict.location_name} on this date. You cannot offer a swap for another church on the same day.`);return;}
    if(targetConflict){setValidationError(`${targetConflict.location_name} already has this servant scheduled on that date. Please choose another date or servant.`);return;}
    if(requesterDestinationConflict){setValidationError(`You still have a service at ${requesterDestinationConflict.location_name} on the date you would receive this swap. Choose a different date or church.`);return;}
    if(recipientSourceConflict){setValidationError(`The selected servant already has a service at ${recipientSourceConflict.location_name} on the date they would receive your service. Choose another servant.`);return;}
    if(!locationId){setValidationError("Choose the church you want to swap to.");return;}
    if(!serviceDate){setValidationError("Choose a date.");return;}
    if(!targetServantId||selectedServices.length===0){setValidationError("Choose a servant with published assignments on this date.");return;}
    if(selectedServices.length>4){setValidationError("This servant has more than four services on this date. Ask an administrator to review the schedule.");return;}
    const submissionError=await onSubmit(selectedSourceIds,targetServantId,serviceDate,locationId,details);
    if(submissionError)setValidationError(submissionError);
  };
  return <div className="modal-backdrop"><section className="modal-card swap-modal">
    <div className="modal-head"><div><h2>Request a swap</h2></div><button type="button" className="icon-btn" onClick={onClose} aria-label="Close swap request"><X size={20} strokeWidth={1.75} aria-hidden="true"/></button></div>
    <div className="swap-dialog-body">
    <div className="swap-source"><div className="swap-source-heading"><b>Your services</b><span>{fmtDate(source.service_date)} · {source.location_name}</span></div><div className="swap-source-options"><div className="swap-source-primary"><strong>{source.service_name}</strong><small className="swap-service-metadata">{shortTime(source.start_time)}–{shortTime(source.end_time)} <span className="serving-role-label"><ServingRoleIcon role={sourceBundle.find(row=>row.schedule.id===source.id)?.assignment.role}/>{sourceBundle.find(row=>row.schedule.id===source.id)?.assignment.role}</span></small></div>{sourceBundle.filter(row=>row.schedule.id!==source.id).map(row=><div key={row.assignment.id} className="swap-source-option swap-source-required"><span aria-hidden="true" className="swap-source-required-mark">✓</span><span className="swap-source-copy"><strong>{row.schedule.service_name}</strong><small className="swap-service-metadata">{shortTime(row.schedule.start_time)}–{shortTime(row.schedule.end_time)} <span className="serving-role-label"><ServingRoleIcon role={row.assignment.role}/>{row.assignment.role}</span></small></span></div>)}</div></div>
    <div className="swap-flow-fields">
      <label>Church location<select value={locationId} onChange={e=>{setLocationId(e.target.value);setServiceDate("");setTargetServantId("");setValidationError("");}}><option value="">Select local church</option>{locations.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
      <label>Service date<select value={serviceDate} disabled={!locationId} onChange={e=>{setServiceDate(e.target.value);setTargetServantId("");setValidationError("");}}><option value="">Select a date</option>{availableDates.map(d=><option key={d} value={d}>{fmtDate(d)}</option>)}</select></label>
      <label className="swap-flow-service">Servant<select value={targetServantId} disabled={!serviceDate} onChange={e=>{setTargetServantId(e.target.value);setValidationError("");}}><option value="">Select servant</option>{targetServants.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    </div>
    {targetServantId&&<div className="swap-exchange-preview"><div className="swap-exchange-side"><b>You give</b><strong>{selectedSourceIds.length} service{selectedSourceIds.length===1?"":"s"}</strong><small>{source.location_name} · {fmtDate(source.service_date)}</small>{sourceBundle.filter(row=>selectedSourceIds.includes(row.assignment.id!)).map(row=><span key={row.assignment.id}>{row.schedule.service_name} · {row.schedule.location_name} · {shortTime(row.schedule.start_time)}–{shortTime(row.schedule.end_time)}</span>)}</div><div className="swap-exchange-arrow"><ArrowLeftRight size={19}/></div><div className="swap-exchange-side"><b>You receive</b><strong>{selectedServices.length} service{selectedServices.length===1?"":"s"}</strong><small>{locations.find(item=>item.id===locationId)?.name} · {fmtDate(serviceDate)}</small>{selectedServices.map(({schedule,assignment})=><span key={assignment.id}>{schedule.service_name} · {shortTime(schedule.start_time)}–{shortTime(schedule.end_time)}</span>)}</div></div>}
    {locationId&&serviceDate&&targetServants.length===0&&<p className="subtle swap-empty-state">No other servants have upcoming published assignments at this church on that date.</p>}
    <label>Note (optional)<textarea value={details} onChange={e=>setDetails(e.target.value)}/></label>
    {(validationError||sourceConflict||targetConflict||requesterDestinationConflict||recipientSourceConflict)&&<div className="swap-validation-message" role="alert"><AlertTriangle size={17}/><span>{validationError||(sourceConflict?`You already have a service at ${sourceConflict.location_name} on this date. This swap cannot be sent.`:targetConflict?`The selected servant already serves at ${targetConflict.location_name} on the target date.`:requesterDestinationConflict?`You still have a service at ${requesterDestinationConflict.location_name} on the date you would receive this swap.`:`The selected servant already serves at ${recipientSourceConflict?.location_name} on the date they would receive your service.`)}</span></div>}
    </div>
    <div className="modal-actions"><button type="button" className="btn secondary" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={handleSubmit} disabled={offerBlocked}>Send swap offer</button></div>
  </section></div>;
}

export function ScheduleModal({locations,servants,availability,preferences,schedules,editing,onClose,onSave,onSwapAssignments,error}:{locations:Location[];servants:Servant[];availability:any[];preferences:any[];schedules:ScheduleView[];editing:ScheduleView|null;onClose:()=>void;onSave:(e:FormEvent<HTMLFormElement>)=>void;onSwapAssignments:(firstAssignmentId:string,secondAssignmentId:string)=>Promise<boolean>;error:string}){
 const [serviceDate,setServiceDate]=useState(editing?.service_date??today());
 const [locationId,setLocationId]=useState(editing?.location_id??locations[0]?.id??"");
 const [serviceName,setServiceName]=useState(editing?.service_name??"");
 const [isSpecial,setIsSpecial]=useState(editing?.is_special??false);
 const [startTime,setStartTime]=useState(shortTime(editing?.start_time??"09:00"));
 const [endTime,setEndTime]=useState(shortTime(editing?.end_time??"11:00"));
 const [roleSelections,setRoleSelections]=useState<Record<Role,string>>(()=>Object.fromEntries(ROLES.map(role=>[role,editing?.assignments.find(a=>a.role===role)?.servant_id??""])) as Record<Role,string>);
 const workloadCounts=(servantId:string)=>{
  const assignedDates=schedules.filter(s=>s.assignments.some(a=>a.servant_id===servantId&&a.confirmation_status!=="declined")).map(s=>s.service_date);
  const projectedDates=schedules.filter(s=>s.id!==editing?.id&&s.assignments.some(a=>a.servant_id===servantId&&a.confirmation_status!=="declined")).map(s=>s.service_date);
  return {current:countAssignedUniqueServingDaysForMonth(assignedDates,serviceDate),projected:countUniqueServingDaysForMonth(projectedDates,serviceDate)};
 };
 const workloadDays=(servantId:string)=>workloadCounts(servantId).projected;
 const availabilityStatus=(servantId:string)=>getAvailabilityStatusForDate(servantId,serviceDate,availability,{preferences,locationId,serviceName});
 const isQualifiedAtChurch=(servant:Servant,role:Role)=>{
  const matrix=servant.qualified_roles_by_location;
  if(matrix)return Array.isArray(matrix[locationId])&&matrix[locationId].includes(role);
  return !Array.isArray(servant.qualified_roles)||servant.qualified_roles.includes(role);
 };
 const eligibilityNote=(servantId:string)=>{const prefs=preferences.filter(r=>r.servant_id===servantId&&r.active!==false&&(!r.effective_from||r.effective_from<=serviceDate)&&(!r.effective_until||r.effective_until>=serviceDate));const dow=new Date(`${serviceDate}T12:00:00`).getDay();const timeRules=prefs.filter(r=>r.rule_type==="allowed_time_window");const serviceRules=prefs.filter(r=>r.rule_type==="allowed_service_scope");const specificDateRules=preferences.filter(r=>r.servant_id===servantId&&r.active!==false&&r.rule_type==="allowed_specific_service_date"&&r.location_id===locationId&&(r.service_names??[]).includes(serviceName));const timeOk=!timeRules.length||timeRules.some(r=>(!r.days_of_week?.length||r.days_of_week.includes(dow))&&startTime>=String(r.start_time).slice(0,5)&&endTime<=String(r.end_time).slice(0,5));const serviceOk=specificDateRules.length?specificDateRules.some(r=>r.specific_service_date===serviceDate):!serviceRules.length||serviceRules.some(r=>r.location_id===locationId&&(!r.service_names?.length||r.service_names.includes(serviceName)));return !timeOk?" · OUTSIDE ALLOWED TIME":!serviceOk?" · SERVICE NOT ALLOWED":"";};
 const roleFeedback=(role:Role,servantId:string)=>{
  if(!servantId)return null;
  const blockers:string[]=[];const warnings:string[]=[];
  const status=availabilityStatus(servantId);
  const selectedServant=servants.find(person=>person.id===servantId);
  if(selectedServant&&!isQualifiedAtChurch(selectedServant,role)){
    blockers.push("Not qualified for "+role+" at "+(locations.find(location=>location.id===locationId)?.name??"this church"));
  }
  const serviceRules=selectedServant?.service_eligibility_by_location_role?.[locationId];
  const serviceRuleBlocked=Boolean(
    serviceRules &&
    Object.prototype.hasOwnProperty.call(serviceRules,role) &&
    !(serviceRules[role] ?? []).includes(serviceName)
  );
  if(serviceRuleBlocked)warnings.push("Saved service eligibility excludes this service. Admin override applies to this assignment only.");
  if(status==="unavailable")blockers.push("Marked unavailable on this date");
  else if(status==="prefer_not")warnings.push("Prefers not to serve on this date");
  if(ROLES.some(other=>other!==role&&roleSelections[other]===servantId))blockers.push("Already selected for another role in this service");
  const toMinutes=(value:string)=>Number(value.slice(0,2))*60+Number(value.slice(3,5));
  const otherChurch=schedules.find(item=>item.id!==editing?.id&&item.service_date===serviceDate&&item.location_id!==locationId&&item.assignments.some(a=>a.servant_id===servantId));
  if(otherChurch)blockers.push(`Already assigned at ${otherChurch.location_name} on this date`);
  const sameChurchSameDay=schedules.filter(item=>item.id!==editing?.id&&item.service_date===serviceDate&&item.location_id===locationId&&item.assignments.some(a=>a.servant_id===servantId));
  const overlap=sameChurchSameDay.find(item=>toMinutes(startTime)<toMinutes(item.end_time)&&toMinutes(endTime)>toMinutes(item.start_time));
  if(overlap)blockers.push(`Overlaps ${overlap.service_name} at this church`);
  const prefs=preferences.filter(rule=>rule.servant_id===servantId&&rule.active!==false&&(!rule.effective_from||rule.effective_from<=serviceDate)&&(!rule.effective_until||rule.effective_until>=serviceDate));
  const dow=new Date(`${serviceDate}T12:00:00`).getDay();
  const timeRules=prefs.filter(rule=>rule.rule_type==="allowed_time_window");
  const scopeRules=prefs.filter(rule=>rule.rule_type==="allowed_service_scope");
  const specificDateRules=preferences.filter(rule=>rule.servant_id===servantId&&rule.active!==false&&rule.rule_type==="allowed_specific_service_date"&&rule.location_id===locationId&&(rule.service_names??[]).includes(serviceName));
  if(timeRules.length&&!timeRules.some(rule=>(!rule.days_of_week?.length||rule.days_of_week.includes(dow))&&startTime>=String(rule.start_time).slice(0,5)&&endTime<=String(rule.end_time).slice(0,5)))blockers.push("Outside saved serving day/time restrictions");
  const serviceAllowed=specificDateRules.length?specificDateRules.some(rule=>rule.specific_service_date===serviceDate):!scopeRules.length||scopeRules.some(rule=>rule.location_id===locationId&&(!rule.service_names?.length||rule.service_names.includes(serviceName)));
  if(!serviceAllowed)blockers.push(specificDateRules.length?"Outside specific-date serving eligibility":"Outside saved church/service restrictions");
  const days=workloadDays(servantId);
  if(days>=5)warnings.push(`High workload: ${days} projected unique serving days this month`);
  const softLimit=selectedServant?.monthly_serving_day_soft_limit;
  if(typeof softLimit==="number"&&days>softLimit)warnings.push(`Soft limit exceeded: ${days}/${softLimit} days this month. Advisory only.`);
  return {blockers,warnings,status};
 };

 const getSameDaySwapProposal=(role:Role,servantId:string)=>{
  if(!editing||editing.status!=="published"||editing.service_date!==serviceDate||editing.location_id!==locationId||!servantId)return null;
  if(!isScheduleUpcoming(editing.service_date,editing.start_time))return null;
  const sourceAssignment=editing.assignments.find(a=>a.role===role&&a.servant_id&&a.servant_id!==servantId&&a.id);
  if(!sourceAssignment?.id)return null;
  // Offer a one-row swap only when neither servant has another assignment that date.
  const sourceRows=schedules.flatMap(schedule=>schedule.service_date===serviceDate?schedule.assignments.filter(a=>a.servant_id===sourceAssignment.servant_id).map(assignment=>({schedule,assignment})):[]);
  const targetRows=schedules.flatMap(schedule=>schedule.service_date===serviceDate?schedule.assignments.filter(a=>a.servant_id===servantId).map(assignment=>({schedule,assignment})):[]);
  if(sourceRows.length!==1||targetRows.length!==1)return null;
  const target=targetRows[0];
  if(target.schedule.id===editing.id||target.schedule.location_id===locationId||target.schedule.status!=="published"||!target.assignment.id||!isScheduleUpcoming(target.schedule.service_date,target.schedule.start_time))return null;
  const selectedPerson=servants.find(person=>person.id===servantId);
  const currentPerson=servants.find(person=>person.id===sourceAssignment.servant_id);
  const isQualifiedAt=(person:Servant|undefined,targetRole:Role,targetLocationId:string)=>{
    if(!person)return false;
    const matrix=person.qualified_roles_by_location;
    return matrix
      ? Array.isArray(matrix[targetLocationId])&&matrix[targetLocationId].includes(targetRole)
      : !Array.isArray(person.qualified_roles)||person.qualified_roles.includes(targetRole);
  };
  if(!isQualifiedAt(selectedPerson,role,locationId)||!isQualifiedAt(currentPerson,target.assignment.role,target.schedule.location_id))return null;
  return {sourceAssignment,targetSchedule:target.schedule,targetAssignment:target.assignment};
 };
 return <div className="modal-backdrop"><form className="modal-card" onSubmit={onSave}><div className="modal-head"><div><h2>{editing?"Edit service assignment":"Add service assignment"}</h2><p className="subtle">Add a regular or special service on any date, including weekdays. FOH and Monitor are required; Assistant is optional.</p></div><button type="button" className="icon-btn" onClick={onClose}><X/></button></div>
  <div className="form-grid"><label>Date<input name="service_date" type="date" required value={serviceDate} onChange={e=>setServiceDate(e.target.value)}/></label><label>Location<select name="location_id" required value={locationId} onChange={e=>setLocationId(e.target.value)}>{locations.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
   <label className="wide">Service name<input name="service_name" required value={serviceName} onChange={e=>setServiceName(e.target.value)} placeholder="e.g. Sunday Service, Christmas Celebration"/></label><label>Start time<input name="start_time" type="time" required value={startTime} onChange={e=>setStartTime(e.target.value)}/></label><label>End time<input name="end_time" type="time" required value={endTime} onChange={e=>setEndTime(e.target.value)}/></label>
   {ROLES.map(r=>{const selectedId=roleSelections[r]??"";const feedback=roleFeedback(r,selectedId);const swap=getSameDaySwapProposal(r,selectedId);return <label className="wide role-assignment-field" key={r}>{r}{r==="Assistant"?" (optional)":" (required)"}<select name={r} required={r!=="Assistant"} value={selectedId} onChange={e=>setRoleSelections(current=>({...current,[r]:e.target.value}))}><option value="">{r==="Assistant"?"Not assigned":"Select servant"}</option>{servants.filter(p=>isQualifiedAtChurch(p,r)||selectedId===p.id).map(p=>{const av=availabilityStatus(p.id);const workload=workloadCounts(p.id);const days=workload.projected;const softLimit=p.monthly_serving_day_soft_limit;const limitLabel=typeof softLimit==="number"&&days>softLimit?` · SOFT LIMIT ${days}/${softLimit}`:"";const workloadLabel=workload.current===days?` · ${workload.current} scheduled days this month`:` · ${workload.current} scheduled days → ${days} if assigned`;const label=av==="unavailable"?" · UNAVAILABLE":av==="prefer_not"?" · PREFER NOT TO SERVE":av==="available"?" · Available":"";const eligibility=eligibilityNote(p.id);const serviceRules=p.service_eligibility_by_location_role?.[locationId];const serviceRuleBlocked=Boolean(serviceRules&&Object.prototype.hasOwnProperty.call(serviceRules,r)&&!(serviceRules[r]??[]).includes(serviceName));const serviceOverrideLabel=serviceRuleBlocked?" · SERVICE RESTRICTION OVERRIDE":"";return <option key={p.id} value={p.id}>{p.full_name}{label}{eligibility}{serviceOverrideLabel}{workloadLabel}{limitLabel}</option>;})}</select>{feedback?.blockers.length?<small className="assignment-field-feedback blocked"><AlertTriangle size={13}/><span>{feedback.blockers.join(" · ")}</span></small>:feedback?.warnings.length?<small className="assignment-field-feedback warning"><Info size={13}/><span>{feedback.warnings.join(" · ")}</span></small>:feedback?.status==="available"?<small className="assignment-field-feedback clear"><CheckCircle2 size={13}/><span>Available on this date</span></small>:null}{swap&&<button type="button" className="bulk-swap-action schedule-inline-swap-action" onClick={async event=>{event.preventDefault();event.stopPropagation();const ok=await onSwapAssignments(swap.sourceAssignment.id!,swap.targetAssignment.id!);if(ok)onClose();}}><ArrowLeftRight size={13}/> Swap with {swap.targetAssignment.servant_name} at {swap.targetSchedule.location_name}</button>}{swap&&<small className="schedule-inline-swap-note">This exchanges both complete same-day assignment blocks. They may be at the same church or different churches; the database rechecks availability, qualifications, preferences, overlaps, consecutive days and workload rules before applying.</small>}</label>;})}
  </div><label className="wide special-service-toggle"><input type="checkbox" name="is_special" checked={isSpecial} onChange={e=>setIsSpecial(e.target.checked)}/><span><b>Special / one-off service</b><small>Use the dedicated amber-gold schedule styling, regardless of the service name.</small></span></label><div className="availability-guidance"><div className="availability-guidance-title"><ShieldCheck size={17}/><b>Assignment guidance</b></div><p>Servant options include only people qualified for the selected role at this church. Workload counts unique serving dates across the entire selected calendar month, including later dates already assigned.</p><p>Unavailable servants and high-workload selections are checked again before saving.</p></div>{error&&<div className="schedule-error" role="alert"><AlertTriangle size={18}/><span>{error}</span></div>}<div className="modal-actions"><button type="button" className="btn secondary" onClick={onClose}>Cancel</button><button className="btn primary">Save assignment</button></div>
 </form></div>;
}

