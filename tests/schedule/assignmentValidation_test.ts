/// <reference lib="deno.ns" />
import { validateScheduleAssignment, type ScheduleAssignmentValidationInput } from "../../src/features/schedule/services/assignmentValidation.ts";
import type { ScheduleView } from "../../src/types.ts";
function assertEqual(actual: unknown, expected: unknown, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(message + "\nExpected: " + JSON.stringify(expected) + "\nActual: " + JSON.stringify(actual));
}
function createSchedule(id:string,date:string,location:string,start:string,end:string,servants:string[]=[]):ScheduleView {
  return {id,service_date:date,location_id:location,service_name:"Sunday Service",start_time:start,end_time:end,status:"draft",location_name:location,
    assignments:servants.map((servant_id,index)=>({id:`${id}-assignment-${index+1}`,role:index===0?"FOH":"Monitor",servant_id,servant_name:servant_id,confirmation_status:"pending"}))};
}
const base:ScheduleAssignmentValidationInput={selected:[{role:"FOH",id:"servant-a"},{role:"Monitor",id:"servant-b"}],serviceDate:"2026-11-08",locationId:"loc-as",serviceName:"Sunday Service",startTime:"09:00",endTime:"11:00",schedules:[],availability:[],preferences:[]};
Deno.test("assignment validation accepts distinct manual selections without restrictions",()=>assertEqual(validateScheduleAssignment(base),{duplicateServantId:null,blockedServantIds:[],crossChurchConflicts:[],overlappingConflicts:[],unavailableServantIds:[],preferNotServantIds:[],highWorkload:[]},"Unrestricted assignment should pass."));
Deno.test("assignment validation identifies duplicate servant role selection",()=>assertEqual(validateScheduleAssignment({...base,selected:[{role:"FOH",id:"servant-a"},{role:"Monitor",id:"servant-a"}]}).duplicateServantId,"servant-a","Duplicate servant must be identified."));
Deno.test("assignment validation blocks cross-church same-day assignments",()=>assertEqual(validateScheduleAssignment({...base,schedules:[createSchedule("other",base.serviceDate,"loc-bsd","17:00","19:00",["servant-a"])]}).crossChurchConflicts.map(x=>x.servantId),["servant-a"],"Cross-church assignment must be blocked regardless of time."));
Deno.test("assignment validation detects overlapping services at same church",()=>assertEqual(validateScheduleAssignment({...base,schedules:[createSchedule("overlap",base.serviceDate,base.locationId,"10:30","12:00",["servant-a"])]}).overlappingConflicts.map(x=>x.schedule.id),["overlap"],"Overlapping service must be reported."));
Deno.test("assignment validation permits adjacent services",()=>assertEqual(validateScheduleAssignment({...base,schedules:[createSchedule("adjacent",base.serviceDate,base.locationId,"11:00","12:00",["servant-a"])]}).overlappingConflicts,[],"Adjacent services are valid."));
Deno.test("assignment validation blocks unavailable servants",()=>assertEqual(validateScheduleAssignment({...base,availability:[{servant_id:"servant-a",service_date:base.serviceDate,status:"unavailable"}]}).unavailableServantIds,["servant-a"],"Unavailable servant must be blocked."));
Deno.test("prefer-not availability is a warning rather than a hard block",()=>{const r=validateScheduleAssignment({...base,availability:[{servant_id:"servant-a",service_date:base.serviceDate,status:"prefer_not"}]});assertEqual(r.preferNotServantIds,["servant-a"],"Prefer-not warning should be returned.");assertEqual(r.unavailableServantIds,[],"Prefer-not is not a hard block.");});
Deno.test("assignment validation warns at five distinct serving days in prior 30 days",()=>{const dates=["2026-10-10","2026-10-11","2026-10-12","2026-10-13","2026-10-14"];const schedules=dates.map((d,i)=>createSchedule(`day-${i}`,d,"loc-as","09:00","11:00",["servant-a"]));assertEqual(validateScheduleAssignment({...base,schedules}).highWorkload,[{servantId:"servant-a",days:5}],"Five recent serving days must warn.");});
Deno.test("assignment validation does not warn below five-day threshold",()=>{const dates=["2026-10-10","2026-10-11","2026-10-12","2026-10-13"];const schedules=dates.map((d,i)=>createSchedule(`day-${i}`,d,"loc-as","09:00","11:00",["servant-a"]));assertEqual(validateScheduleAssignment({...base,schedules}).highWorkload,[],"Four days remain below threshold.");});
Deno.test("assignment validation excludes schedule being edited from conflicts",()=>{const current=createSchedule("editing",base.serviceDate,base.locationId,"08:00","10:00",["servant-a"]);const r=validateScheduleAssignment({...base,schedules:[current],editingScheduleId:"editing"});assertEqual(r.overlappingConflicts,[],"Editing schedule excluded from overlap.");assertEqual(r.crossChurchConflicts,[],"Editing schedule excluded from cross-church check.");});
Deno.test("assignment validation does not mutate input collections",()=>{const input={...base,selected:base.selected.map(x=>({...x})),schedules:[createSchedule("history","2026-10-10","loc-as","09:00","11:00",["servant-a"])],availability:[{servant_id:"servant-a",service_date:base.serviceDate,status:"prefer_not"}],preferences:[{servant_id:"servant-a",rule_type:"allowed_service_scope",location_id:"loc-as",service_names:["Sunday Service"]}]};const before=JSON.stringify(input);validateScheduleAssignment(input);assertEqual(JSON.stringify(input),before,"Inputs must not be mutated.");});
Deno.test("assignment validation preserves serving-preference eligibility rules",()=>{const r=validateScheduleAssignment({...base,selected:[{role:"FOH",id:"servant-a"}],preferences:[{servant_id:"servant-a",rule_type:"allowed_service_scope",location_id:"loc-bsd",service_names:["Youth Service"]}]});assertEqual(r.blockedServantIds,["servant-a"],"Saved preference remains a hard restriction.");});


