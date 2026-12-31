(function () {
"use strict";
const API=window.CleanTrackApi, AUTH=window.CleanTrackAuth;
const CATS=["Cleaning Operations","Maintenance & Repairs","Delivery & Logistics","Assignments & Documentation","Employee Operations","General Operations","Other Operations"];
const PRIORITIES=["Low","Normal","High","Urgent"];
const STATUSES=["Pending","Assigned","In Progress","Submitted","Completed","Overdue","Rejected","Cancelled"];
let host=null, rows=[], opts={teams:[],locations:[],zones:[],members:[]}, chosen=null, busy=false, dataLoadWarning="", activeView="directory", calendarView="month", calendarCursor=new Date(), calendarSelectedDate=new Date(), remoteSupervisorScope="";
let supervisorQueue="all", supervisorRefreshTimer=null, supervisorRefreshBusy=false, supervisorRefreshHost=null;
let filter={q:"",status:"",category:"",location:"",zone:"",team:"",supervisor:"",priority:"",from:"",to:""};
const role=()=>String(AUTH?.getCurrentUser()?.role||"").toLowerCase();
const norm=x=>String(x||"").trim().toLowerCase();
function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined&&txt!==null)n.textContent=String(txt);return n;}
function button(label,cls,fn){const n=el("button",cls||"ct-op-button",label);n.type="button";n.addEventListener("click",fn);return n;}
function input(type,value,name,placeholder){const n=el("input","ct-op-input");n.type=type;n.name=name;if(value!=null)n.value=String(value);if(placeholder)n.placeholder=placeholder;return n;}
function textarea(value,name,placeholder,rows=3){const n=el("textarea","ct-op-input");n.name=name;n.value=value||"";n.rows=rows;if(placeholder)n.placeholder=placeholder;return n;}
function select(entries,value,name,first="Choose"){const n=el("select","ct-op-input");n.name=name;n.appendChild(new Option(first,""));entries.forEach(entry=>{const pair=Array.isArray(entry)?entry:[entry.id,entry.name||String(entry.id)];n.appendChild(new Option(pair[1],pair[0]));});n.value=value==null?"":String(value);return n;}
function field(label,control,hint){const n=el("label","ct-op-field");n.append(el("span","",label),control);if(hint)n.appendChild(el("small","ct-op-muted",hint));return n;}
function check(label,value,name){const wrap=el("label","ct-op-check"),box=document.createElement("input");box.type="checkbox";box.name=name;box.checked=Boolean(value);box.className="ct-op-checkbox";wrap.append(box,el("span","",label));return{wrap,input:box};}
function card(title,desc){const n=el("section","ct-op-card"),head=el("header","ct-op-card-head");head.appendChild(el("h2","",title));if(desc)head.appendChild(el("p","ct-op-muted",desc));n.appendChild(head);return n;}
function notice(node,message,error=false){if(!node)return;node.textContent=message||"";node.className="ct-op-notice"+(error?" is-error":" is-success");node.hidden=!message;}
function date(v){if(!v)return"—";const d=new Date(v);if(Number.isNaN(d.getTime()))return"—";const p=window.CleanTrackPreferences;return p?p.formatDate(d)+" "+p.formatTime(d):new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(d);}
function dateLocal(v){if(!v)return"";const d=new Date(v);if(Number.isNaN(d.getTime()))return"";const pad=x=>String(x).padStart(2,"0");return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"T"+pad(d.getHours())+":"+pad(d.getMinutes());}
function iso(v){if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString();}
function status(op){return norm(op.status);}
function completed(op){return["completed","approved","verified"].includes(status(op));}
function cancelled(op){return["cancelled","canceled"].includes(status(op));}
function overdue(op){if(typeof op.overdue==="boolean")return op.overdue;if(completed(op)||cancelled(op))return false;const d=op.due_at?new Date(op.due_at):null;if(!d||Number.isNaN(d.getTime()))return false;if(["submitted","completed","approved","verified"].includes(status(op))){const submitted=op.submitted_at?new Date(op.submitted_at):null;return Boolean(submitted&&submitted>d);}return d<new Date();}
function sLabel(op){return overdue(op)?"Overdue":(op.status||"Pending");}
function idName(list,id){const x=(list||[]).find(v=>String(v.id)===String(id));return x?(x.name||x.title||""):"";}
function canManage(op){if(role()==="admin")return true;return role()==="supervisor"&&(String(op.assigned_supervisor_id)===String(AUTH.getCurrentUser()?.id)||String(op.assigned_to_id)===String(AUTH.getCurrentUser()?.id)||opts.teams.some(t=>String(t.id)===String(op.team_id)));}
async function loadData(){const params=new URLSearchParams(window.location.search);const supervisorId=role()==="admin"?(filter.supervisor||params.get("supervisor_id")||""):"";remoteSupervisorScope=supervisorId;const operationPath=supervisorId?"operations?supervisor_id="+encodeURIComponent(supervisorId):"operations";const d=await API.get("operations/options");opts={teams:d.teams||[],locations:d.locations||[],zones:d.zones||[],members:d.members||[]};try{const o=await API.get(operationPath);rows=Array.isArray(o)?o:(o.operations||[]);dataLoadWarning="";}catch(error){rows=[];dataLoadWarning="Operation records could not be loaded ("+(error.message||"request failed")+"). You can still create an operation; the directory will refresh when the records endpoint is available.";} }
function filtered(){
 const q=norm(filter.q),from=filter.from?new Date(filter.from+"T00:00:00"):null,to=filter.to?new Date(filter.to+"T23:59:59.999"):null;
 return rows.filter(op=>{
  if(role()==="supervisor"){
   const current=AUTH.getCurrentUser()||{};
   const me=String(current.id??current.user_id??current.userId??"").trim();
   const teamIds=new Set(opts.teams.map(t=>String(t.id)));
   const s=status(op);
   const opLocation=opts.locations.find(x=>String(x.id)===String(op.location_id));
   const opZone=opts.zones.find(x=>String(x.id)===String(op.zone_id));
   const inMyTeam=(op.team_id!=null&&teamIds.has(String(op.team_id)))||
    (opLocation?.team_id!=null&&teamIds.has(String(opLocation.team_id)))||
    (opZone?.team_id!=null&&teamIds.has(String(opZone.team_id)))||
    (opZone?.location_id!=null&&opts.locations.some(x=>String(x.id)===String(opZone.location_id)&&teamIds.has(String(x.team_id))));
   const assignedToMe=String(op.assigned_to_id??"")===me||String(op.assigned_supervisor_id??"")===me;
   const adminAssigned=op.admin_assigned===true;
   const assignedByMe=op.assigned_by_me===true;
   const adminAssignedToMyTeam=adminAssigned&&inMyTeam;
   const needsAttention=overdue(op)||s==="rejected"||(s==="submitted"&&op.requires_verification!==false);
   const dueTime=op.due_at?new Date(op.due_at).getTime():NaN;
   const nextRunTime=op.schedule_next_run_at?new Date(op.schedule_next_run_at).getTime():NaN;
   const hasFutureSchedule=(Number.isFinite(nextRunTime)&&nextRunTime>Date.now())||
    (Number.isFinite(dueTime)&&dueTime>Date.now()&&!completed(op)&&!cancelled(op));
   const isScheduled=norm(op.schedule_type)==="recurring"||hasFutureSchedule;
   switch(supervisorQueue){
    case "admin": if(!(adminAssigned&&(assignedToMe||inMyTeam||String(op.assigned_supervisor_id??"")===me)))return false;break;
    case "issued": if(!assignedByMe)return false;break;
    case "mine": if(!assignedToMe)return false;break;
    case "team": if(!inMyTeam)return false;break;
    case "attention": if(!needsAttention)return false;break;
    case "review": if(!(s==="submitted"&&op.requires_verification!==false))return false;break;
    case "scheduled": if(!isScheduled||norm(op.schedule_type)==="recurring")return false;break;
    case "recurring": if(norm(op.schedule_type)!=="recurring")return false;break;
    case "all": default: break;
   }
  }
  const words=[op.title,op.description,op.instructions,op.assigned_to_name,op.assigned_supervisor_name].join(" ").toLowerCase();
  if(q&&!words.includes(q))return false;
  if(filter.status&&(filter.status==="Completed"?!completed(op):(norm(filter.status)!==status(op)&&!(filter.status==="Overdue"&&overdue(op)))))return false;
  if(filter.category&&norm(filter.category)!==norm(op.task_type||op.category))return false;
  if(filter.location&&String(filter.location)!==String(op.location_id||""))return false;
  if(filter.zone&&String(filter.zone)!==String(op.zone_id||""))return false;
  if(filter.team&&String(filter.team)!==String(op.team_id||""))return false;
  if(filter.supervisor&&!remoteSupervisorScope&&String(filter.supervisor)!==String(op.assigned_supervisor_id||(norm(op.assigned_to_role)==="supervisor"?op.assigned_to_id:"")||""))return false;
  if(filter.priority&&norm(filter.priority)!==norm(op.priority||"Normal"))return false;
  const d=op.due_at?new Date(op.due_at):null;
  if(from&&(!d||d<from))return false;
  if(to&&(!d||d>to))return false;
  return true;
 });
}
function renderStats(root){
 const box=root.querySelector("[data-op-stats]")||root._opStatsModal?._body?.querySelector("[data-op-stats]");if(!box)return;
 const c={total:rows.length,pending:0,progress:0,completed:0,approved:0,overdue:0,rejected:0,cancelled:0,minutes:[]};
 rows.forEach(op=>{
  const st=status(op);
  if(["created","pending","assigned","resubmission required"].includes(st))c.pending++;
  if(st==="in progress")c.progress++;
  if(st==="completed"&&op.reviewed_at)c.approved++;
  else if(completed(op))c.completed++;
  if(overdue(op))c.overdue++;
  if(st==="rejected")c.rejected++;
  if(cancelled(op))c.cancelled++;
  // Average only real completed executions. The list API exposes execution
  // duration when an attempt has both start and submission timestamps.
  if(completed(op)){
   let duration=Number(op.time_taken_minutes);
   if((op.time_taken_minutes===null||op.time_taken_minutes===undefined||op.time_taken_minutes==="")&&op.started_at){
    const end=op.execution_submitted_at||op.completed_at||op.submitted_at;
    const startAt=new Date(op.started_at),endAt=end?new Date(end):null;
    duration=endAt&&Number.isFinite(startAt.getTime())&&Number.isFinite(endAt.getTime())
      ?Math.max(0,Math.round((endAt-startAt)/60000)):NaN;
   }
   if(Number.isFinite(duration)&&duration>=0)c.minutes.push(duration);
  }
 });
 const avg=c.minutes.length?(c.minutes.reduce((a,b)=>a+b,0)/c.minutes.length):null;
 const fmt=n=>n>=1440?(n/1440).toFixed(1)+" days":n>=60?(n/60).toFixed(1)+" hrs":Math.round(n)+" min";
 const heading=el("div","ct-op-status-sidebar-heading");heading.append(el("span","","OPERATIONS"),el("small","","LIVE STATUS SUMMARY"));
 const items=[["total","Total operations",c.total],["progress","In progress",c.progress],["pending","Pending",c.pending],["completed","Completed",c.completed],["overdue","Overdue",c.overdue],["rejected","Rejected",c.rejected],["approved","Approved",c.approved],["average","Average completion time",avg===null?(c.completed?"Duration not recorded":"No completed runs yet"):fmt(avg)]];
 const list=el("div","ct-op-status-sidebar-list");
 items.forEach(([key,label,value])=>{const row=el("div","ct-op-status-sidebar-row ct-op-status-"+key);row.append(el("span","ct-op-status-sidebar-label",label),el("strong","ct-op-status-sidebar-value",value));if(key==="total")row.classList.add("is-total");if(key==="average")row.classList.add("is-average");list.appendChild(row);});
 box.replaceChildren(heading,list);
}
function renderRows(root){root=root?._opQueueModal||root;const box=root.querySelector("[data-op-rows]"),count=root.querySelector("[data-op-count]");if(!box)return;const found=filtered();if(count)count.textContent=found.length+" operation"+(found.length===1?"":"s");box.replaceChildren();if(!found.length){const messages={admin:"No Admin-created operations are assigned to you or your teams.",mine:"No operations are currently assigned directly to you.",recurring:"No recurring operations are configured in your accessible scope.",team:"No operations are currently recorded for your teams.",attention:"Nothing currently needs your attention. Overdue and rejected operations will appear here automatically.",review:"There are no submitted operations awaiting your review.",scheduled:"There are no upcoming or recurring operations in your accessible scope."};box.appendChild(el("p","ct-op-empty",supervisorQueue!=="all"&&role()==="supervisor"?(messages[supervisorQueue]||"No operations match this queue."):rows.length?"No operations match these filters.":"No operations are recorded in your permitted scope yet."));renderCalendar(root);return;}found.forEach(op=>{const row=el("article","ct-op-row"),title=el("div","ct-op-row-title");title.append(el("strong","",op.title||"Untitled operation"),el("small","ct-op-muted",(op.task_type||op.category||"General Operations")+" · ID "+op.id));const place=el("div","ct-op-row-place");place.append(el("span","",idName(opts.locations,op.location_id)||"No location"),el("small","ct-op-muted",(idName(opts.teams,op.team_id)||"No team")+(op.zone_id?" · "+(idName(opts.zones,op.zone_id)||"Zone"):"")));const assignee=el("div","ct-op-row-owner");assignee.append(el("span","",op.assigned_to_name||idName(opts.members,op.assigned_to_id)||"Unassigned"),el("small","ct-op-muted",op.assigned_supervisor_name?"Supervisor: "+op.assigned_supervisor_name:(op.assigned_to_role||"")));const due=el("div","ct-op-row-due");due.append(el("span","",date(op.due_at)),el("small","ct-op-muted",op.estimated_minutes?op.estimated_minutes+" min estimate":"No estimate"));const tags=el("div","ct-op-row-flags");tags.append(el("span","ct-op-pill ct-op-status-"+norm(sLabel(op)).replace(/\s+/g,"-"),sLabel(op)),el("span","ct-op-pill ct-op-priority-"+norm(op.priority||"normal"),op.priority||"Normal"));const currentUser=AUTH.getCurrentUser(),currentUserId=String(currentUser?.id??currentUser?.user_id??currentUser?.userId??""),isAssignee=String(op.assigned_to_id??"")===currentUserId,isTeamWork=op.assigned_to_id==null&&opts.teams.some(t=>String(t.id)===String(op.team_id)),canPerform=isAssignee||(role()==="staff"&&isTeamWork)||(role()==="supervisor"&&canManage(op)),currentStatus=status(op),rowActions=el("div","ct-op-row-actions");if(role()==="staff"&&canPerform&&["assigned","pending","rejected"].includes(currentStatus))rowActions.appendChild(button("Start work","ct-op-button ct-op-button-primary",()=>action("start",op.id)));if(role()==="staff"&&canPerform&&currentStatus==="in progress")rowActions.appendChild(button("Complete work","ct-op-button ct-op-button-primary",async()=>{await openDetail(op.id);host?.querySelector(".ct-op-execution-form")?.scrollIntoView({behavior:"smooth",block:"center"});}));rowActions.appendChild(button("Open","ct-op-button ct-op-button-secondary",()=>openDetail(op.id)));row.append(title,place,assignee,due,tags,rowActions);box.appendChild(row);});}
function dayKey(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function shiftDate(d,n){const x=new Date(d);x.setDate(x.getDate()+n);return x;}
function eventButton(op){const b=button("", "ct-op-calendar-event",()=>openDetail(op.id));b.append(el("strong","",op.title||"Untitled operation"),el("small","",(date(op.due_at)+" · "+(op.priority||"Normal"))));b.classList.add("is-"+norm(sLabel(op)).replace(/\s+/g,"-"));return b;}
function calendarEvents(d,all){const key=dayKey(d);return all.filter(op=>op.due_at&&dayKey(new Date(op.due_at))===key).sort((a,b)=>new Date(a.due_at)-new Date(b.due_at));}
function renderCalendar(root){
 const board=root?.querySelector("[data-op-calendar-board]");
 if(!board)return;
 board.replaceChildren();
 const all=filtered().filter(op=>op.due_at);
 const title=root.querySelector("[data-op-calendar-title]");
 if(title)title.textContent=new Intl.DateTimeFormat(undefined,{month:"long",year:"numeric"}).format(calendarCursor);
 const start=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth(),1);
 const gridStart=new Date(start);
 gridStart.setDate(start.getDate()-((start.getDay()+6)%7));
 const grid=el("div","ct-op-calendar-month-grid");
 ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].forEach(name=>grid.appendChild(el("div","ct-op-calendar-weekday",name)));
 for(let i=0;i<42;i++){
  const d=shiftDate(gridStart,i),key=dayKey(d),events=calendarEvents(d,all);
  const cell=button(String(d.getDate()),"ct-op-calendar-date"+(d.getMonth()!==calendarCursor.getMonth()?" is-outside":"")+(key===dayKey(new Date())?" is-today":"")+(key===dayKey(calendarSelectedDate)?" is-selected":""),()=>{
   calendarSelectedDate=new Date(d.getFullYear(),d.getMonth(),d.getDate());
   if(d.getMonth()!==calendarCursor.getMonth())calendarCursor=new Date(d.getFullYear(),d.getMonth(),1);
   renderCalendar(root);
  });
  cell.setAttribute("aria-label",new Intl.DateTimeFormat(undefined,{dateStyle:"full"}).format(d)+(events.length?", "+events.length+" scheduled operation"+(events.length===1?"":"s"):""));
  if(events.length){const mark=el("span","ct-op-calendar-date-count",String(events.length));mark.setAttribute("aria-hidden","true");cell.appendChild(mark);}
  grid.appendChild(cell);
 }
 board.appendChild(grid);
 const selected=calendarSelectedDate;
 const selectedEvents=calendarEvents(selected,all);
 const list=el("section","ct-op-calendar-selected");
 list.appendChild(el("h3","","Operations · "+new Intl.DateTimeFormat(undefined,{month:"short",day:"numeric"}).format(selected)));
 if(!selectedEvents.length)list.appendChild(el("p","ct-op-muted","No operations due on this date."));
 selectedEvents.forEach(op=>{
  const item=button("","ct-op-calendar-selected-event",()=>{const panel=root.querySelector("[data-op-calendar]");if(panel)panel.hidden=true;openDetail(op.id);});
  item.append(el("strong","",op.title||"Untitled operation"),el("small","",date(op.due_at)+" · "+sLabel(op)));
  item.classList.add("is-"+norm(sLabel(op)).replace(/\\s+/g,"-"));
  list.appendChild(item);
 });
 board.appendChild(list);
}
function positionCalendar(root){
 const panel=root.querySelector("[data-op-calendar]");
 const trigger=root.querySelector("[data-op-calendar-trigger]");
 if(!panel||!trigger)return;
 const edge=8,gap=10,viewportW=window.innerWidth,viewportH=window.innerHeight;
 const width=Math.min(330,viewportW-edge*2);
 panel.hidden=false;
 panel.style.width=width+"px";
 // Keep the moved location while this page is open, but never persist it.
 if(panel.dataset.userPositioned==="true"){
  const current=panel.getBoundingClientRect();
  const height=Math.min(current.height,viewportH-edge*2);
  const x=Math.max(edge,Math.min(viewportW-current.width-edge,current.left));
  const y=Math.max(edge,Math.min(viewportH-height-edge,current.top));
  panel.style.left=x+"px";panel.style.top=y+"px";
  return;
 }
 const rect=trigger.getBoundingClientRect();
 panel.style.left=edge+"px";panel.style.top=edge+"px";
 const measured=panel.getBoundingClientRect();
 const height=Math.min(measured.height,viewportH-edge*2);
 const spaceRight=viewportW-rect.right-edge-gap;
 const spaceLeft=rect.left-edge-gap;
 let left,top;
 if(spaceRight>=width || spaceRight>=spaceLeft){
   if(spaceRight>=Math.min(width,260)) left=rect.right+gap;
   else if(spaceLeft>=Math.min(width,260)) left=rect.left-width-gap;
 }
 if(left===undefined){
   left=Math.max(edge,Math.min(viewportW-width-edge,rect.left));
   top=rect.bottom+gap;
   if(top+height>viewportH-edge)top=rect.top-height-gap;
 }else{
   top=Math.max(edge,Math.min(viewportH-height-edge,rect.top));
 }
 left=Math.max(edge,Math.min(viewportW-width-edge,left));
 top=Math.max(edge,Math.min(viewportH-height-edge,top));
 panel.style.left=left+"px";
 panel.style.top=top+"px";
}
function makeCalendarPanelMovable(root,panel){
 const handle=panel.querySelector(".ct-op-calendar-toolbar");
 if(!handle)return;
 const pad=8;
 const clamp=(v,min,max)=>Math.max(min,Math.min(Math.max(min,max),v));
 let drag=null,moved=false;
 handle.style.cursor="grab";handle.style.touchAction="none";handle.style.userSelect="none";
 handle.title="Drag this toolbar to move the calendar anywhere in the visible page. Position resets to the default after refresh.";
 handle.addEventListener("pointerdown",event=>{
  if(event.button!==undefined&&event.button!==0)return;
  if(event.target.closest("button,input,select,textarea,a,[role='button']"))return;
  const rect=panel.getBoundingClientRect();
  drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,left:rect.left,top:rect.top};
  moved=false;
  try{handle.setPointerCapture(event.pointerId);}catch(_){}
  event.preventDefault();
 });
 handle.addEventListener("pointermove",event=>{
  if(!drag||event.pointerId!==drag.id)return;
  const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
  if(!moved&&Math.hypot(dx,dy)<3)return;
  moved=true;
  const rect=panel.getBoundingClientRect(),vw=window.innerWidth,vh=window.innerHeight;
  panel.style.left=clamp(drag.left+dx,pad,vw-rect.width-pad)+"px";
  panel.style.top=clamp(drag.top+dy,pad,vh-rect.height-pad)+"px";
  panel.classList.add("is-dragging");event.preventDefault();
 });
 const endDrag=event=>{
  if(!drag||event.pointerId!==drag.id)return;
  if(moved){
   const rect=panel.getBoundingClientRect(),vw=window.innerWidth,vh=window.innerHeight;
   const x=clamp(rect.left,pad,vw-rect.width-pad),y=clamp(rect.top,pad,vh-rect.height-pad);
   panel.style.left=x+"px";panel.style.top=y+"px";panel.dataset.userPositioned="true";
  }
  panel.classList.remove("is-dragging");drag=null;moved=false;
 };
 handle.addEventListener("pointerup",endDrag);handle.addEventListener("pointercancel",endDrag);
 window.addEventListener("resize",()=>{
  if(panel.hidden)return;
  const rect=panel.getBoundingClientRect(),vw=window.innerWidth,vh=window.innerHeight;
  if(panel.dataset.userPositioned==="true"){
   const x=clamp(rect.left,pad,vw-rect.width-pad),y=clamp(rect.top,pad,vh-rect.height-pad);
   panel.style.left=x+"px";panel.style.top=y+"px";
   }else positionCalendar(root);
 });
}
function makeCalendarTriggerMovable(root,trigger){
 const clamp=(value,min,max)=>Math.max(min,Math.min(Math.max(min,max),value));
 const bounds=()=>({w:trigger.getBoundingClientRect().width||156,h:trigger.getBoundingClientRect().height||40});
 const apply=(x,y)=>{
  const size=bounds(),pad=8;
  const left=clamp(Number(x)||0,pad,window.innerWidth-size.w-pad);
  const top=clamp(Number(y)||0,pad,window.innerHeight-size.h-pad);
  trigger.classList.add("ct-op-calendar-trigger-floating");
  trigger.style.left=left+"px";trigger.style.top=top+"px";
 };
 let pointer=null,moved=false,suppressClick=false;
 trigger.addEventListener("pointerdown",event=>{
  if(event.button!==undefined&&event.button!==0)return;
  pointer={id:event.pointerId,startX:event.clientX,startY:event.clientY,origin:trigger.getBoundingClientRect(),x:0,y:0};
  pointer.x=pointer.origin.left;pointer.y=pointer.origin.top;
  moved=false;
  trigger.setPointerCapture?.(event.pointerId);
 });
 trigger.addEventListener("pointermove",event=>{
  if(!pointer||event.pointerId!==pointer.id)return;
  const dx=event.clientX-pointer.startX,dy=event.clientY-pointer.startY;
  if(!moved&&Math.hypot(dx,dy)<5)return;
  moved=true;
  apply(pointer.x+dx,pointer.y+dy,false);
  trigger.classList.add("is-dragging");
  event.preventDefault();
 });
 const endDrag=event=>{
  if(!pointer||event.pointerId!==pointer.id)return;
  if(moved){
   const rect=trigger.getBoundingClientRect();apply(rect.left,rect.top,false);
   suppressClick=true;
   window.setTimeout(()=>{suppressClick=false;},0);
  }
  trigger.classList.remove("is-dragging");
  pointer=null;
 };
 trigger.addEventListener("pointerup",endDrag);
 trigger.addEventListener("pointercancel",endDrag);
 trigger.addEventListener("click",event=>{
  if(suppressClick){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}
 },true);
 trigger.addEventListener("keydown",event=>{
  if(event.key==="Escape"&&trigger.classList.contains("ct-op-calendar-trigger-floating")){
   trigger.classList.remove("ct-op-calendar-trigger-floating");trigger.style.left="";trigger.style.top="";
  }
 });
 window.addEventListener("resize",()=>{
  if(!trigger.classList.contains("ct-op-calendar-trigger-floating"))return;
  const rect=trigger.getBoundingClientRect();apply(rect.left,rect.top,false);
  const panel=root.querySelector("[data-op-calendar]");
  if(panel&&!panel.hidden)positionCalendar(root);
 });
 trigger.title="Operations calendar. Drag to reposition this launcher for the current session; refresh to restore its default position.";
 trigger.setAttribute("aria-label","Operations calendar. Drag to reposition this launcher. Refresh to restore its default position.");
 trigger.classList.add("ct-op-calendar-trigger-draggable");
}
function makeCalendarPanel(root){
 const panel=el("section","ct-op-card ct-op-calendar-panel ct-op-calendar-popover");
 panel.dataset.opCalendar="true";panel.setAttribute("aria-label","Operations calendar");panel.hidden=true;
 const head=el("header","ct-op-calendar-toolbar");
 const title=el("h2","","Operations Calendar");title.dataset.opCalendarTitle="true";
 const controls=el("div","ct-op-calendar-controls");
 const prev=button("‹","ct-op-button ct-op-button-secondary",()=>{
  calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()-1,1);
  renderCalendar(root);
 });
 prev.setAttribute("aria-label","Previous month");
 const next=button("›","ct-op-button ct-op-button-secondary",()=>{
  calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()+1,1);
  renderCalendar(root);
 });
 next.setAttribute("aria-label","Next month");
 controls.append(button("Today","ct-op-button ct-op-button-secondary",()=>{
  calendarCursor=new Date();calendarSelectedDate=new Date();renderCalendar(root);
 }),prev,next);
 const resetPosition=button("↔","ct-op-button ct-op-button-secondary",()=>{
  try{localStorage.removeItem("cleantrack.operations-calendar-panel.position");}catch(_){}
  delete panel.dataset.userPositioned;positionCalendar(root);
 });
 resetPosition.title="Reset calendar position";
 resetPosition.setAttribute("aria-label","Reset calendar position");
 controls.appendChild(resetPosition);
 const closeButton=button("×","ct-op-button ct-op-button-secondary ct-op-calendar-close",()=>{panel.hidden=true;});
 closeButton.setAttribute("aria-label","Close operations calendar");
 head.append(title,controls,closeButton);
 const board=el("div","ct-op-calendar-board");board.dataset.opCalendarBoard="true";
 panel.append(head,board);
 root.addEventListener("pointerdown",event=>{
  const trigger=root.querySelector("[data-op-calendar-trigger]");
  if(!panel.hidden&&!panel.contains(event.target)&&!trigger?.contains(event.target))panel.hidden=true;
 });
 panel.addEventListener("keydown",event=>{if(event.key==="Escape")panel.hidden=true;});
 makeCalendarPanelMovable(root,panel);
 return panel;
}
function rememberOperationsView(root,key){
 if(!root)return;
 const nodes=[window,document.scrollingElement,document.querySelector("#page-content"),document.querySelector("main"),root];
 const positions=[];
 nodes.forEach(node=>{if(!node||positions.some(x=>x.node===node))return;positions.push({node,x:node===window?window.scrollX:node.scrollLeft,y:node===window?window.scrollY:node.scrollTop});});
 root._operationsViewSnapshots=root._operationsViewSnapshots||{};
 root._operationsViewSnapshots[key]=positions;
}
function restoreOperationsView(root,key){
 const positions=root?._operationsViewSnapshots?.[key];if(!positions)return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  positions.forEach(({node,x,y})=>{
   if(node===window)window.scrollTo({left:x,top:y,behavior:"instant"});
   else if(node?.isConnected){node.scrollLeft=x;node.scrollTop=y;}
  });
  delete root._operationsViewSnapshots[key];
 }));
}
function closeDetail(root){
 if(!root)return;
 root=root.querySelector?.(".ct-operations-page")||root;
 const detail=root._opDetailPanel||root.querySelector("[data-op-detail]");
 const backdrop=root?._opDetailBackdrop||root?.querySelector("[data-op-detail-backdrop]");
 const directory=root?._opQueueModal?.querySelector("[data-op-directory]")||root?.querySelector("[data-op-directory]");
 const blockers=root?.querySelector("[data-op-blockers]");
 const calendar=root?.querySelector("[data-op-calendar]");
 if(detail){
  detail.hidden=true;
  if(detail.dataset.nestedQueue==="true"){
   if(detail._queueReturnParent)detail._queueReturnParent.insertBefore(detail,detail._queueReturnNextSibling||null);
   delete detail.dataset.nestedQueue;delete detail._queueReturnParent;delete detail._queueReturnNextSibling;
  }else if(detail.parentNode===document.documentElement&&root)root.appendChild(detail);
 }
 if(backdrop){
  backdrop.hidden=true;
  if(backdrop.dataset.nestedQueue==="true"){
   if(backdrop._queueReturnParent)backdrop._queueReturnParent.insertBefore(backdrop,backdrop._queueReturnNextSibling||null);
   delete backdrop.dataset.nestedQueue;delete backdrop._queueReturnParent;delete backdrop._queueReturnNextSibling;
  }else if(backdrop.parentNode===document.documentElement&&root)root.appendChild(backdrop);
 }
 if(directory)directory.hidden=!(root._opQueueModal&&!root._opQueueModal.hidden);
 if(blockers)blockers.hidden=true;
 if(calendar)calendar.hidden=true;
 activeView="directory";
 if(root)root.querySelectorAll("[data-op-view]").forEach(b=>b.classList.toggle("is-active",b.dataset.opView==="directory"));
 restoreOperationsView(root,"detail");
}

