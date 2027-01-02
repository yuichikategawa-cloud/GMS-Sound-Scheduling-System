import { buildInboxHistory, countUnreadInboxItems, isInboxItemUnread } from "../../src/features/requests/components/inboxHistory.ts";
import type { ScheduleView, ServingNotificationRecord } from "../../src/types.ts";
import type { ServingRequestRecord, ServingRequestReadMarker } from "../../src/features/requests/services/requestData.ts";
const schedules = ["s1","s2"].map(id => ({id,service_date:"2027-01-05",location_id:"church"} as ScheduleView));
const notification = (id:string,schedule_id:string,is_read:boolean) => ({id,schedule_id,is_read,title:"Assignment changed",body:"Serving assignment",created_at:"2027-01-02T10:00:00Z"} as ServingNotificationRecord);
Deno.test("grouped inbox count matches visible entries and mixed read states",()=>{
 const records=[notification("a","s1",true),notification("b","s2",false)];
 const items=buildInboxHistory(records,[],schedules);
 if(items.length!==1 || !isInboxItemUnread(items[0],[]) || countUnreadInboxItems(records,[],schedules,[])!==1) throw new Error("Mixed group must count as one unread entry");
 if(countUnreadInboxItems(records.map(n=>({...n,is_read:true})),[],schedules,[])!==0) throw new Error("Fully read group must not count");
});
Deno.test("request cards and ungrouped notifications share the same unread count",()=>{
 const request={id:"r1",created_at:"2027-01-02T10:00:00Z",status:"pending"} as ServingRequestRecord;
 const records=[notification("a","missing",false)];
 const reads=[{request_id:"r1"} as ServingRequestReadMarker];
 if(countUnreadInboxItems(records,[request],[],[])!==2 || countUnreadInboxItems(records,[request],[],reads)!==1) throw new Error("Request read markers must match visible cards");
});