Deno.test("an explicit available date overrides a recurring unavailable virtual row only for that date",()=>{
  const serviceDate=base.serviceDate;
  const result=validateScheduleAssignment({...base,selected:[{role:"FOH",id:"servant-a"}],availability:[
    {servant_id:"servant-a",service_date:serviceDate,status:"available"},
    {servant_id:"servant-a",service_date:serviceDate,status:"unavailable",is_recurring:true},
    {servant_id:"servant-a",service_date:"2026-11-15",status:"unavailable",is_recurring:true},
  ]});
  assertEqual(result.unavailableServantIds,[],"The dated available submission must beat the matching recurring restriction.");
  assertEqual(result.blockedServantIds,[],"Recurring availability must not be misreported as a serving-preference block.");
});

Deno.test("a dated unavailable submission remains blocking even if a recurring row says available",()=>{
  const result=validateScheduleAssignment({...base,selected:[{role:"FOH",id:"servant-a"}],availability:[
    {servant_id:"servant-a",service_date:base.serviceDate,status:"unavailable"},
    {servant_id:"servant-a",service_date:base.serviceDate,status:"available",is_recurring:true},
  ]});
  assertEqual(result.unavailableServantIds,["servant-a"],"An explicit unavailable submission remains a hard block.");
});


Deno.test("an exact-date church/service eligibility rule overrides recurring unavailability only for that service",()=>{
  const serviceDate="2026-12-05";
  const preferences=[{
    servant_id:"servant-a",
    active:true,
    rule_type:"allowed_specific_service_date",
    specific_service_date:serviceDate,
    location_id:"loc-karawaci",
    service_names:["AOG"],
  }];
  const availability=[
    {servant_id:"servant-a",service_date:serviceDate,status:"unavailable",is_recurring:true},
  ];
  const allowed=validateScheduleAssignment({
    ...base, selected:[{role:"FOH",id:"servant-a"}],
    serviceDate,locationId:"loc-karawaci",serviceName:"AOG",
    startTime:"16:00",endTime:"18:00",availability,preferences,
  });
  assertEqual(allowed.unavailableServantIds,[],"The exact-date AOG/Karawaci preference must override recurring unavailability.");
  assertEqual(allowed.blockedServantIds,[],"The exact-date exception should remain eligible for this service.");

  const otherService=validateScheduleAssignment({
    ...base, selected:[{role:"FOH",id:"servant-a"}],
    serviceDate,locationId:"loc-karawaci",serviceName:"Service 1",
    startTime:"09:00",endTime:"11:00",availability,preferences,
  });
  assertEqual(otherService.unavailableServantIds,["servant-a"],"The exception must not clear recurring unavailability for another service.");

  const otherChurch=validateScheduleAssignment({
    ...base, selected:[{role:"FOH",id:"servant-a"}],
    serviceDate,locationId:"loc-bsd",serviceName:"AOG",
    startTime:"16:00",endTime:"18:00",availability,preferences,
  });
  assertEqual(otherChurch.unavailableServantIds,["servant-a"],"The exception must not clear recurring unavailability at another church.");

  const otherDate=validateScheduleAssignment({
    ...base, selected:[{role:"FOH",id:"servant-a"}],
    serviceDate:"2026-12-12",locationId:"loc-karawaci",serviceName:"AOG",
    startTime:"16:00",endTime:"18:00",
    availability:[{servant_id:"servant-a",service_date:"2026-12-12",status:"unavailable",is_recurring:true}],
    preferences,
  });
  assertEqual(otherDate.unavailableServantIds,["servant-a"],"The exception must not apply to a different date.");
});