async function loadBlockers(root){
 const panel=root.querySelector("[data-op-blockers]");if(!panel)return;
 panel.replaceChildren(el("p","ct-op-muted","Loading blockers…"));
 try{const response=await API.get("operations/blockers");renderBlockers(root,Array.isArray(response.items)?response.items:[]);if(response.message&&!opts.teams.length){const panel=root.querySelector("[data-op-blockers]");panel.prepend(el("p","ct-op-notice is-error",response.message));}}
 catch(error){panel.replaceChildren(el("p","ct-op-error",error.message||"Could not load blockers."));}
}
function renderBlockers(root,items){
 const panel=root.querySelector("[data-op-blockers]");if(!panel)return;panel.replaceChildren();
 const open=items.filter(x=>!["resolved","closed"].includes(norm(x.status)));
 const formCard=card("Record a blocker","Record an issue affecting your team or an operation. High and critical blockers notify organization Admins.");
 const form=el("form","ct-op-form ct-op-blocker-form");
 const title=input("text","","title","e.g. Equipment unavailable");title.required=true;title.maxLength=180;
 const description=textarea("","description","Describe the impact and what is needed to unblock the work.",3);description.required=true;
 const team=select(opts.teams.map(t=>[t.id,t.name]),opts.teams.length===1?opts.teams[0].id:"","team_id","Choose team");team.required=true;team.disabled=!opts.teams.length;
 const operation=select(rows.map(o=>[o.id,o.title+" · #"+o.id]),"","operation_id","No linked operation");
 const category=select([["equipment","Equipment"],["safety","Safety"],["staffing","Staffing"],["resource","Resource"],["facility","Facility"],["other","Other"]],"other","category","Category");
 const severity=select([["low","Low"],["medium","Medium"],["high","High"],["critical","Critical"]],"medium","severity","Severity");
 const note=el("p","ct-op-notice");note.hidden=true;const submit=el("button","ct-op-button ct-op-button-primary","Record blocker");submit.type="submit";
 if(!opts.teams.length){const scope=el("p","ct-op-notice is-error","Your account is not assigned to an active team. Ask an organization Admin to add you to a team before recording blockers.");form.appendChild(scope);submit.disabled=true;}form.append(field("Blocker title",title),field("Description",description),field("Team",team),field("Related operation (optional)",operation),field("Category",category),field("Severity",severity),submit,note);
 form.addEventListener("submit",async e=>{e.preventDefault();submit.disabled=true;try{const result=await API.post("operations/blockers",{title:title.value.trim(),description:description.value.trim(),team_id:Number(team.value),operation_id:operation.value?Number(operation.value):null,category:category.value,severity:severity.value});notice(note,result.message||"Blocker recorded.");await loadBlockers(root);}catch(error){notice(note,error.message||"Could not record blocker.",true);}finally{submit.disabled=false;}});
 formCard.appendChild(form);
 const summary=el("div","ct-op-blocker-summary");
 [["Open",open.length],["Critical",open.filter(x=>norm(x.severity)==="critical").length],["High",open.filter(x=>norm(x.severity)==="high").length],["Resolved",items.length-open.length]].forEach(([label,value])=>{const item=el("article","ct-op-stat");item.append(el("span","ct-op-stat-label",label),el("strong","ct-op-stat-number",value));summary.appendChild(item);});
 const escalated=rows.filter(op=>op.escalated_at&&!["completed","approved","verified","cancelled","canceled"].includes(status(op)));
 const escalationCard=card("Automatic overdue escalations","These operations crossed their configured escalation threshold and were escalated by the scheduler.");
 const escalationList=el("div","ct-op-blocker-list");
 if(!escalated.length)escalationList.appendChild(el("p","ct-op-empty","No operations have triggered an Admin escalation."));
 escalated.forEach(op=>{const row=el("article","ct-op-blocker-row"),head=el("div","ct-op-blocker-head");head.append(el("strong","",op.title),el("span","ct-op-pill","ESCALATED"));row.append(head,el("p","", "Assigned to "+(op.assigned_to_name||"Unassigned")+" · Due "+date(op.due_at)),el("small","ct-op-muted","Escalated "+date(op.escalated_at)));row.appendChild(button("Open operation","ct-op-button ct-op-button-secondary",()=>{setView(root,"directory");openDetail(op.id);}));escalationList.appendChild(row);});
 escalationCard.appendChild(escalationList);
 const listCard=card("Blockers & escalations","Issues recorded for your authorized teams. Add a resolution note before closing a blocker.");
 const list=el("div","ct-op-blocker-list");
 if(!items.length)list.appendChild(el("p","ct-op-empty","No blockers have been recorded for your teams."));
 items.forEach(item=>{
  const row=el("article","ct-op-blocker-row"),head=el("div","ct-op-blocker-head");
  head.append(el("strong","",item.title),el("span","ct-op-pill",String(item.severity||"medium").toUpperCase()+" · "+String(item.status||"open").replace(/_/g," ")));
  row.append(head,el("p","",item.description||""),el("small","ct-op-muted",(item.operation_title?"Operation: "+item.operation_title+" · ":"")+(item.location_name||"")+(item.zone_name?" / "+item.zone_name:"")+" · Reported by "+(item.reported_by||"Supervisor")+" · "+date(item.created_at)));
  if(!["resolved","closed"].includes(norm(item.status))){
   const actions=el("div","ct-op-row-actions");
   if(norm(item.status)==="open")actions.appendChild(button("Mark in progress","ct-op-button ct-op-button-secondary",async()=>{try{await API.patch("operations/blockers/"+item.id,{status:"in_progress"});await loadBlockers(root);}catch(e){actionNotice(e.message,true);}}));
   actions.appendChild(button("Resolve","ct-op-button ct-op-button-primary",async()=>{const resolution=prompt("Describe how this blocker was resolved.");if(resolution===null)return;if(!resolution.trim()){alert("A resolution note is required.");return;}try{await API.patch("operations/blockers/"+item.id,{status:"resolved",resolution:resolution.trim()});await loadBlockers(root);}catch(e){actionNotice(e.message,true);}}));
   row.appendChild(actions);
  }else if(item.resolution)row.append(el("strong","","Resolution"),el("p","",item.resolution));
  list.appendChild(row);
 });
 listCard.appendChild(list);panel.append(formCard,summary,escalationCard,listCard);
}
function closeBlockersModal(root){
 if(!root)return;
 const modal=root._opBlockersModal;
 if(!modal)return;
 const panel=root._opBlockersPanel;
 if(panel&&modal._body&&panel.parentNode===modal._body)root.appendChild(panel);
 if(panel)panel.hidden=true;
 modal.hidden=true;
 activeView="directory";
 root.querySelectorAll("[data-op-view]").forEach(b=>b.classList.toggle("is-active",b.dataset.opView==="directory"));
 restoreOperationsView(root,"blockers");
}
function openBlockersModal(root){
 const blockers=root.querySelector("[data-op-blockers]");
 if(!blockers)return;
 rememberOperationsView(root,"blockers");
 let modal=root._opBlockersModal;
 if(!modal){
  modal=el("div","ct-op-queue-modal");modal.dataset.opBlockersModal="true";
  modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");modal.setAttribute("aria-label","Blockers and escalations");
  const backdrop=button("","ct-op-queue-modal-backdrop",()=>closeBlockersModal(root));backdrop.setAttribute("aria-label","Close blockers and escalations");
  const panel=el("section","ct-op-queue-modal-panel"),head=el("header","ct-op-queue-modal-head"),heading=el("div","");
  heading.append(el("span","ct-op-queue-modal-eyebrow","SUPERVISOR OPERATIONS"),el("h2","","Blockers & escalations"));
  const close=button("×","ct-op-queue-modal-close",()=>closeBlockersModal(root));close.setAttribute("aria-label","Close blockers and escalations");
  const body=el("div","ct-op-queue-modal-body");head.append(heading,close);panel.append(head,body);modal.append(backdrop,panel);
  modal._body=body;modal._closeButton=close;document.documentElement.appendChild(modal);root._opBlockersModal=modal;root._opBlockersPanel=blockers;
  modal.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();closeBlockersModal(root);}});
 }
 modal._body.appendChild(blockers);blockers.hidden=false;modal.hidden=false;activeView="blockers";
 root.querySelectorAll("[data-op-view]").forEach(b=>b.classList.toggle("is-active",b.dataset.opView==="blockers"));
 modal._closeButton?.focus();
 loadBlockers(root);
}
function setView(root,view){
 if(view==="directory"||view==="blockers"||view==="calendar")closeDetail(root);
 const directory=root.querySelector("[data-op-directory]");
 const calendar=root.querySelector("[data-op-calendar]");
 const detail=root._opDetailPanel||root.querySelector("[data-op-detail]");
 const detailBackdrop=root._opDetailBackdrop||root.querySelector("[data-op-detail-backdrop]");
 const blockers=root.querySelector("[data-op-blockers]");
 if(view==="blockers"){if(directory)directory.hidden=role()==="supervisor";if(calendar)calendar.hidden=true;if(detail)detail.hidden=true;if(detailBackdrop)detailBackdrop.hidden=true;openBlockersModal(root);return;}
 if(blockers){closeBlockersModal(root);blockers.hidden=true;}
 if(view==="calendar"){
  if(directory)directory.hidden=role()==="supervisor";
  if(detail)detail.hidden=true;
  if(detailBackdrop)detailBackdrop.hidden=true;
  if(calendar){
   const opening=calendar.hidden;
   if(opening)rememberOperationsView(root,"calendar");
   calendar.hidden=!opening;
   if(!opening)restoreOperationsView(root,"calendar");
   if(opening){positionCalendar(root);renderCalendar(root);}
   root.querySelectorAll("[data-op-view]").forEach(b=>b.classList.toggle("is-active",opening?b.dataset.opView==="calendar":b.dataset.opView==="directory"));
  }
  return;
 }
 activeView=view;
 if(calendar)calendar.hidden=true;
 if(directory)directory.hidden=role()==="supervisor"||view!=="directory";
 if(detail)detail.hidden=true;
 if(detailBackdrop)detailBackdrop.hidden=true;
 root.querySelectorAll("[data-op-view]").forEach(b=>b.classList.toggle("is-active",b.dataset.opView===view));
}
function makeFilters(root){root=root?._opQueueModal||root;const box=root.querySelector("[data-op-filters]");box.replaceChildren();const search=input("search",filter.q,"q","Search operation, description or assignee");search.addEventListener("input",()=>{filter.q=search.value;renderRows(root);});const statusSel=select(STATUSES.map(x=>[x,x]),filter.status,"status","All statuses");statusSel.addEventListener("change",()=>{filter.status=statusSel.value;renderRows(root);});const cat=select(CATS.map(x=>[x,x]),filter.category,"category","All operation types");cat.addEventListener("change",()=>{filter.category=cat.value;renderRows(root);});const loc=select(opts.locations,filter.location,"location","All locations"),zone=select(opts.zones,filter.zone,"zone","All zones"),team=select(opts.teams,filter.team,"team","All teams"),sup=select(opts.members.filter(x=>norm(x.role)==="supervisor").map(x=>[x.id,x.name]),filter.supervisor,"supervisor","All supervisors"),priority=select(PRIORITIES.map(x=>[x,x]),filter.priority,"priority","All priorities"),from=input("date",filter.from,"from"),to=input("date",filter.to,"to");[[loc,"location"],[zone,"zone"],[team,"team"],[sup,"supervisor"],[priority,"priority"],[from,"from"],[to,"to"]].forEach(([n,k])=>n.addEventListener("change",async()=>{filter[k]=n.value;if(k==="supervisor"){try{await loadData();renderStats(root);makeFilters(root);renderRows(root);}catch(error){actionNotice(error.message||"Supervisor schedule could not be loaded.",true);}}else{renderRows(root);}}));box.append(field("Search",search),field("Status",statusSel),field("Operation type",cat),field("Location",loc),field("Zone",zone),field("Team",team),field("Supervisor",sup),field("Priority",priority),field("Due from",from),field("Due to",to));box.appendChild(button("Clear filters","ct-op-button ct-op-button-secondary",()=>{filter={q:"",status:"",category:"",location:"",zone:"",team:"",supervisor:"",priority:"",from:"",to:""};loadData().then(()=>{renderStats(root);makeFilters(root);renderRows(root);}).catch(error=>actionNotice(error.message,true));}));}
function fillPlaceOptions(form,op){const team=form.elements.team_id,loc=form.elements.location_id,zone=form.elements.zone_id;function fill(){const teamId=team.value,prevLoc=loc.value,prevZone=zone.value;const locations=opts.locations.filter(x=>!teamId||!x.team_id||String(x.team_id)===teamId);loc.replaceChildren(new Option("No specific location",""),...locations.map(x=>new Option(x.name,x.id)));loc.value=locations.some(x=>String(x.id)===prevLoc)?prevLoc:"";const zones=opts.zones.filter(x=>(!loc.value||String(x.location_id)===loc.value)&&(!teamId||!x.team_id||String(x.team_id)===teamId));zone.replaceChildren(new Option("No specific zone",""),...zones.map(x=>new Option(x.name,x.id)));zone.value=zones.some(x=>String(x.id)===prevZone)?prevZone:"";}team.addEventListener("change",fill);loc.addEventListener("change",fill);fill();if(op){team.value=op.team_id==null?"":String(op.team_id);fill();loc.value=op.location_id==null?"":String(op.location_id);fill();zone.value=op.zone_id==null?"":String(op.zone_id);}}
function closeForm(root){const modal=root?._opFormModal,box=root?._opFormPanel||root?.querySelector("[data-op-form-panel]");if(modal)modal.hidden=true;if(box)box.hidden=true;restoreOperationsView(root,"form");}
function showForm(root,op=null){if(role()==="staff")return;rememberOperationsView(root,"form");const box=root._opFormPanel||root.querySelector("[data-op-form-panel]"),form=root._opFormPanel?.querySelector("[data-op-form]")||root.querySelector("[data-op-form]"),modal=root._opFormModal;if(!box||!form)throw new Error("Operation form is unavailable.");box.hidden=false;if(modal)modal.hidden=false;form.dataset.editId=op?String(op.id):"";box.querySelector("[data-op-form-title]").textContent=op?"Edit operation":"Create operation";form.elements.title.value=op?.title||"";form.elements.description.value=op?.description||"";const savedCategory=String(op?.task_type||op?.category||"General Operations").trim()||"General Operations";const categorySelect=form.elements.category;if(!Array.from(categorySelect.options).some(option=>option.value===savedCategory)){categorySelect.add(new Option(savedCategory+" (existing category)",savedCategory));}categorySelect.value=savedCategory;form.elements.priority.value=op?.priority||"Normal";form.elements.instructions.value=op?.instructions||"";form.elements.checklist.value=Array.isArray(op?.checklist)?op.checklist.join("\n"):"";if(form.elements.required_qualifications)form.elements.required_qualifications.value=Array.isArray(op?.required_qualifications)?op.required_qualifications.join("\n"):"";form.elements.estimated_minutes.value=op?.estimated_minutes||"";form.elements.due_at.value=dateLocal(op?.due_at);form.elements.requires_verification.checked=op?op.requires_verification!==false:false;form.elements.schedule_type.value=op?.schedule_type||"one_time";form.elements.schedule_timezone.value=op?.schedule_timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";form.elements.frequency.value=op?.recurrence_rule?.frequency||"weekly";form.elements.interval.value=op?.recurrence_rule?.interval||1;form.elements.catch_up_policy.value=op?.recurrence_rule?.catch_up_policy||"latest_only";form.elements.catch_up_window_days.value=op?.recurrence_rule?.catch_up_window_days??7;form.elements.reminder_before_minutes.value=op?.reminder_before_minutes??60;form.elements.escalate_after_minutes.value=op?.escalate_after_minutes??120;form.elements.escalate_to_admin.checked=op?.escalate_to_admin!==false;["photo","before_photo","after_photo","document","note"].forEach(v=>{const c=form.querySelector('input[name="required_evidence"][value="'+v+'"]');if(c)c.checked=(op?.required_evidence||[]).includes(v);});fillPlaceOptions(form,op);const a=form.elements.assigned_to_id;const eligibleAssignees=role()==="supervisor"?opts.members.filter(x=>norm(x.role)==="staff"&&String(x.id)!==String(AUTH.getCurrentUser()?.id)):opts.members.filter(x=>String(x.id)!==String(AUTH.getCurrentUser()?.id));a.required=!op;a.replaceChildren(new Option(op?"Select assignee":"Select a person to assign this operation to",""),...eligibleAssignees.map(x=>new Option(x.name+" · "+x.role,x.id)));if(op?.assigned_to_id!=null&&!Array.from(a.options).some(option=>option.value===String(op.assigned_to_id))){a.add(new Option((op.assigned_to_name||"Currently assigned staff member")+" · existing assignment",String(op.assigned_to_id)));}a.value=op?.assigned_to_id==null?"":String(op.assigned_to_id);const assigneeField=a.closest("label");if(assigneeField)assigneeField.hidden=false;const recurrence=form.querySelector("[data-op-recurrence]"),help=form.querySelector("[data-op-scheduler-help]");const sched=()=>{const active=form.elements.schedule_type.value==="recurring";recurrence.hidden=!active;help.hidden=!active;};form.elements.schedule_type.onchange=sched;sched();notice(form.querySelector("[data-op-form-notice]"),"");if(modal){modal.querySelector("[data-op-form-title]")?.focus?.();}else box.scrollIntoView({behavior:"smooth",block:"start"});}
function buildForm(root){const box=root._opFormPanel||root.querySelector("[data-op-form-panel]");if(!box)throw new Error("Operation form panel was not mounted.");const head=el("header","ct-op-card-head");const formTitle=el("h2","","Create operation");formTitle.dataset.opFormTitle="true";head.append(formTitle,button("Close","ct-op-button ct-op-button-secondary",()=>closeForm(root)));const form=el("form","ct-op-form");form.dataset.opForm="true";const grid=el("div","ct-op-form-grid");const title=input("text","","title","e.g. Inspect washroom supplies");title.required=true;title.maxLength=200;const description=textarea("","description","Purpose and expected outcome",3),instructions=textarea("","instructions","Step-by-step work and safety instructions",3),checklist=textarea("","checklist","One checklist item per line",3),qualifications=textarea("","required_qualifications","One required qualification per line",3);const category=select(CATS.map(x=>[x,x]),"Cleaning Operations","category","Choose type"),priority=select(PRIORITIES.map(x=>[x,x]),"Normal","priority"),team=select(opts.teams,"","team_id","No specific team"),location=select(opts.locations,"","location_id","No specific location"),zone=select(opts.zones,"","zone_id","No specific zone"),assignee=select(opts.members.filter(m=>String(m.id)!==String(AUTH.getCurrentUser()?.id)).map(m=>[m.id,m.name+" · "+m.role]),"","assigned_to_id","Select a person to assign this operation to"),due=input("datetime-local","","due_at"),estimated=input("number","","estimated_minutes","Minutes");estimated.min="1";estimated.max="10080";const schedule=select([["manual","Manual"],["one_time","One-time"],["recurring","Recurring schedule"]],"one_time","schedule_type"),timezone=input("text",Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC","schedule_timezone"),frequency=select([["daily","Daily"],["weekly","Weekly"],["monthly","Monthly"]],"weekly","frequency"),interval=input("number","1","interval"),catchUp=select([["latest_only","Generate only the most recent missed occurrence"],["skip","Skip missed occurrences"],["limited","Generate up to 10 latest missed occurrences"]],"latest_only","catch_up_policy"),catchUpWindow=input("number","7","catch_up_window_days"),reminderBefore=input("number","60","reminder_before_minutes"),escalateAfter=input("number","120","escalate_after_minutes");interval.min="1";interval.max="365";catchUpWindow.min="0";catchUpWindow.max="365";reminderBefore.min="0";reminderBefore.max="10080";escalateAfter.min="0";escalateAfter.max="525600";const escalateAdmin=check("Escalate unresolved overdue work to Admin",true,"escalate_to_admin");const verify=check("Require Admin/Supervisor verification before completion",false,"requires_verification");const evidence=el("fieldset","ct-op-evidence");evidence.appendChild(el("legend","","Evidence to collect in the execution record"));[["before_photo","Before-work photo"],["after_photo","After-work photo"],["photo","Photo evidence (any stage)"],["document","Document or attachment"],["note","Completion note"]].forEach(([value,label])=>{const wrap=el("label","ct-op-evidence-choice");const option=document.createElement("input");option.type="checkbox";option.name="required_evidence";option.value=value;option.dataset.evidenceType=value;option.checked=false;option.setAttribute("aria-label",label);const textLabel=el("span",""," "+label);wrap.append(option,textLabel);evidence.appendChild(wrap);});grid.append(field("Operation name",title),field("Operation type",category),field("Priority",priority),field("Team",team),field("Location",location),field("Zone",zone),field("Assigned Supervisor or Employee",assignee),field("Due date and time",due),field("Estimated completion time (minutes)",estimated),field("Description",description),field("Instructions",instructions),field("Completion checklist",checklist,"Add one required item per line. If left empty, staff can submit without a checklist."),...(role()==="supervisor"?[field("Required qualifications",qualifications,"One qualification title per line. Staff must have matching qualifications recorded on their profile before submission.")]:[]),field("Schedule type",schedule),field("Schedule time zone",timezone));const recurrence=el("div","ct-op-recurrence");recurrence.dataset.opRecurrence="true";recurrence.hidden=true;recurrence.append(field("Repeat frequency",frequency),field("Every N days/weeks/months",interval),field("Missed-run policy",catchUp),field("Catch-up window (days)",catchUpWindow));escalateAdmin.wrap.className="ct-op-evidence-choice";verify.wrap.className="ct-op-evidence-choice";evidence.append(escalateAdmin.wrap,verify.wrap);const reminderPanel=el("div","ct-op-recurrence");reminderPanel.append(field("Remind before deadline (minutes)",reminderBefore),field("Escalate after overdue (minutes)",escalateAfter));const help=el("p","ct-op-warning","Recurring operations follow the schedule and missed-run policy you select. Reminders and escalations appear in MECHNAR notifications.");help.dataset.opSchedulerHelp="true";help.hidden=true;const checks=el("section","ct-op-completion-requirements");checks.append(el("h3","","Completion requirements"),el("p","ct-op-muted","Select any combination of evidence requirements. Staff must provide every selected item before they can submit. You can also independently require an Admin/Supervisor review; when enabled, submitted work stays awaiting review until an authorized reviewer approves or rejects it. Leave it off to complete work automatically after all other requirements are met."),evidence);const actions=el("div","ct-op-form-actions"),submit=el("button","ct-op-button ct-op-button-primary","Save operation");submit.type="submit";const status=el("p","ct-op-notice");status.hidden=true;status.dataset.opFormNotice="true";actions.append(submit,button("Cancel","ct-op-button ct-op-button-secondary",()=>closeForm(root)));const capacityWarning=el("aside","ct-op-capacity-warning");capacityWarning.hidden=true;capacityWarning.setAttribute("aria-live","polite");form.append(grid,capacityWarning,recurrence,reminderPanel,checks,help,actions,status);form.addEventListener("submit",async e=>{e.preventDefault();if(busy)return;const editId=form.dataset.editId;const evidenceTypes=Array.from(form.querySelectorAll('input[name="required_evidence"]:checked')).map(x=>x.value);const data={title:form.elements.title.value.trim(),description:form.elements.description.value.trim(),category:form.elements.category.value,priority:form.elements.priority.value,instructions:form.elements.instructions.value.trim(),checklist:form.elements.checklist.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),...(role()==="supervisor"?{required_qualifications:form.elements.required_qualifications?form.elements.required_qualifications.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean):[]}:{}),required_evidence:evidenceTypes,estimated_minutes:form.elements.estimated_minutes.value?Number(form.elements.estimated_minutes.value):null,requires_verification:form.elements.requires_verification.checked,team_id:form.elements.team_id.value?Number(form.elements.team_id.value):null,location_id:form.elements.location_id.value?Number(form.elements.location_id.value):null,zone_id:form.elements.zone_id.value?Number(form.elements.zone_id.value):null,assigned_to_id:form.elements.assigned_to_id.value?Number(form.elements.assigned_to_id.value):null,due_at:iso(form.elements.due_at.value),schedule_type:form.elements.schedule_type.value,schedule_timezone:form.elements.schedule_timezone.value.trim()||"UTC",reminder_before_minutes:Number(form.elements.reminder_before_minutes.value),escalate_after_minutes:Number(form.elements.escalate_after_minutes.value),escalate_to_admin:form.elements.escalate_to_admin.checked,recurrence_rule:form.elements.schedule_type.value==="recurring"?{frequency:form.elements.frequency.value,interval:Number(form.elements.interval.value)||1,catch_up_policy:form.elements.catch_up_policy.value,catch_up_window_days:Number(form.elements.catch_up_window_days.value)}:null};if(!data.title){notice(status,"Operation name is required.",true);return;}if(data.schedule_type==="recurring"&&!data.due_at){notice(status,"A first scheduled due date/time is required for recurring work.",true);return;}busy=true;submit.disabled=true;submit.textContent="Saving…";try{const res=editId?await API.patch("operations/"+editId,data):await API.post("operations",data);closeForm(root);notice(root.querySelector("[data-op-notice]"),res.message||"Operation saved.");try{await loadData();renderStats(root);makeFilters(root);renderRows(root);renderSupervisorCommandDeck(root);if(res.operation)await openDetail(res.operation.id);}catch(refreshError){notice(root.querySelector("[data-op-notice]"),(res.message||"Operation saved.")+" The directory could not refresh: "+(refreshError.message||"request failed")+".",true);}}catch(err){notice(status,err.message||"Could not save operation.",true);}finally{busy=false;submit.disabled=false;submit.textContent="Save operation";}});box.append(head,form);fillPlaceOptions(form);let capacityRequest=0;async function updateCapacityPreview(){const teamId=form.elements.team_id.value,assigneeId=form.elements.assigned_to_id.value,seq=++capacityRequest;if(!teamId){capacityWarning.hidden=true;return;}capacityWarning.hidden=false;capacityWarning.className="ct-op-capacity-warning";capacityWarning.textContent="Reviewing current team workload…";try{const query=new URLSearchParams({team_id:teamId});if(assigneeId)query.set("assigned_to_id",assigneeId);const response=await API.get("operations/capacity-preview?"+query.toString());if(seq!==capacityRequest)return;const x=response.capacity||{},busy=Number(x.busy_staff||0),total=Number(x.staff_count||0),available=Number(x.available_staff||0),rate=Number(x.utilization_percent||0);const lines=[x.team_name+": "+busy+" of "+total+" staff currently have open operations ("+rate+"% active). "+available+" staff have no active assignment recorded.",Number(x.high_priority_staff||0)+" staff members currently carry high/urgent work; "+Number(x.high_priority_operations||0)+" high/urgent operations across "+Number(x.open_operations||0)+" total open operations."];let warning=total===0?"No active Staff members are assigned to this team, so MECHNAR cannot assess its capacity.":rate>=85?"Capacity is critically constrained. Review existing assignments before adding more work.":rate>=70?"Capacity is becoming limited. Consider redistributing work before assigning another operation.":"";if(x.assignee){lines.push("Selected staff member: "+x.assignee.open_operations+" open operation(s), including "+x.assignee.high_priority_operations+" high/urgent; "+x.assignee.estimated_minutes+" estimated minutes recorded.");if(x.assignee.open_operations>=3)warning="The selected person already has several open assignments. Review their workload before assigning more.";}if(Number(x.unestimated_operations||0))lines.push(x.unestimated_operations+" open operation(s) have no effort estimate, so workload totals may be understated.");capacityWarning.replaceChildren(el("strong","",warning||"Current capacity overview"),el("p","",lines.join(" ")));if(warning)capacityWarning.classList.add("is-warning");}catch(error){if(seq!==capacityRequest)return;capacityWarning.textContent=error.message||"Current capacity could not be checked. Assignment remains available.";capacityWarning.classList.add("is-warning");}}team.addEventListener("change",updateCapacityPreview);assignee.addEventListener("change",updateCapacityPreview);if(team.value)updateCapacityPreview(); }
async function downloadEvidence(operationId,item){try{const config=window.CleanTrackConfig;const headers=new Headers();const token=AUTH.getAuthToken&&AUTH.getAuthToken();if(token)headers.set("Authorization","Bearer "+token);const response=await fetch(config.apiBaseUrl+"/operations/"+operationId+"/evidence/"+item.id+"/download",{method:"GET",headers,credentials:"include"});if(!response.ok){let message="Evidence download failed.";try{const data=await response.json();message=data.error||message;}catch(_){}throw new Error(message);}const blob=await response.blob(),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=item.original_filename||"operation-evidence";document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(error){alert(error.message||"Could not download evidence.");}}
function actionNotice(message,error){notice(host?.querySelector("[data-op-notice]"),message,error);}
async function action(action,id,payload={}){try{const res=await API.post("operations/"+id+"/"+action,payload);await loadData();renderStats(host);makeFilters(host);renderRows(host);actionNotice(res.message||"Operation updated.");await openDetail(id);}catch(err){actionNotice(err.message||"Operation action failed.",true);}}
async function review(id,decision){
 const promptText=decision==="approve"?"Write the approval message that will be emailed to the person who submitted this operation.":"Write the rejection reason and corrective instructions that will be emailed to the person who submitted this operation.";
 const feedback=prompt(promptText);
 if(feedback===null)return;
 if(!feedback.trim()){alert("A message is required before this decision can be sent.");return;}
 try{
  const result=await API.post("operations/"+id+"/review",{decision,feedback:feedback.trim()});
  await loadData();renderStats(host);makeFilters(host);renderRows(host);
  const delivery=result.email_delivery;
  const suffix=delivery==="sent"?" Approval message emailed successfully.":delivery==="failed"?" Decision saved, but the email could not be delivered.":delivery==="not_configured"?" Decision saved, but the recipient has no configured email address.":"";
  actionNotice((result.message||"Review decision saved.")+suffix,delivery==="failed"||delivery==="not_configured");
  await openDetail(id);
 }catch(error){actionNotice(error.message||"Review decision could not be saved.",true);}
}
function cancel(id){if(!confirm("Cancel this operation? The history will be retained."))return;const reason=prompt("Cancellation reason (optional):")||"Cancelled by authorized manager.";action("cancel",id,{reason});}
function closeReassign(root){const modal=root?._opReassignModal;if(modal)modal.hidden=true;restoreOperationsView(root,"reassign");}
function reassign(root,op){
 rememberOperationsView(root,"reassign");
 let modal=root._opReassignModal;
 if(!modal){
  modal=el("div","ct-op-form-modal ct-op-reassign-modal");modal.hidden=true;modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");modal.setAttribute("aria-label","Reassign operation");
  const backdrop=button("","ct-op-form-modal-backdrop",()=>closeReassign(root));backdrop.setAttribute("aria-label","Close reassignment form");
  const dialog=el("section","ct-op-form-modal-dialog ct-op-reassign-modal-dialog");
  const box=card("Reassign operation","Original assignment and reassignment reason will be retained in history.");box.classList.add("ct-op-reassign-card","ct-op-form-panel");
  const head=el("header","ct-op-card-head"),title=el("h2","","Reassign operation");head.append(title,button("×","ct-op-button ct-op-button-secondary",()=>closeReassign(root)));
  const form=el("form","ct-op-form"),candidates=opts.members.filter(m=>role()==="admin"?norm(m.role)!=="admin":norm(m.role)==="staff");
  const member=select(candidates.map(m=>[m.id,m.name+" · "+m.role]),"","assigned_to_id","Choose new assignee");member.required=true;
  const reason=textarea("","reason","Why is this operation being handed off?",3);reason.required=true;
  const status=el("p","ct-op-notice");status.hidden=true;
  const actions=el("div","ct-op-form-actions"),cancel=button("Cancel","ct-op-button ct-op-button-secondary",()=>closeReassign(root)),submit=el("button","ct-op-button ct-op-button-primary","Save reassignment");submit.type="submit";actions.append(cancel,submit);
  form.append(field("New assignee",member),field("Reason",reason),status,actions);box.append(head,form);dialog.appendChild(box);modal.append(backdrop,dialog);document.documentElement.appendChild(modal);
  modal._form=form;modal._member=member;modal._reason=reason;modal._status=status;modal._submit=submit;root._opReassignModal=modal;
  form.addEventListener("submit",async e=>{e.preventDefault();if(submit.disabled)return;try{submit.disabled=true;cancel.disabled=true;notice(status,"Saving reassignment…");const res=await API.post("operations/"+encodeURIComponent(modal._operationId)+"/reassign",{assigned_to_id:Number(member.value),reason:reason.value.trim()});closeReassign(root);await loadData();renderStats(root);makeFilters(root);renderRows(root);actionNotice(res.message||"Operation reassigned.");await openDetail(op.id,root);}catch(err){notice(status,err.message||"Reassignment failed.",true);}finally{submit.disabled=false;cancel.disabled=false;}});
  modal.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();closeReassign(root);}});
 }
 const member=modal._member,reason=modal._reason;
 modal._operationId=String(op.id);member.value="";reason.value="";notice(modal._status,"");modal.hidden=false;modal._submit.disabled=false;modal.querySelector(".ct-op-button")?.focus();
}
function buildExecutionCard(op){
const panel=card("Execution record","What happened on this attempt: checklist results, completion notes and verification decision.");
const attempts=Array.isArray(op.executions)?op.executions:[];
if(!attempts.length)panel.appendChild(el("p","ct-op-muted","No execution attempt has been recorded. The assigned person can start work from the operation details or the work queue, then complete and submit it here."));
attempts.forEach(execution=>{
const attempt=el("article","ct-op-execution-attempt");
const head=el("div","ct-op-execution-head");
head.append(el("strong","","Attempt "+execution.attempt_number+" · "+(execution.status||"Unknown")),el("small","ct-op-muted",(execution.performed_by_name||"Assigned user")+" · Started "+date(execution.started_at)));
attempt.appendChild(head);
if(execution.completion_notes)attempt.append(el("h4","","Completion notes"),el("p","ct-op-execution-notes",execution.completion_notes));
const checklist=Array.isArray(execution.checklist_results)?execution.checklist_results:[];
if(checklist.length){const list=el("ul","ct-op-checklist");checklist.forEach(item=>list.appendChild(el("li",item.completed?"is-complete":"is-incomplete",(item.completed?"✓ ":"○ ")+item.item)));attempt.appendChild(list);}
if(execution.submitted_at)attempt.append(el("small","ct-op-muted","Submitted "+date(execution.submitted_at)));
if(execution.verified_at)attempt.append(el("small","ct-op-muted","Reviewed by "+(execution.verified_by_name||"authorized reviewer")+" · "+date(execution.verified_at)));
if(execution.review_feedback)attempt.append(el("p","ct-op-review-feedback",execution.review_feedback));
panel.appendChild(attempt);
});
if(role()==="staff"&&status(op)==="in progress"&&String(op.assigned_to_id)===String(AUTH.getCurrentUser()?.id)){
const form=el("form","ct-op-execution-form");
const checkFields=[];
const checklist=Array.isArray(op.checklist)?op.checklist:[];
if(checklist.length){form.appendChild(el("h3","","Complete the checklist"));checklist.forEach(item=>{
const entry=check(item,false,"checklist");entry.input.required=true;checkFields.push({item,input:entry.input});form.appendChild(entry.wrap);
});}
const note=textarea("","completion_notes","Record what was completed, exceptions found, and corrective action taken.",4);
const requiresNote=(op.required_evidence||[]).includes("note");note.required=requiresNote;
form.appendChild(field(requiresNote?"Completion notes (required)":"Completion notes",note,requiresNote?"This operation requires a completion note.":"Optional unless required evidence includes a completion note."));
const submit=el("button","ct-op-button ct-op-button-primary",op.requires_verification===false?"Complete work":"Complete work & submit for review");submit.type="submit";
const statusNote=el("p","ct-op-notice");statusNote.hidden=true;
form.append(submit,statusNote);
form.addEventListener("submit",async event=>{
event.preventDefault();
const results=checkFields.map(row=>({item:row.item,completed:row.input.checked}));
submit.disabled=true;
try{
const response=await API.post("operations/"+op.id+"/submit",{completion_notes:note.value.trim(),checklist_results:results});
notice(host.querySelector("[data-op-notice]"),response.message||"Execution submitted.",false);
await loadData();renderStats(host);makeFilters(host);renderRows(host);await openDetail(op.id);
}catch(error){notice(statusNote,error.message||"Submission could not be saved.",true);submit.disabled=false;}
});
panel.appendChild(form);
}
return panel;
}
async function openDetail(id, rootContext){
 // Use the exact Operations page that owns the clicked orbit. The module-level
 // host can point at a stale page after workspace navigation or a repaint.
 const root=rootContext?.querySelector?.(".ct-operations-page")||rootContext||host?.querySelector?.(".ct-operations-page")||host;
 if(!root)return;
 chosen=id;
 const detail=root._opDetailPanel||root.querySelector("[data-op-detail]");
 const directory=root._opQueueModal?.querySelector("[data-op-directory]")||root.querySelector("[data-op-directory]");if(!detail||!directory)return;rememberOperationsView(root,"detail");detail.dataset.returnView=activeView;detail.hidden=false;detail.classList.add("ct-op-detail-panel");const backdrop=root._opDetailBackdrop||root.querySelector("[data-op-detail-backdrop]");if(backdrop){backdrop.hidden=false;backdrop.style.setProperty("position","fixed","important");backdrop.style.setProperty("inset","0","important");backdrop.style.setProperty("z-index","2147483003","important");document.documentElement.appendChild(backdrop);}detail.style.setProperty("position","fixed","important");detail.style.setProperty("left","50vw","important");detail.style.setProperty("top","50dvh","important");detail.style.setProperty("right","auto","important");detail.style.setProperty("bottom","auto","important");detail.style.setProperty("transform","translate(-50%,-50%)","important");detail.style.setProperty("width","min(900px,calc(100vw - 32px))","important");detail.style.setProperty("max-height","calc(100dvh - 32px)","important");detail.style.setProperty("height","auto","important");detail.style.setProperty("overflow-y","auto","important");detail.style.setProperty("z-index","2147483004","important");detail.style.setProperty("margin","0","important");document.documentElement.appendChild(detail);directory.hidden=!(root._opQueueModal&&!root._opQueueModal.hidden);const calendarPanel=root.querySelector("[data-op-calendar]");if(calendarPanel&&!calendarPanel.hidden)calendarPanel.hidden=true;detail.replaceChildren(el("p","ct-op-muted","Loading operation details…"));try{const res=await API.get("operations/"+id),op=res.operation||res,user=AUTH.getCurrentUser(),manage=canManage(op),s=status(op);detail.replaceChildren();const header=el("header","ct-op-detail-header"),back=button("← Back to operations","ct-op-button ct-op-button-secondary",()=>{closeDetail(root);});const intro=el("div");const pill=el("div","ct-op-detail-pills");pill.appendChild(el("span","ct-op-pill ct-op-status-"+norm(sLabel(op)).replace(/\s+/g,"-"),sLabel(op)));intro.append(el("p","ct-op-eyebrow","OPERATION "+op.id),el("h2","",op.title||"Untitled operation"),pill);const actions=el("div","ct-op-actions");const staffCanExecute=role()==="staff"&&(String(op.assigned_to_id)===String(user.id)||(op.assigned_to_id==null&&opts.teams.some(t=>String(t.id)===String(op.team_id))));if(staffCanExecute&&["assigned","pending","rejected"].includes(s))actions.appendChild(button("Start work","ct-op-button ct-op-button-primary",()=>action("start",op.id)));if(manage&&!["completed","approved","cancelled","canceled"].includes(s)){actions.appendChild(button("Edit","ct-op-button ct-op-button-secondary",()=>{setView(root,detail.dataset.returnView||"directory");showForm(root,op);}));actions.appendChild(button("Reassign","ct-op-button ct-op-button-secondary",()=>reassign(detail,op)));if(s==="submitted"&&String(op.assigned_to_id)!==String(user.id)){actions.appendChild(button("Verify and complete","ct-op-button ct-op-button-primary",()=>review(op.id,"approve")));actions.appendChild(button("Reject with reason","ct-op-button ct-op-button-danger",()=>review(op.id,"reject")));}actions.appendChild(button("Cancel operation","ct-op-button ct-op-button-danger",()=>cancel(op.id)));}header.append(back,intro,actions);detail.appendChild(header);
const grid=el("div","ct-op-detail-grid"),info=card("Operation information"),dl=el("dl","ct-op-detail-data");const infoRows=[["Operation type",op.task_type||op.category],["Priority",op.priority],["Description",op.description],["Instructions",op.instructions],["Created by",op.created_by_name||("User "+op.created_by_id)],["Created on",date(op.created_at)],["Last updated",date(op.updated_at)],["Assigned by",((op.history||[]).find(h=>["assigned","created","reassigned"].includes(norm(h.action)))||{}).actor_name||"Not recorded"],["Current assignee",op.assigned_to_name||"Unassigned"],["Original assignment",op.original_assigned_to_name||"Not recorded"],["Supervisor",op.assigned_supervisor_name||"Not assigned"],["Team",idName(opts.teams,op.team_id)||"Not assigned"],["Location",idName(opts.locations,op.location_id)||"Not assigned"],["Zone",idName(opts.zones,op.zone_id)||"Not assigned"],["Due date",date(op.due_at)],["Original deadline",date(op.original_due_at)],["Schedule",op.schedule_type||"one_time"],["Time estimate",op.estimated_minutes?op.estimated_minutes+" minutes":"Not set"],["Verification",op.requires_verification===false?"Not required":"Required"],["Required qualifications",(op.required_qualifications||[]).join(", ")||"None"],["Submitted",date(op.submitted_at)],["Reviewed",date(op.reviewed_at)]];infoRows.forEach(([k,v])=>dl.append(el("dt","",k),el("dd","",v||"—")));info.appendChild(dl);grid.appendChild(info);grid.appendChild(buildExecutionCard(op));const ev=card("Checklist and execution evidence","Evidence is recorded against execution, not attached to the reusable operation definition.");const list=el("ul","ct-op-checklist");(op.checklist||[]).forEach(x=>list.appendChild(el("li","",x)));if(!list.childElementCount)list.appendChild(el("li","ct-op-muted","No checklist defined."));ev.append(el("h3","","Checklist"),list,el("h3","","Required evidence"));const required=el("ul","ct-op-checklist");(op.required_evidence||[]).forEach(x=>required.appendChild(el("li","",({photo:"Photo evidence (any stage)",before_photo:"Before-work photo",after_photo:"After-work photo",document:"Document or attachment",note:"Completion note"})[x]||x)));if(!required.childElementCount)required.appendChild(el("li","ct-op-muted","No evidence types required."));ev.append(required);const uploaded=Array.isArray(op.evidence)?op.evidence:[],uploadedList=el("div","ct-op-evidence-list");if(!uploaded.length)uploadedList.appendChild(el("p","ct-op-muted","No execution evidence has been uploaded yet."));uploaded.forEach(item=>{const row=el("div","ct-op-evidence-item"),copy=el("div");copy.append(el("strong","",item.original_filename||"Evidence file"),el("small","ct-op-muted",(item.evidence_type||"document")+" · "+(item.stage||"execution")+(item.execution_id&&Array.isArray(op.executions)?" · Attempt "+((op.executions.find(x=>String(x.id)===String(item.execution_id))||{}).attempt_number||"—"):"")+" · "+(item.uploaded_by_name||("User "+item.uploaded_by_id))+" · "+date(item.created_at)));const download=button("Download","ct-op-button ct-op-button-secondary",()=>downloadEvidence(op.id,item));row.append(copy,download);uploadedList.appendChild(row);});ev.appendChild(uploadedList);if(role()==="staff"&&String(op.assigned_to_id)===String(AUTH.getCurrentUser()?.id)&&["in progress","submitted","completed","approved","verified"].includes(s)){const uploadForm=el("form","ct-op-evidence-upload"),fileInput=input("file",null,"file"),stageSelect=select([["before","Before-work photo"],["after","After-work photo"],["general","General evidence"]],"after","stage","Photo stage");fileInput.accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.doc,.docx";fileInput.required=true;fileInput.addEventListener("change",()=>{const file=fileInput.files&&fileInput.files[0];if(!file)return;if(file.type.startsWith("image/")){if(stageSelect.value==="general")stageSelect.value="after";}else{stageSelect.value="general";}});const statusNote=el("p","ct-op-notice");statusNote.hidden=true;const uploadButton=el("button","ct-op-button ct-op-button-primary","Upload execution evidence");uploadButton.type="submit";uploadForm.append(field("Photo or document (up to 8 MB)",fileInput,"Before/after photos are attached to the execution record; voice notes are not accepted here."),field("Photo stage",stageSelect,"For documents, the backend records the execution stage."),uploadButton,statusNote);uploadForm.addEventListener("submit",async event=>{event.preventDefault();const file=fileInput.files&&fileInput.files[0];if(!file)return;const body=new FormData();body.append("file",file);body.append("stage",stageSelect.value);uploadButton.disabled=true;try{const response=await API.post("operations/"+op.id+"/evidence",body);notice(statusNote,response.message||"Evidence uploaded.");await loadData();await openDetail(op.id);}catch(error){notice(statusNote,error.message||"Evidence could not be uploaded.",true);}finally{uploadButton.disabled=false;}});ev.appendChild(uploadForm);}else{ev.appendChild(el("p","ct-op-muted","Evidence upload becomes available after work has started."));}if(op.review_feedback)ev.append(el("h3","","Latest review / rejection reason"),el("p","ct-op-review-feedback",op.review_feedback));grid.appendChild(ev);detail.appendChild(grid);
const history=card("Operation history","Chronological record of assignments, changes, execution, evidence, deadlines and review decisions.");const events=el("ol","ct-op-history");
 const prettyKey=key=>String(key||"").replace(/_/g," ").replace(/\b\w/g,ch=>ch.toUpperCase());
 const readable=value=>value===null||value===undefined||value===""?"Not set":typeof value==="boolean"?(value?"Yes":"No"):Array.isArray(value)?(value.length?value.join(", "):"None"):typeof value==="object"?JSON.stringify(value):String(value);
 (op.history||[]).forEach(h=>{
  const li=el("li","ct-op-history-entry"),top=el("div","ct-op-history-entry-head");
  top.append(el("strong","",prettyKey(h.action||"updated")),el("time","ct-op-muted",date(h.created_at)));
  const actor=(h.actor_name||"Unknown actor")+(h.actor_role?" · "+h.actor_role:"");
  li.append(top,el("small","ct-op-muted",actor));
  if(h.message)li.appendChild(el("p","",h.message));
  if(h.previous_status||h.new_status)li.appendChild(el("p","ct-op-history-status","Status: "+(h.previous_status||"—")+" → "+(h.new_status||"—")));
  const details=h.details&&typeof h.details==="object"?h.details:{};
  const changes=details.changes&&typeof details.changes==="object"?details.changes:null;
  if(changes){
   const list=el("ul","ct-op-history-changes");
   Object.entries(changes).forEach(([key,change])=>{
    const before=change&&typeof change==="object"&&"before" in change?readable(change.before):"";
    const after=change&&typeof change==="object"&&"after" in change?readable(change.after):readable(change);
    list.appendChild(el("li","",prettyKey(key)+": "+(before?before+" → ":"")+after));
   });
   if(list.childElementCount)li.appendChild(list);
  }
  Object.entries(details).filter(([key])=>key!=="changes"&&!["title","previous_status","new_status","message"].includes(key)).forEach(([key,value])=>{
   if(value===null||value===undefined||value==="")return;
   li.appendChild(el("small","ct-op-muted",prettyKey(key)+": "+readable(value)));
  });
  events.appendChild(li);
 });
 if(!events.childElementCount)history.appendChild(el("p","ct-op-muted","No history is recorded yet."));
 else history.appendChild(events);
 detail.appendChild(history);
 if(Array.isArray(op.executions)&&op.executions.length){
  const attempts=card("Execution attempts","Each submission attempt is retained separately, including the performer, checklist, notes and review outcome.");
  op.executions.forEach(ex=>{
   const item=el("article","ct-op-execution-attempt");
   item.append(el("h3","","Attempt "+ex.attempt_number+" · "+(ex.status||"Unknown")),el("p","ct-op-muted",(ex.performed_by_name||"Unknown performer")+" · Started "+date(ex.started_at)+" · Submitted "+date(ex.submitted_at)));
   if(ex.completion_notes)item.appendChild(el("p","",ex.completion_notes));
   if(Array.isArray(ex.checklist_results)&&ex.checklist_results.length){
    const checklist=el("ul","ct-op-checklist");
    ex.checklist_results.forEach(result=>checklist.appendChild(el("li","",((result.completed?"✓ ":"○ ")+(result.item||"Checklist item")))));
    item.appendChild(checklist);
   }
   if(ex.review_feedback)item.append(el("strong","","Review message"),el("p","",ex.review_feedback));
   if(ex.verified_by_name)item.appendChild(el("small","ct-op-muted","Reviewed by "+ex.verified_by_name+" · "+date(ex.verified_at)));
   attempts.appendChild(item);
  });
  detail.appendChild(attempts);
 }}catch(err){detail.replaceChildren(el("p","ct-op-error",err.message||"Details could not be loaded."),button("Back to operations","ct-op-button",()=>closeDetail(root)));}}

async function openMaintenancePanel(root){
 rememberOperationsView(root,"maintenance");
 let modal=root._maintenanceModal;
 if(!modal){
  modal=el("div","ct-op-maintenance-modal");modal.hidden=true;modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");modal.setAttribute("aria-label","Maintenance and repairs");
  const backdrop=button("","ct-op-maintenance-backdrop",()=>{modal.hidden=true;restoreOperationsView(root,"maintenance");});
  const panel=el("section","ct-op-maintenance-dialog");
  const head=el("header","ct-op-maintenance-head");
  const heading=el("div","");heading.append(el("span","ct-op-eyebrow","OPERATIONS SUPPORT"),el("h2","","Maintenance & repairs"),el("p","ct-op-muted",role()==="supervisor"?"Report a fault to your organization Admin and follow its review status.":"Review maintenance requests raised by your Supervisors."));
  const close=button("×","ct-op-maintenance-close",()=>{modal.hidden=true;restoreOperationsView(root,"maintenance");});close.setAttribute("aria-label","Close maintenance panel");head.append(heading,close);
  const body=el("div","ct-op-maintenance-body");body.dataset.maintenanceBody="true";
  panel.append(head,body);modal.append(backdrop,panel);document.documentElement.appendChild(modal);root._maintenanceModal=modal;
  modal.addEventListener("keydown",event=>{if(event.key==="Escape"){modal.hidden=true;restoreOperationsView(root,"maintenance");}});
 }
 modal.hidden=false;
 await renderMaintenancePanel(root);
}
async function renderMaintenancePanel(root){
 const modal=root._maintenanceModal,body=modal?.querySelector("[data-maintenance-body]");if(!body)return;
 body.replaceChildren(el("p","ct-op-muted","Loading maintenance requests…"));
 try{
  const response=await API.get("operations/maintenance-requests"),items=Array.isArray(response.items)?response.items:[];
  body.replaceChildren();
  if(role()==="supervisor"){
   const formCard=card("Report a maintenance issue","This request is sent to your organization Admin. You do not need to contact a repair provider.");
   const form=el("form","ct-op-maintenance-form");
   const title=input("text","","title","e.g. Air conditioner not cooling");title.required=true;title.maxLength=180;
   const issue=select(["Electrical","Plumbing","HVAC","Furniture","Building / facility","Equipment","IT / network","General repair","Other"].map(x=>[x,x]),"General repair","issue_type","Select issue type");
   const priority=select(PRIORITIES.map(x=>[x,x]),"Normal","priority","Select priority");
   const team=select(opts.teams.map(x=>[x.id,x.name]),opts.teams.length===1?opts.teams[0].id:"","team_id","Select responsible team");team.required=true;
   const location=select(opts.locations.map(x=>[x.id,x.name]),"","location_id","Select location (optional)");
   const zone=select([],"","zone_id","Select zone (optional)");
   const asset=input("text","","asset_reference","Asset / equipment ID (optional)");asset.maxLength=160;
   const description=textarea("","description","Describe what is broken, where it is, when it started, and any impact on operations.",4);description.required=true;description.maxLength=5000;
   const safety=check("This issue may affect safety or create an immediate hazard",false,"safety_impact");
   const statusNote=el("p","ct-op-notice");statusNote.hidden=true;
   const submit=el("button","ct-op-button ct-op-button-primary","Send request to Admin");submit.type="submit";
   const updatePlaces=()=>{const teamId=team.value,locId=location.value;const locs=opts.locations.filter(x=>!teamId||!x.team_id||String(x.team_id)===teamId);const current=location.value;location.replaceChildren(new Option("Select location (optional)",""),...locs.map(x=>new Option(x.name,x.id)));location.value=locs.some(x=>String(x.id)===current)?current:"";const zones=opts.zones.filter(x=>(!locId||String(x.location_id)===locId)&&(!teamId||!x.team_id||String(x.team_id)===teamId));const old=zone.value;zone.replaceChildren(new Option("Select zone (optional)",""),...zones.map(x=>new Option(x.name,x.id)));zone.value=zones.some(x=>String(x.id)===old)?old:"";};
   team.addEventListener("change",updatePlaces);location.addEventListener("change",updatePlaces);updatePlaces();
   form.append(field("Issue title",title),field("Issue category",issue),field("Priority",priority),field("Team",team),field("Location",location),field("Zone",zone),field("Asset / equipment reference",asset),field("What happened?",description),safety.wrap,submit,statusNote);
   form.addEventListener("submit",async event=>{event.preventDefault();submit.disabled=true;notice(statusNote,"Sending request…");try{const result=await API.post("operations/maintenance-requests",{title:title.value.trim(),issue_type:issue.value,priority:priority.value,team_id:Number(team.value),location_id:location.value?Number(location.value):null,zone_id:zone.value?Number(zone.value):null,asset_reference:asset.value.trim(),description:description.value.trim(),safety_impact:safety.input.checked});notice(statusNote,result.message||"Request sent to Admin.");form.reset();team.value=opts.teams.length===1?String(opts.teams[0].id):"";updatePlaces();await renderMaintenancePanel(root);}catch(error){notice(statusNote,error.message||"Could not send maintenance request.",true);}finally{submit.disabled=false;}});
   formCard.appendChild(form);body.appendChild(formCard);
  }
  const listCard=card(role()==="supervisor"?"Your maintenance requests":"Incoming maintenance requests","Live request records and their current Admin review status.");
  const summary=el("div","ct-op-maintenance-summary");
  const open=items.filter(x=>!["Completed","Rejected"].includes(x.status));
  [["Total requests",items.length],["Awaiting Admin",items.filter(x=>x.status==="Awaiting Admin review").length],["In progress",items.filter(x=>/progress|arranging/i.test(x.status)).length],["Closed",items.length-open.length]].forEach(([label,value])=>{const tile=el("article","ct-op-maintenance-stat");tile.append(el("span","",label),el("strong","",value));summary.appendChild(tile);});
  listCard.appendChild(summary);
  if(!items.length)listCard.appendChild(el("p","ct-op-empty",role()==="supervisor"?"You have not raised any maintenance requests yet.":"There are no maintenance requests from Supervisors yet."));
  items.forEach(item=>{const row=el("article","ct-op-maintenance-row"),top=el("div","ct-op-maintenance-row-top");top.append(el("strong","",item.title),el("span","ct-op-pill ct-op-maintenance-status",item.status));row.append(top,el("p","ct-op-muted",item.description),el("div","ct-op-maintenance-meta",(item.issue_type||"Repair")+" · "+item.priority+" priority · "+(item.location_name||"Location not specified")+(item.zone_name?" / "+item.zone_name:"")+" · "+(item.team_name||"Team not specified")),el("small","ct-op-muted","Raised by "+(item.requested_by_name||"Supervisor")+" · "+date(item.created_at)));if(item.asset_reference)row.appendChild(el("small","ct-op-muted","Asset: "+item.asset_reference));if(item.safety_impact)row.appendChild(el("p","ct-op-maintenance-safety","Safety impact flagged"));if(item.admin_note)row.appendChild(el("p","ct-op-maintenance-admin-note","Admin update: "+item.admin_note));
  if(role()==="admin"&&!["Completed","Rejected"].includes(item.status)){
   const controls=el("div","ct-op-maintenance-review");
   const note=textarea(item.admin_note||"","admin_note","Add an update or rejection reason…",2);note.maxLength=3000;
   const noteField=field("Admin note",note,"A reason is required when rejecting a request.");
   const actions=el("div","ct-op-maintenance-review-actions");
   const sendDecision=async(decision)=>{
    const value=note.value.trim();
    if(decision==="reject"&&!value){notice(reviewNotice,"Add a reason before rejecting this request.",true);note.focus();return;}
    actions.querySelectorAll("button").forEach(b=>b.disabled=true);
    notice(reviewNotice,"Updating request…");
    try{const result=await API.patch("operations/maintenance-requests/"+item.id,{decision,admin_note:value});notice(reviewNotice,result.message||"Request updated.");await renderMaintenancePanel(root);}
    catch(error){notice(reviewNotice,error.message||"Could not update this request.",true);actions.querySelectorAll("button").forEach(b=>b.disabled=false);}
   };
   const reviewNotice=el("p","ct-op-notice");reviewNotice.hidden=true;
   if(item.status==="Awaiting Admin review"){
    actions.append(button("Approve request","ct-op-button ct-op-button-primary",()=>sendDecision("approve")),button("Reject request","ct-op-button ct-op-button-secondary",()=>sendDecision("reject")));
   }else{
    if(!/progress/i.test(item.status))actions.append(button("Mark repair in progress","ct-op-button ct-op-button-primary",()=>sendDecision("in_progress")));
    actions.append(button("Mark completed","ct-op-button ct-op-button-secondary",()=>sendDecision("complete")));
   }
   controls.append(noteField,actions,reviewNotice);row.appendChild(controls);
  }
  listCard.appendChild(row);});
  const refresh=button("↻ Refresh requests","ct-op-button ct-op-button-secondary",()=>renderMaintenancePanel(root));listCard.appendChild(refresh);body.appendChild(listCard);
 }catch(error){body.replaceChildren(el("p","ct-op-error",error.message||"Maintenance requests could not be loaded."));}
}

function closeStatsPanel(root){
 const modal=root?._opStatsModal,stats=root?.querySelector("[data-op-stats]");
 if(!modal)return;
 if(stats&&modal._body&&stats.parentNode===modal._body)root.insertBefore(stats,modal);
 if(stats&&role()==="supervisor")stats.hidden=true;
 modal.hidden=true;
 restoreOperationsView(root,"stats");
}
function openStatsPanel(root){
 rememberOperationsView(root,"stats");
 const stats=root.querySelector("[data-op-stats]");if(!stats)return;
 let modal=root._opStatsModal;
 if(!modal){
  modal=el("div","ct-op-stats-modal");modal.hidden=true;modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");modal.setAttribute("aria-label","Operations analytics");
  const backdrop=button("","ct-op-stats-backdrop",()=>closeStatsPanel(root));
  const panel=el("section","ct-op-stats-dialog");
  const head=el("header","ct-op-stats-head"),copy=el("div","");
  copy.append(el("span","ct-op-queue-modal-eyebrow","SUPERVISOR OPERATIONS"),el("h2","","Operations analytics"),el("p","ct-op-muted","Live totals calculated from operations currently visible to your account."));
  const close=button("×","ct-op-queue-modal-close",()=>closeStatsPanel(root));close.setAttribute("aria-label","Close operations analytics");
  const body=el("div","ct-op-stats-body");head.append(copy,close);panel.append(head,body);modal.append(backdrop,panel);document.documentElement.appendChild(modal);modal._body=body;modal._closeButton=close;root._opStatsModal=modal;
  modal.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();closeStatsPanel(root);}});
 }
 modal._body.appendChild(stats);stats.hidden=false;renderStats(root);modal.hidden=false;modal._closeButton?.focus();
}