Deno.test("an explicit date-specific Unavailable record remains a hard block despite a matching service exception",()=>{
  const serviceDate="2026-12-05";
  const result=validateScheduleAssignment({
    ...base, selected:[{role:"FOH",id:"servant-a"}],
    serviceDate,locationId:"loc-karawaci",serviceName:"AOG",
    startTime:"16:00",endTime:"18:00",
    availability:[{servant_id:"servant-a",service_date:serviceDate,status:"unavailable"}],
    preferences:[{
      servant_id:"servant-a",active:true,rule_type:"allowed_specific_service_date",
      specific_service_date:serviceDate,location_id:"loc-karawaci",service_names:["AOG"],
    }],
  });
  assertEqual(result.unavailableServantIds,["servant-a"],"The specific-date eligibility rule cannot override an explicit dated Unavailable submission.");
});


Deno.test("recurring service scope can block all services except named exceptions",()=>{
  const serviceDate=base.serviceDate;
  const availability=[{
    servant_id:"servant-a",service_date:serviceDate,status:"unavailable",is_recurring:true,
    service_scope_mode:"except" as const,service_names:["Service 6","Service 7"],
  }];
  const late=validateScheduleAssignment({...base,selected:[{role:"FOH",id:"servant-a"}],serviceName:"Service 6",availability});
  assertEqual(late.unavailableServantIds,[],"Service 6 must be allowed by the recurring exception.");
  const early=validateScheduleAssignment({...base,selected:[{role:"FOH",id:"servant-a"}],serviceName:"Service 3",availability});
  assertEqual(early.unavailableServantIds,["servant-a"],"Service 3 must remain blocked by the recurring restriction.");
});

Deno.test("recurring service scope can restrict only selected services",()=>{
  const serviceDate=base.serviceDate;
  const availability=[{
    servant_id:"servant-a",service_date:serviceDate,status:"unavailable",is_recurring:true,
    service_scope_mode:"only" as const,service_names:["Service 1","Service 2"],
  }];
  const selected=validateScheduleAssignment({...base,selected:[{role:"FOH",id:"servant-a"}],serviceName:"Service 1",availability});
  assertEqual(selected.unavailableServantIds,["servant-a"],"Selected services must be blocked.");
  const other=validateScheduleAssignment({...base,selected:[{role:"FOH",id:"servant-a"}],serviceName:"Service 6",availability});
  assertEqual(other.unavailableServantIds,[],"Services outside the selected scope must remain eligible.");
});