const OP_SVG_NS="http://www.w3.org/2000/svg";
function opSvg(tag,attrs={},textValue){
 const node=document.createElementNS(OP_SVG_NS,tag);
 Object.entries(attrs).forEach(([key,value])=>node.setAttribute(key,String(value)));
 if(textValue!==undefined)node.textContent=String(textValue);
 return node;
}
function supervisorQueueGroups(){
 return [
  ["WORKLOAD",[["all","ALL"],["admin","ADMIN"],["issued","ISSUED"],["mine","MINE"]]],
  ["TEAM",[["team","TEAM"]]],
  ["ATTENTION",[["attention","ATTENTION"],["review","REVIEW"]]],
  ["PLANNING",[["scheduled","SCHEDULED"],["recurring","RECURRING"]]]
 ];
}
function setSupervisorQueue(root,key){
 supervisorQueue=key||"all";
 filter={q:"",status:"",category:"",location:"",zone:"",team:"",supervisor:"",priority:"",from:"",to:""};
 activeView="directory";
 makeFilters(root);renderRows(root);renderSupervisorCommandDeck(root);
}
function closeTeamSummaryPanel(root){
 const modal=root?._opTeamSummaryModal;
 if(!modal)return;
 modal.hidden=true;
 restoreOperationsView(root,"team-summary");
}
function openTeamSummaryPanel(root){
 rememberOperationsView(root,"team-summary");
 let modal=root._opTeamSummaryModal;
 if(!modal){
  modal=el("div","ct-op-team-summary-modal");modal.hidden=true;
  modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");modal.setAttribute("aria-label","My Team operational summary");
  const backdrop=button("","ct-op-team-summary-backdrop",()=>closeTeamSummaryPanel(root));
  const panel=el("section","ct-op-team-summary-dialog");
  const head=el("header","ct-op-team-summary-head"),copy=el("div","");
  copy.append(el("span","ct-op-queue-modal-eyebrow","SUPERVISOR OPERATIONS"),el("h2","","My Team"),el("p","ct-op-muted","Your team’s operational workload."));
  const close=button("×","ct-op-queue-modal-close",()=>closeTeamSummaryPanel(root));close.setAttribute("aria-label","Close My Team summary");
  const body=el("div","ct-op-team-summary-body");
  head.append(copy,close);panel.append(head,body);modal.append(backdrop,panel);document.documentElement.appendChild(modal);
  modal._body=body;modal._closeButton=close;root._opTeamSummaryModal=modal;
  modal.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();closeTeamSummaryPanel(root);}});
 }
 const all=rows.slice(),late=all.filter(overdue);
 const active=all.filter(op=>["assigned","pending","in progress","submitted"].includes(status(op))&&!completed(op)&&!cancelled(op));
 const review=all.filter(op=>status(op)==="submitted"&&op.requires_verification!==false);
 const stats=[["NOT OVERDUE",all.length-late.length,"is-good"],["TOTAL",all.length,""],["ACTIVE",active.length,""],["OVERDUE",late.length,"is-warning"],["AWAITING REVIEW",review.length,""]];
 const grid=el("div","ct-op-team-summary-grid");
 stats.forEach(([label,value,kind])=>{const item=el("div","ct-op-team-summary-metric "+kind);item.append(el("span","",label),el("strong","",String(value)));grid.appendChild(item);});
 modal._body.replaceChildren(grid);
 if(modal.parentNode!==document.documentElement)document.documentElement.appendChild(modal);
 modal.hidden=false;modal._closeButton?.focus();
}

function renderSupervisorCommandDeck(root){
 const deck=root?.querySelector("[data-supervisor-command-deck]");
 if(!deck)return;
 deck.replaceChildren();
 const all=rows.slice(),visible=filtered();
 const late=all.filter(op=>overdue(op));
 const review=all.filter(op=>status(op)==="submitted"&&op.requires_verification!==false);
 const active=all.filter(op=>["assigned","pending","in progress","submitted"].includes(status(op))&&!completed(op)&&!cancelled(op));
 const integrity=all.length?Math.round((all.length-late.length)/all.length*100):null;
 const queueItems=[
  ["all","ALL OPERATIONS"],["admin","ADMIN ASSIGNED"],["issued","ASSIGNED BY ME"],
  ["mine","ASSIGNED TO ME"],["team","MY TEAM"],["attention","NEEDS ATTENTION"],
  ["review","AWAITING REVIEW"],["scheduled","SCHEDULED"],["recurring","RECURRING"]
 ];
 const destinations=[
  ["calendar","SCHEDULE"],["maintenance","MAINTENANCE"],["blockers","BLOCKERS"],["analytics","ANALYTICS"]
 ];
 const baseFilter=filter,baseQueue=supervisorQueue;
 const queueCount=key=>{
  try{
   filter={q:"",status:"",category:"",location:"",zone:"",team:"",supervisor:"",priority:"",from:"",to:""};
   supervisorQueue=key;return filtered().length;
  }finally{filter=baseFilter;supervisorQueue=baseQueue;}
 };
 const selectedLabel=queueItems.find(x=>x[0]===supervisorQueue)?.[1]||"OPERATIONS";
 const section=el("section","ct-op-command-map-section ct-op-command-orbit-section");
 const map=el("div","ct-op-command-map ct-op-command-orbit");
 const svg=opSvg("svg",{viewBox:"0 0 1280 720",role:"group","aria-label":"Interactive rotating operations orbit. Select an orbital channel to change the operations shown, or select an operation to open it."});
 const defs=opSvg("defs");
 const glow=opSvg("radialGradient",{id:"ct-op-orbit-glow",cx:"50%",cy:"49%",r:"58%"});
 glow.append(opSvg("stop",{offset:"0","stop-color":"#202d4b"}),opSvg("stop",{offset:"1","stop-color":"#090f1d"}));
 const grid=opSvg("pattern",{id:"ct-op-orbit-grid",width:"36",height:"36",patternUnits:"userSpaceOnUse"});
 grid.appendChild(opSvg("path",{d:"M36 0H0V36",fill:"none",stroke:"#1b2941","stroke-width":"1"}));
 defs.append(glow,grid);svg.appendChild(defs);
 svg.append(opSvg("rect",{width:"1280",height:"720",fill:"url(#ct-op-orbit-glow)"}),opSvg("rect",{width:"1280",height:"720",fill:"url(#ct-op-orbit-grid)",opacity:".42"}));
 const cx=640,cy=350;
 [105,205,300].forEach((r,i)=>svg.appendChild(opSvg("circle",{cx,cy,r,fill:"none",stroke:i===2?"#465777":"#293956","stroke-width":i===2?"1.5":"1","stroke-dasharray":i===1?"3 9":"none",opacity:".85"})));
 svg.appendChild(opSvg("circle",{cx,cy,r:300,fill:"none",stroke:"#7185aa","stroke-width":"1","stroke-dasharray":"2 18",opacity:".7",class:"ct-op-orbit-track"}));
 const sweep=opSvg("path",{d:"M640 350 L640 50 A300 300 0 0 1 852 138 Z",fill:"#4fd1c5",opacity:".07",class:"ct-op-orbit-sweep"});
 svg.appendChild(sweep);
 const outer=opSvg("g",{class:"ct-op-orbit-rotor"});
 const outerCount=queueItems.length+destinations.length;
 const outerRadius=290;
 [...queueItems.map(x=>({...x,kind:"queue"})),...destinations.map(x=>({...x,kind:"destination"}))].forEach((item,index)=>{
  const angle=(-Math.PI/2)+(2*Math.PI*index/outerCount);
  const x=cx+Math.cos(angle)*outerRadius,y=cy+Math.sin(angle)*outerRadius;
  const activeNode=item.kind==="queue"&&item[0]===supervisorQueue;
  const count=item.kind==="queue"?queueCount(item[0]):null;
  const g=opSvg("g",{class:"ct-op-orbit-channel"+(activeNode?" is-active":""),"data-orbit-channel":item[0],tabindex:"0",role:"button","aria-label":item[1]+(count===null?"":", "+count+" operations")});
  g.append(opSvg("circle",{cx:x,cy:y,r:activeNode?48:40,fill:activeNode?"#243a59":item.kind==="destination"?"#18243a":"#121d32",stroke:activeNode?"#a9c5ec":item.kind==="destination"?"#687b9d":"#4c6287","stroke-width":activeNode?"2.8":"1.6"}));
  g.append(opSvg("circle",{cx:x,cy:y,r:activeNode?55:46,fill:"none",stroke:activeNode?"#9fbde8":"#405575","stroke-width":"1",opacity:activeNode?".72":".38",class:"ct-op-orbit-node-halo"}));
  const label=opSvg("text",{x,y:item.kind==="queue"?y-7:y-3,"text-anchor":"middle",fill:"#edf3ff","font-size":"9","font-weight":"700","letter-spacing":".35"});
  const words=item[1].split(" ");
  const lines=words.length>2?[words.slice(0,2).join(" "),words.slice(2).join(" ")]:[item[1]];
  lines.forEach((line,lineIndex)=>label.appendChild(opSvg("tspan",{x,dy:lineIndex===0?0:11},line)));
  g.appendChild(label);
  if(count!==null)g.append(opSvg("text",{x,y:y+23,"text-anchor":"middle",fill:activeNode?"#b9d2f4":"#93a4c2","font-size":"14","font-weight":"700"},String(count)));
  g.append(opSvg("circle",{cx:x,cy:y,r:56,fill:"transparent",stroke:"none","pointer-events":"all"}));
  const activate=()=>{
   if(item.kind==="queue"){setSupervisorQueue(root,item[0]);return;}
   if(item[0]==="calendar"){setView(root,"calendar");return;}
   if(item[0]==="maintenance"){openMaintenancePanel(root);return;}
   if(item[0]==="blockers"){setView(root,"blockers");return;}
   if(item[0]==="analytics"){openStatsPanel(root);return;}
  };
  g.addEventListener("click",activate);
  g.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();activate();}});
  outer.appendChild(g);
 });
 svg.appendChild(outer);
 const inner=opSvg("g",{class:"ct-op-orbit-inner"});
 const operationLimit=12;
 const shown=visible.slice(0,operationLimit);
 shown.forEach((op,index)=>{
  const angle=(-Math.PI/2)+(2*Math.PI*index/Math.max(shown.length,1));
  const radius=shown.length<=6?155:185;
  const x=cx+Math.cos(angle)*radius,y=cy+Math.sin(angle)*radius;
  const isLate=overdue(op),node=opSvg("g",{class:"ct-op-orbit-operation"+(isLate?" is-overdue":""),tabindex:"0",role:"button","aria-label":"Open "+(op.title||"Untitled operation")});
  node.append(opSvg("circle",{cx:x,cy:y,r:35,fill:"#111c30",stroke:isLate?"#d99b50":"#7792ba","stroke-width":"1.8"}));
  node.append(opSvg("circle",{cx:x,cy:y,r:41,fill:"none",stroke:isLate?"#d99b50":"#597397","stroke-width":"1",opacity:".35"}));
  const title=String(op.title||"Untitled operation");
  const shortTitle=title.length>17?title.slice(0,16)+"…":title;
  node.append(opSvg("text",{x,y:y-3,"text-anchor":"middle",fill:"#f0f4fc","font-size":"10","font-weight":"700"},shortTitle));
  node.append(opSvg("text",{x,y:y+13,"text-anchor":"middle",fill:isLate?"#ffc06c":"#9eb0ce","font-size":"9"},sLabel(op).toUpperCase().slice(0,14)));
  const location=idName(opts.locations,op.location_id)||"No location";
  const zone=idName(opts.zones,op.zone_id);
  const context=zone?location+" / "+zone:location;
  node.append(opSvg("text",{x,y:y+25,"text-anchor":"middle",fill:"#8295b5","font-size":"7.5"},String(context).length>20?String(context).slice(0,19)+"…":context));
  node.append(opSvg("title",{},title+" · "+context+" · "+sLabel(op)));
  node.append(opSvg("circle",{cx:x,cy:y,r:42,fill:"transparent",stroke:"none","pointer-events":"all"}));
  node.dataset.operationId=String(op.id);
  const open=event=>{event?.preventDefault?.();event?.stopPropagation?.();openDetail(op.id,root);};
  node.addEventListener("click",open);
  node.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();open();}});
  inner.appendChild(node);
 });
 svg.appendChild(inner);
 const center=opSvg("g",{class:"ct-op-orbit-core"});
 center.append(opSvg("circle",{cx,cy,r:76,fill:"#101a2e",stroke:"#8299bd","stroke-width":"2"}),opSvg("circle",{cx,cy,r:66,fill:"none",stroke:"#4fd1c5","stroke-width":"1","stroke-dasharray":"3 7",class:"ct-op-orbit-core-ring"}));
 center.append(opSvg("text",{x:cx,y:cy-17,"text-anchor":"middle",fill:"#9eafcc","font-size":"10","letter-spacing":"2"},"ACTIVE CHANNEL"));
 center.append(opSvg("text",{x:cx,y:cy+10,"text-anchor":"middle",fill:"#f2f5fc","font-size":"17","font-weight":"800"},String(visible.length)));
 center.append(opSvg("text",{x:cx,y:cy+31,"text-anchor":"middle",fill:"#9eafcc","font-size":"10","letter-spacing":"1"},selectedLabel.slice(0,18)));
 svg.appendChild(center);
 if(!visible.length)svg.appendChild(opSvg("text",{x:cx,y:cy+128,"text-anchor":"middle",fill:"#9eafcc","font-size":"13"},"No operations in this channel"));
 if(visible.length>operationLimit)svg.appendChild(opSvg("text",{x:cx,y:cy+112,"text-anchor":"middle",fill:"#9eafcc","font-size":"11"},"+"+(visible.length-operationLimit)+" more in the register below"));
 map.appendChild(svg);
 section.appendChild(map);
 const queueAction=el("div","ct-op-command-queue-action ct-op-command-panel-actions");
 queueAction.append(
  button("Open work queue","ct-op-button ct-op-button-secondary",()=>openQueueModal(root)),
  button("My Team","ct-op-button ct-op-button-secondary",()=>openTeamSummaryPanel(root))
 );
 deck.append(section,queueAction);
}
function buildSupervisorCommandDeck(root){
 const deck=el("section","ct-op-command-deck");deck.dataset.supervisorCommandDeck="true";
 root.appendChild(deck);renderSupervisorCommandDeck(root);
}
function shell(container,mode){document.querySelectorAll(".ct-op-form-modal").forEach(node=>node.remove());container.replaceChildren();const root=el("section","ct-operations-page"+(role()==="supervisor"?" ct-op-supervisor-page":"")),user=AUTH.getCurrentUser(),isEmployee=role()==="staff",header=el("header","ct-op-header"),intro=el("div");intro.append(el("p","ct-op-eyebrow",isEmployee?"ASSIGNED WORK":role()==="supervisor"?"SUPERVISOR OPERATIONS":"OPERATIONS MANAGEMENT"),el("h1","",mode==="history"?"Work History":isEmployee?"My Work":role()==="supervisor"?"Command deck":"Operations Management"),el("p","ct-op-muted",isEmployee?"Review assigned work, follow instructions, and submit completion for verification.":role()==="supervisor"?"Coordinate your team’s operations, distribute work, monitor execution, manage schedules and review submitted evidence within your authorized scope.":"Manage real operation records, assignments, deadlines and verification. Execution history is separate from the operation definition."));const actions=el("div","ct-op-header-actions");actions.appendChild(button("↻ Refresh","ct-op-button ct-op-button-secondary",async()=>{try{await loadData();renderStats(root);makeFilters(root);renderRows(root);renderSupervisorCommandDeck(root);}catch(e){actionNotice(e.message,true);}}));if(role()==="supervisor")actions.appendChild(button("Operation analytics","ct-op-button ct-op-button-secondary",()=>openStatsPanel(root)));if(["admin","supervisor"].includes(role()))actions.appendChild(button("+ Create operation","ct-op-button ct-op-button-primary",()=>showForm(root)));header.append(intro,actions);root.appendChild(header);const msg=el("p","ct-op-notice");msg.hidden=true;msg.dataset.opNotice="true";root.appendChild(msg);const stats=el("aside","ct-op-stats ct-op-status-sidebar");stats.dataset.opStats="true";if(role()==="supervisor"){stats.hidden=true;stats.dataset.analyticsPanel="true";}root.appendChild(stats);if(role()==="supervisor")buildSupervisorCommandDeck(root);const viewbar=el("div","ct-op-viewbar");viewbar.append(button(role()==="supervisor"?"All operations":"Operations directory","ct-op-button ct-op-button-secondary",()=>{filter={q:"",status:"",category:"",location:"",zone:"",team:"",supervisor:"",priority:"",from:"",to:""};supervisorQueue="all";activeView="directory";setView(root,"directory");root.querySelectorAll("[data-queue]").forEach(x=>{const active=x.dataset.queue==="all";x.classList.toggle("is-active",active);x.setAttribute("aria-pressed",active?"true":"false");});makeFilters(root);renderRows(root);notice(root.querySelector("[data-op-notice]"),"All operations · "+(root.querySelector("[data-op-count]")?.textContent||"0 operations"),false);}),button("Maintenance & repairs","ct-op-button ct-op-button-secondary",()=>openMaintenancePanel(root)),);Array.from(viewbar.children).forEach((x,i)=>{x.dataset.opView=i===0?"directory":i===1?"directory":"calendar";if(i===1)x.dataset.opCalendarTrigger="true";});if(role()==="supervisor"){const blockersButton=button("Blockers & escalations","ct-op-button ct-op-button-secondary",()=>setView(root,"blockers"));blockersButton.dataset.opView="blockers";viewbar.appendChild(blockersButton);}const queryContext=new URLSearchParams(window.location.search);if(queryContext.has("supervisor_id")||queryContext.has("location_id")||queryContext.has("zone_id")||queryContext.has("location")||queryContext.has("zone")){viewbar.appendChild(button("Clear QR / supervisor view","ct-op-button ct-op-button-secondary",()=>{["supervisor_id","location_id","zone_id","location","zone"].forEach(k=>queryContext.delete(k));const q=queryContext.toString();history.replaceState(null,"",window.location.pathname+(q?"?"+q:"")+window.location.hash);filter={q:"",status:"",category:"",location:"",zone:"",team:"",supervisor:"",priority:"",from:"",to:""};activeView="directory";render(host,mode);}));}if(role()!=="supervisor")root.appendChild(viewbar);const directory=el("div","ct-op-directory");directory.dataset.opDirectory="true";const filtersCard=card("Operations directory","Search and narrow real operations by status, type, assignment and due date."),filters=el("div","ct-op-filters");filters.dataset.opFilters="true";filtersCard.appendChild(filters);const listCard=card("Work queue","Open an operation for its assignment details, checklist and full history."),toolbar=el("div","ct-op-list-toolbar"),count=el("p","ct-op-muted","");count.dataset.opCount="true";toolbar.appendChild(count);listCard.append(toolbar);const tableHead=el("div","ct-op-table-head");["Operation","Site / team","Assigned to","Due date","Status / priority",""].forEach(label=>tableHead.appendChild(el("span","",label)));listCard.appendChild(tableHead);const rowsBox=el("div","ct-op-rows");rowsBox.dataset.opRows="true";listCard.appendChild(rowsBox);directory.append(filtersCard,listCard);root.appendChild(directory);if(role()==="supervisor")directory.hidden=true;const blockersPanel=el("section","ct-op-blockers-view");blockersPanel.dataset.opBlockers="true";blockersPanel.hidden=true;root.appendChild(blockersPanel);const formPanel=el("section","ct-op-card ct-op-form-panel");formPanel.dataset.opFormPanel="true";formPanel.hidden=true;root.appendChild(formPanel);root._opFormPanel=formPanel;const backdrop=el("button","ct-op-detail-backdrop");backdrop.type="button";backdrop.dataset.opDetailBackdrop="true";backdrop.setAttribute("aria-label","Close operation details");backdrop.hidden=true;backdrop.addEventListener("click",()=>closeDetail(root));root.appendChild(backdrop);const detail=el("section","ct-op-detail ct-op-detail-panel");detail.dataset.opDetail="true";detail.hidden=true;root.appendChild(detail);if(["admin","supervisor"].includes(role())){const formModal=el("div","ct-op-form-modal");formModal.dataset.opFormModal="true";formModal.setAttribute("role","dialog");formModal.setAttribute("aria-modal","true");formModal.setAttribute("aria-label","Create or edit operation");formModal.hidden=true;const formBackdrop=button("","ct-op-form-modal-backdrop",()=>closeForm(root));formBackdrop.setAttribute("aria-label","Close operation form");const formDialog=el("section","ct-op-form-modal-dialog");formDialog.appendChild(formPanel);formModal.append(formBackdrop,formDialog);document.documentElement.appendChild(formModal);root._opFormModal=formModal;formModal.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();closeForm(root);}});}container.appendChild(root);root._opDetailPanel=detail;root._opDetailBackdrop=backdrop;return root;}
function closeQueueModal(root){
 if(!root)return;
 const modal=root._opQueueModal,directory=root.querySelector("[data-op-directory]");
 const listCard=modal?._listCard;
 if(!modal)return;
 if(listCard&&directory&&listCard.parentNode===modal._body)directory.appendChild(listCard);
 if(directory)directory.hidden=true;
 modal.hidden=true;
 restoreOperationsView(root,"queue");
}
function openQueueModal(root){
 const directory=root?.querySelector("[data-op-directory]");
 const listCard=directory?.querySelector('[data-op-rows]')?.closest(".ct-op-card");
 if(!directory||!listCard)return;
 rememberOperationsView(root,"queue");
 let modal=root._opQueueModal;
 if(!modal){
  modal=el("div","ct-op-queue-modal");modal.dataset.opQueueModal="true";
  modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");modal.setAttribute("aria-label","Team work queue");
  const backdrop=button("","ct-op-queue-modal-backdrop",()=>closeQueueModal(root));backdrop.setAttribute("aria-label","Close work queue");
  const panel=el("section","ct-op-queue-modal-panel"),head=el("header","ct-op-queue-modal-head"),heading=el("div","");
  heading.append(el("span","ct-op-queue-modal-eyebrow","SUPERVISOR OPERATIONS"),el("h2","","Work queue"));
  const close=button("×","ct-op-queue-modal-close",()=>closeQueueModal(root));close.setAttribute("aria-label","Close work queue");
  const body=el("div","ct-op-queue-modal-body");head.append(heading,close);panel.append(head,body);modal.append(backdrop,panel);
  modal._body=body;modal._listCard=listCard;modal._closeButton=close;document.documentElement.appendChild(modal);root._opQueueModal=modal;
  modal.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();closeQueueModal(root);}});
 }
 modal._listCard=listCard;modal._body.appendChild(listCard);if(modal.parentNode!==document.documentElement)document.documentElement.appendChild(modal);directory.hidden=true;modal.hidden=false;
 renderRows(root);modal._closeButton?.focus();
}
async function render(container,mode="operations"){host=container;const root=shell(container,mode);if(role()==="supervisor")startSupervisorAutoRefresh(root);else stopSupervisorAutoRefresh();if(!API||!AUTH?.getCurrentUser?.()){root.replaceChildren(el("p","ct-op-error","Sign in to view operations."));return;}if(mode==="operations"&&!["admin","supervisor"].includes(role())){root.replaceChildren(el("p","ct-op-error","Operations management is available to Admins and Supervisors. Open My Work to execute assigned operations."));return;}buildForm(root);
try{await loadData();
const params=new URLSearchParams(window.location.search);
const locationId=params.get("location_id")||params.get("location")||"";
const zoneId=params.get("zone_id")||params.get("zone")||"";
const supervisorId=role()==="admin"?(params.get("supervisor_id")||""):"";
if(supervisorId)filter.supervisor=supervisorId;
if(locationId||zoneId){filter.location=locationId;filter.zone=zoneId;}
makeFilters(root);renderStats(root);renderRows(root);renderSupervisorCommandDeck(root);
const context=root.querySelector("[data-op-notice]");
if(dataLoadWarning)notice(context,dataLoadWarning,true);
if(locationId||zoneId){
const loc=opts.locations.find(x=>String(x.id)===String(locationId));
const zone=opts.zones.find(x=>String(x.id)===String(zoneId));
const parts=[];
if(locationId)parts.push(loc?("location "+loc.name):"a location outside your available scope");
if(zoneId)parts.push(zone?("zone "+zone.name):"a zone outside your available scope");
notice(context,"You are at "+parts.join(" / ")+". Work shown below is limited to operations your role is allowed to access.",false);
}
if(supervisorId){
const sup=opts.members.find(x=>String(x.id)===String(supervisorId));
notice(context,"Supervisor schedule"+(sup?": "+sup.name:"")+" — showing operations assigned to this supervisor and their associated teams/sites.",false);
setView(root,"calendar");
}
if(window.location.hash.startsWith("#operation-"))await openDetail(window.location.hash.slice("#operation-".length));}catch(err){root.querySelector("[data-op-rows]")?.replaceChildren(el("p","ct-op-error",err.message||"Could not load operation assignment options."));actionNotice("Operation assignment options could not be loaded: "+(err.message||"request failed")+". The create form remains available; assignment lists may be unavailable until the connection is restored.",true);}}
async function refresh(){if(!host)return;await loadData();const root=host.querySelector(".ct-operations-page");if(root){renderStats(root);makeFilters(root);renderRows(root);renderSupervisorCommandDeck(root);if(!root.querySelector("[data-op-blockers]")?.hidden)loadBlockers(root);}}
function stopSupervisorAutoRefresh(){if(supervisorRefreshTimer){window.clearInterval(supervisorRefreshTimer);supervisorRefreshTimer=null;}supervisorRefreshHost=null;}
function startSupervisorAutoRefresh(root){
 stopSupervisorAutoRefresh();
 if(role()!=="supervisor")return;
 supervisorRefreshHost=root;
 supervisorRefreshTimer=window.setInterval(async()=>{
  if(role()!=="supervisor"||!supervisorRefreshHost||!supervisorRefreshHost.isConnected){stopSupervisorAutoRefresh();return;}
  if(document.visibilityState!=="visible"||supervisorRefreshBusy||busy)return;
  supervisorRefreshBusy=true;
  try{
   await loadData();
   if(!supervisorRefreshHost||!supervisorRefreshHost.isConnected)return;
   const page=supervisorRefreshHost.querySelector(".ct-operations-page");
   if(page){renderStats(page);makeFilters(page);renderRows(page);renderSupervisorCommandDeck(page);if(!page.querySelector("[data-op-blockers]")?.hidden)loadBlockers(page);}
  }catch(error){
   const page=supervisorRefreshHost?.querySelector(".ct-operations-page");
   if(page)actionNotice("Automatic refresh paused after a connection error. Use Refresh to retry.",true);
  }finally{supervisorRefreshBusy=false;}
 },30000);
}
document.addEventListener("visibilitychange",()=>{
 if(document.visibilityState==="visible"&&role()==="supervisor"&&supervisorRefreshHost?.isConnected&&!supervisorRefreshBusy){
  refresh().catch(()=>{});
 }
});
window.addEventListener("focus",()=>{
 if(role()==="supervisor"&&supervisorRefreshHost?.isConnected&&!supervisorRefreshBusy)refresh().catch(()=>{});
});
window.CleanTrackOperations=Object.freeze({render,refresh});
})();