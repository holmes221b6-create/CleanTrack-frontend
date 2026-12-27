(function(){
"use strict";
const API=window.CleanTrackApi;
const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pct=v=>v==null?"—":Number(v).toFixed(1)+"%";
const num=v=>Number(v||0).toLocaleString();
const metric=(label,value,sub="")=>'<div class="pa-metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(sub)+'</small></div>';
const table=(headers,rows)=>'<div class="pa-analysis-table-wrap"><table class="pa-analysis-table"><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x??"—")+'</td>').join("")+'</tr>').join(""):'<tr><td colspan="'+headers.length+'" class="pa-empty">No recorded data for this period.</td></tr>')+'</tbody></table></div>';
function csvDownload(data){
 const sections=[["Team rankings",["Rank","Team","Supervisor","Operations","Completed","Completion %","On time %","Approval %","Overdue %","Score"],data.teams.map(x=>[x.rank,x.team_name,x.supervisor,x.total_operations,x.completed,x.completion_rate,x.on_time_rate,x.approval_rate,x.overdue_rate,x.score])],["Individual rankings",["Rank","Staff","Operations","Completed","Completion %","On time %","Approval %","Overdue %","Score"],data.individuals.map(x=>[x.rank,x.name,x.total_operations,x.completed,x.completion_rate,x.on_time_rate,x.approval_rate,x.overdue_rate,x.score])],["Location rankings",["Rank","Location","Operations","Completed","Completion %","On time %","Score"],data.locations.map(x=>[x.rank,x.location_name,x.total_operations,x.completed,x.completion_rate,x.on_time_rate,x.score])],["Operation type rankings",["Rank","Operation type","Operations","Completed","Completion %","On time %","Score"],data.operation_types.map(x=>[x.rank,x.operation_type,x.total_operations,x.completed,x.completion_rate,x.on_time_rate,x.score])],["Role rankings",["Rank","Role","Operations","Completed","Completion %","On time %","Score"],(data.roles||[]).map(x=>[x.rank,x.role,x.total_operations,x.completed,x.completion_rate,x.on_time_rate,x.score])],["Performance history",["Period","Operations","Completed","Completion %","On time %","Approval %","Overdue %","Score"],data.history.map(x=>[x.period,x.total_operations,x.completed,x.completion_rate,x.on_time_rate,x.approval_rate,x.overdue_rate,x.score])]];
 const csv=sections.map(s=>s[0]+"\n"+s[1].join(",")+"\n"+s[2].map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n")).join("\n\n");
 const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="MECHNAR-performance-analysis.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function reportSections(data){
 const rows=(arr,fields)=>(arr||[]).map(x=>fields.map(k=>x[k]??""));
 return [
  {title:"Team rankings",headers:["Rank","Team","Supervisor","Operations","Completed","Completion %","On time %","Approval %","Overdue %","Score"],rows:rows(data.teams,["rank","team_name","supervisor","total_operations","completed","completion_rate","on_time_rate","approval_rate","overdue_rate","score"])},
  {title:"Individual rankings",headers:["Rank","Staff","Operations","Completed","Completion %","On time %","Approval %","Overdue %","Score"],rows:rows(data.individuals,["rank","name","total_operations","completed","completion_rate","on_time_rate","approval_rate","overdue_rate","score"])},
  {title:"Location rankings",headers:["Rank","Location","Operations","Completed","Completion %","On time %","Score"],rows:rows(data.locations,["rank","location_name","total_operations","completed","completion_rate","on_time_rate","score"])},
  {title:"Operation type rankings",headers:["Rank","Operation type","Operations","Completed","Completion %","On time %","Score"],rows:rows(data.operation_types,["rank","operation_type","total_operations","completed","completion_rate","on_time_rate","score"])},
  {title:"Role rankings",headers:["Rank","Role","Operations","Completed","Completion %","On time %","Score"],rows:rows(data.roles,["rank","role","total_operations","completed","completion_rate","on_time_rate","score"])},
  {title:"Performance history",headers:["Period","Operations","Completed","Completion %","On time %","Approval %","Overdue %","Score"],rows:rows(data.history,["period","total_operations","completed","completion_rate","on_time_rate","approval_rate","overdue_rate","score"])}
 ];
}
function buildReportCanvas(data){
 const o=data.overview||{},sections=reportSections(data);
 const overview=[["Total operations",o.total_operations??0],["Completed",o.completed??0],["Pending",o.pending??0],["Overdue",o.overdue??0],["Completion rate",pct(o.completion_rate)],["On-time rate",pct(o.on_time_rate)],["Approval rate",pct(o.approval_rate)],["Overdue rate",pct(o.overdue_rate)],["Average completion",o.average_completion_hours==null?"—":o.average_completion_hours+" hrs"],["Weighted workload",o.weighted_workload??0]];
 const improvements=data.automated_improvements||[],notices=data.admin_improvements||[];
 const count=sections.reduce((n,x)=>n+Math.max(1,x.rows.length)+2,0);
 const c=document.createElement("canvas");c.width=1600;c.height=Math.max(1100,760+overview.length*48+count*43+(improvements.length+notices.length)*90);
 const ctx=c.getContext("2d");ctx.fillStyle="#10111a";ctx.fillRect(0,0,c.width,c.height);
 let y=92;
 const text=(v,x,yy,size=23,color="#e9e5f2",weight="400")=>{ctx.fillStyle=color;ctx.font=weight+" "+size+"px Arial";ctx.fillText(String(v??"—"),x,yy);};
 const line=yy=>{ctx.strokeStyle="#494157";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(72,yy);ctx.lineTo(1528,yy);ctx.stroke();};
 text("MECHNAR",72,y,22,"#b7a2e4","bold");y+=58;text("Performance Analysis",72,y,42,"#ffffff","bold");y+=40;
 text("Reporting period: "+(data.period?.start_date||"—")+" to "+(data.period?.end_date||"—"),72,y,20,"#bcb5ca");y+=45;line(y);y+=42;
 text("PERFORMANCE OVERVIEW",72,y,21,"#b7a2e4","bold");y+=38;
 overview.forEach((v,i)=>{const col=i%2,row=Math.floor(i/2);text(v[0],72+col*740,y+row*47,18,"#bcb5ca");text(v[1],410+col*740,y+row*47,21,"#ffffff","bold");});
 y+=Math.ceil(overview.length/2)*54+26;line(y);y+=40;
 for(const sec of sections){
  text(sec.title.toUpperCase(),72,y,21,"#b7a2e4","bold");y+=36;
  if(!sec.rows.length){text("No recorded data for this period.",82,y,17,"#bcb5ca");y+=38;continue;}
  const colW=1456/sec.headers.length;
  sec.headers.forEach((h,i)=>text(h,72+i*colW,y,14,"#c8b8e8","bold"));y+=29;
  sec.rows.forEach(row=>{row.forEach((v,i)=>text(String(v??"—").slice(0,26),72+i*colW,y,14,"#e9e5f2"));y+=31;});
  y+=20;line(y);y+=36;
 }
 if(notices.length||improvements.length){
  text("AREAS FOR IMPROVEMENT",72,y,21,"#b7a2e4","bold");y+=38;
  [...notices.map(x=>({title:x.title,body:x.message,tag:"ADMIN GUIDANCE"})),...improvements.map(x=>({title:x.title,body:x.evidence+" — "+x.action,tag:x.priority||"RECOMMENDATION"}))].forEach(x=>{
   text(x.tag+" · "+x.title,82,y,17,"#ffffff","bold");y+=26;
   const words=String(x.body||"").split(/\s+/);let lineText="";
   for(const w of words){const next=lineText?lineText+" "+w:w;if(ctx.measureText(next).width>1390){text(lineText,95,y,15,"#c9c3d4");y+=24;lineText=w;}else lineText=next;}
   if(lineText){text(lineText,95,y,15,"#c9c3d4");y+=24;}y+=14;
  });
 }
 return c;
}
function downloadBlob(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function imageDownload(data){
 const canvas=buildReportCanvas(data);
 canvas.toBlob(blob=>{if(blob)downloadBlob(blob,"MECHNAR-performance-analysis.png");else alert("The image export could not be generated in this browser.");},"image/png");
}
async function pdfDownload(data){
 const source=buildReportCanvas(data),pageW=842,pageH=595,sliceH=Math.floor(source.width*pageH/pageW),pages=[];
 for(let top=0;top<source.height;top+=sliceH){
  const h=Math.min(sliceH,source.height-top),part=document.createElement("canvas");part.width=source.width;part.height=h;
  part.getContext("2d").drawImage(source,0,top,source.width,h,0,0,source.width,h);
  const blob=await new Promise(resolve=>part.toBlob(resolve,"image/jpeg",.92));
  if(!blob)throw new Error("PDF page image could not be generated.");
  pages.push({bytes:new Uint8Array(await blob.arrayBuffer()),height:h});
 }
 const enc=new TextEncoder(),chunks=[],offsets=[];let length=0;
 const add=b=>{chunks.push(b);length+=b.length;};
 const str=t=>enc.encode(t);
 const pageIds=pages.map((_,i)=>3+i*3),objects=[];
 objects.push([1,str("<< /Type /Catalog /Pages 2 0 R >>")]);
 objects.push([2,str("<< /Type /Pages /Kids ["+pageIds.map(id=>id+" 0 R").join(" ")+"] /Count "+pages.length+" >>")]);
 pages.forEach((page,i)=>{
  const p=pageIds[i],im=p+1,co=p+2;
  objects.push([p,str("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+pageW+" "+pageH+"] /Resources << /XObject << /Im0 "+im+" 0 R >> >> /Contents "+co+" 0 R >>")]);
  objects.push([im,{dict:str("<< /Type /XObject /Subtype /Image /Width "+source.width+" /Height "+page.height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+page.bytes.length+" >>"),stream:page.bytes}]);
  const cmd=str("q "+pageW+" 0 0 "+pageH+" 0 0 cm /Im0 Do Q");
  objects.push([co,{dict:str("<< /Length "+cmd.length+" >>"),stream:cmd}]);
 });
 add(str("%PDF-1.4\n%MECHNAR\n"));
 for(const [id,obj] of objects){
  offsets[id]=length;add(str(id+" 0 obj\n"));
  if(obj instanceof Uint8Array){add(obj);add(str("\nendobj\n"));}
  else{add(obj.dict);add(str("\nstream\n"));add(obj.stream);add(str("\nendstream\nendobj\n"));}
 }
 const xref=length,size=objects.length+1;add(str("xref\n0 "+size+"\n0000000000 65535 f \n"));
 for(let id=1;id<size;id++)add(str(String(offsets[id]).padStart(10,"0")+" 00000 n \n"));
 add(str("trailer\n<< /Size "+size+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF"));
 downloadBlob(new Blob(chunks,{type:"application/pdf"}),"MECHNAR-performance-analysis.pdf");
}
async function render(root){
 let currentData=null;
 root.innerHTML='<main class="pa-analysis"><header class="paa-heading"><div class="paa-title"><p>PERFORMANCE INTELLIGENCE</p><h2>Performance Analysis</h2></div><div class="paa-header-actions"><button class="paa-refresh" type="button" id="paa-refresh">↻ Refresh</button><button class="paa-export-top" type="button" data-export="csv">CSV</button><button class="paa-export-top" type="button" data-export="pdf">PDF</button><button class="paa-export-top" type="button" data-export="png">PNG</button></div></header><section class="paa-controlbar"><div class="paa-period-controls"><span class="paa-control-label">PERIOD</span><button type="button" class="paa-period-chip" data-days="7">7D</button><button type="button" class="paa-period-chip" data-days="30" aria-pressed="true">30D</button><button type="button" class="paa-period-chip" data-days="90">90D</button><button type="button" class="paa-period-chip" id="paa-custom-toggle">Custom</button><div class="paa-custom-range" hidden><label>From<input type="date" id="paa-start"></label><label>To<input type="date" id="paa-end"></label><button type="button" id="paa-custom-apply">Apply</button></div></div><div class="paa-team-controls" id="paa-team-controls"><span class="paa-control-label">TEAM</span><div class="paa-team-pills" id="paa-team-pills"></div></div></section><div class="paa-status" role="status">Loading performance…</div><div id="paa-body" hidden></div></main>';
 const start=root.querySelector("#paa-start"),end=root.querySelector("#paa-end"),team=document.createElement("input"),status=root.querySelector(".paa-status"),body=root.querySelector("#paa-body");
 team.type="hidden";team.id="paa-team-value";root.querySelector(".paa-controlbar").appendChild(team);
 const today=new Date(),prior=new Date(today);prior.setDate(today.getDate()-29);const iso=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);start.value=iso(prior);end.value=iso(today);
 const runExport=async(format,button)=>{if(!currentData){status.textContent="Load performance data before exporting.";return;}button.disabled=true;const old=button.textContent;button.textContent="…";try{if(format==="csv")csvDownload(currentData);else if(format==="pdf")await pdfDownload(currentData);else imageDownload(currentData);}catch(error){console.error("Performance export failed:",error);status.textContent="Export failed. Please try again.";status.hidden=false;}finally{button.disabled=false;button.textContent=old;}};
 root.querySelectorAll("[data-export]").forEach(button=>button.addEventListener("click",()=>runExport(button.dataset.export,button)));
 const setPeriod=days=>{const t=new Date(),p=new Date(t);p.setDate(t.getDate()-(days-1));start.value=iso(p);end.value=iso(t);root.querySelectorAll(".paa-period-chip[data-days]").forEach(x=>x.setAttribute("aria-pressed",String(Number(x.dataset.days)===days)));root.querySelector(".paa-custom-range").hidden=true;load();};
 root.querySelectorAll(".paa-period-chip[data-days]").forEach(button=>button.addEventListener("click",()=>setPeriod(Number(button.dataset.days))));
 root.querySelector("#paa-custom-toggle").onclick=()=>{const box=root.querySelector(".paa-custom-range");box.hidden=!box.hidden;};
 root.querySelector("#paa-custom-apply").onclick=()=>{if(!start.value||!end.value||start.value>end.value){status.textContent="Choose a valid date range.";status.hidden=false;return;}root.querySelectorAll(".paa-period-chip[data-days]").forEach(x=>x.setAttribute("aria-pressed","false"));root.querySelector(".paa-custom-range").hidden=true;load();};
 async function load(){
 status.textContent="Loading recorded performance…";status.hidden=false;body.hidden=true;
 try{
 const q=new URLSearchParams({start_date:start.value,end_date:end.value});if(team.value)q.set("team_id",team.value);
 const data=await API.get("analytics/performance-analysis?"+q.toString());
  currentData=data;
 if(!team.dataset.ready){const isSupervisor=String(window.CleanTrackAuth?.getCurrentUser()?.role||"").toLowerCase()==="supervisor";const pills=root.querySelector("#paa-team-pills");if(isSupervisor){root.querySelector("#paa-team-controls").hidden=true;}else{const all=document.createElement("button");all.type="button";all.className="paa-team-chip is-active";all.textContent="All teams";all.dataset.team="";pills.appendChild(all);(data.teams||[]).forEach(t=>{const x=document.createElement("button");x.type="button";x.className="paa-team-chip";x.textContent=t.team_name;x.dataset.team=t.team_id;pills.appendChild(x);});pills.addEventListener("click",e=>{const x=e.target.closest("[data-team]");if(!x)return;team.value=x.dataset.team;pills.querySelectorAll(".paa-team-chip").forEach(y=>y.classList.toggle("is-active",y===x));load();});}team.dataset.ready="1";}
 const o=data.overview||{},own=(data.teams||[]).find(t=>t.team_id===data.scope?.own_team_id)||null;
 const summary=String(window.CleanTrackAuth?.getCurrentUser()?.role||"").toLowerCase()==="supervisor"?o: o;
 const improvement=(data.automated_improvements||[]).map(x=>'<article class="paa-improvement"><span class="paa-priority">'+esc(x.priority)+'</span><h4>'+esc(x.title)+'</h4><p>'+esc(x.evidence)+'</p><small>'+esc(x.action)+'</small></article>').join("");
 const notices=(data.admin_improvements||[]).map(x=>'<article class="paa-notice"><b>'+esc(x.title)+'</b><p>'+esc(x.message)+'</p><small>'+esc(x.severity)+' · Admin guidance</small></article>').join("");
 const histRows=(data.history||[]).map(x=>[x.period,x.total_operations,x.completed,pct(x.completion_rate),pct(x.on_time_rate),pct(x.approval_rate),pct(x.overdue_rate),x.score??"Insufficient data"]);
 const rankingCategories=[
  {key:"teams",title:"Team leaderboard",eyebrow:"SQUAD RANKINGS",subtitle:"Compare team performance",rows:data.teams||[],name:x=>x.team_name,detail:x=>"Supervisor · "+(x.supervisor||"Not recorded"),fields:[["Operations","total_operations"],["Completed","completed"],["Completion","completion_rate","percent"],["On time","on_time_rate","percent"],["Approval","approval_rate","percent"],["Overdue","overdue_rate","percent"]]},
  {key:"individuals",title:"Staff leaderboard",eyebrow:"PLAYER RANKINGS",subtitle:"Individual staff performance",rows:data.individuals||[],name:x=>x.name,detail:x=>"Staff member",fields:[["Operations","total_operations"],["Completed","completed"],["Completion","completion_rate","percent"],["On time","on_time_rate","percent"],["Approval","approval_rate","percent"],["Overdue","overdue_rate","percent"]]},
  {key:"locations",title:"Location leaderboard",eyebrow:"SITE RANKINGS",subtitle:"Compare recorded location results",rows:data.locations||[],name:x=>x.location_name,detail:x=>"Location performance",fields:[["Operations","total_operations"],["Completed","completed"],["Completion","completion_rate","percent"],["On time","on_time_rate","percent"]]},
  {key:"operation_types",title:"Operation-type leaderboard",eyebrow:"WORK TYPE RANKINGS",subtitle:"Compare performance by operation type",rows:data.operation_types||[],name:x=>x.operation_type,detail:x=>"Operation category",fields:[["Operations","total_operations"],["Completed","completed"],["Completion","completion_rate","percent"],["On time","on_time_rate","percent"]]},
  {key:"roles",title:"Role leaderboard",eyebrow:"ROLE RANKINGS",subtitle:"Compare role-level results where records exist",rows:data.roles||[],name:x=>x.role,detail:x=>"Organisation role",fields:[["Operations","total_operations"],["Completed","completed"],["Completion","completion_rate","percent"],["On time","on_time_rate","percent"]]}
 ];
 const rankingCards=rankingCategories.map((cat,i)=>'<button type="button" class="paa-rank-category" data-rank-category="'+cat.key+'"><span class="paa-rank-category-index">'+String(i+1).padStart(2,"0")+'</span><span class="paa-rank-category-copy"><b>'+esc(cat.title)+'</b><small>'+esc(cat.subtitle)+'</small></span><span class="paa-rank-category-count">'+num(cat.rows.length)+'</span><span class="paa-rank-category-arrow">↗</span></button>').join("");
 const rankingPanel='<section class="paa-section paa-rank-hub"><div class="paa-rank-intro"><div><p>PERFORMANCE LEAGUES</p><h3>Leaderboards</h3><span>Choose a leaderboard to open its detailed performance report.</span></div><div class="paa-rank-period">'+esc(data.period.start_date)+' — '+esc(data.period.end_date)+'</div></div><div class="paa-rank-category-grid">'+rankingCards+'</div><p class="paa-note">Ranks and scores are shown only when the source data provides a valid ranking. Missing or insufficient records remain unranked; no score is estimated.</p><p class="paa-note">Attendance rankings: '+esc(data.attendance?.message||"Attendance data is not connected.")+'</p></section>';
 const goals=[];
 if(o.completion_rate!=null&&o.completion_rate<90)goals.push(["Completion","Reach 90% completion",pct(o.completion_rate),"Review the open-operation queue each shift; redistribute aged work."]);
 if(o.on_time_rate!=null&&o.on_time_rate<90)goals.push(["Punctuality","Reach 90% on-time completion",pct(o.on_time_rate),"Review due dates and rebalance high-effort assignments before shift start."]);
 if(o.approval_rate!=null&&o.approval_rate<95)goals.push(["Approval quality","Reach 95% approval",pct(o.approval_rate),"Review rejection feedback and verify completion criteria before submission."]);
 if(o.overdue_rate!=null&&o.overdue_rate>5)goals.push(["Overdue control","Bring overdue rate below 5%",pct(o.overdue_rate),"Create a daily overdue review and escalate blocked operations."]);
 if(!goals.length)goals.push(["Maintain","Maintain current performance","No threshold breach detected","Keep weekly reviews and compare the next period against this baseline."]);
 body.innerHTML=
 '<section class="paa-arena" aria-label="Performance arena">'+
 '<div class="paa-arena-top"><div class="paa-arena-brand"><p>PERFORMANCE INTELLIGENCE</p><h3>'+(data.scope?.role==="Supervisor"?(own?.team_name||"Your team"):(own?.team_name||"Team performance"))+'</h3><span>'+esc(data.period.start_date)+' — '+esc(data.period.end_date)+'</span></div>'+
 '<div class="paa-arena-actions"><span class="paa-arena-period">'+esc(data.period.start_date)+' — '+esc(data.period.end_date)+'</span><button type="button" id="paa-arena-refresh">↻ Refresh</button><button type="button" data-export="csv">CSV</button><button type="button" data-export="pdf">PDF</button><button type="button" data-export="png">PNG</button></div></div>'+
 '<div class="paa-arena-battle">'+
 '<div class="paa-arena-player"><div class="paa-completion-ring" style="--paa-progress:'+Math.max(0,Math.min(100,Number(o.completion_rate)||0))+'%"><div><strong>'+esc(pct(o.completion_rate))+'</strong><small>completion</small></div></div><h4>'+esc(own?.team_name||(data.scope?.role==="Supervisor"?"Your team":"Organisation"))+'</h4><p>Completed '+num(o.completed)+'</p><div class="paa-secondary-rings"><div><span>—</span><small>On-time</small></div><div><span>—</span><small>Approval</small></div></div></div>'+
 '<div class="paa-arena-combat"><div class="paa-shotline"><span></span><b>'+num(o.completed)+' hits landed</b></div><p class="paa-boss-caption">THE BACKLOG · '+num(o.pending)+' PENDING</p><div class="paa-healthbar" role="img" aria-label="'+num(o.overdue)+' overdue operations and '+num(Math.max(0,Number(o.pending||0)-Number(o.overdue||0)))+' pending operations not yet overdue">'+Array.from({length:Math.min(60,Math.max(0,Number(o.total_operations)||0))},(_,i)=>'<i class="'+(i<Math.min(Number(o.overdue)||0,60)?'is-overdue':i<Math.min((Number(o.overdue)||0)+(Number(o.pending)||0),60)?'is-pending':'is-complete')+'"></i>').join("")+'</div><div class="paa-health-legend"><span><i class="is-overdue"></i>Overdue '+num(o.overdue)+'</span><span><i class="is-pending"></i>Pending, not yet overdue '+num(Math.max(0,Number(o.pending||0)-Number(o.overdue||0)))+'</span></div></div>'+
 '<div class="paa-arena-boss"><div class="paa-boss-shield"><span>'+num(o.total_operations)+'</span></div><h4>The Backlog</h4><p>'+num(o.total_operations)+' operations, '+num(o.pending)+' pending</p><b>'+num(o.overdue)+' overdue'+(o.overdue_rate==null?'':', '+pct(o.overdue_rate))+'</b></div></div>'+
 '<section class="paa-main-quest"><p>MAIN QUEST · PRIORITY INSIGHT</p><h3>'+esc((data.automated_improvements||[])[0]?.title||(data.admin_improvements||[])[0]?.title||"Raise operation completion")+'</h3><span>'+esc((data.automated_improvements||[])[0]?.evidence||(data.admin_improvements||[])[0]?.message||("Current completion rate is "+pct(o.completion_rate)+"."))+'</span></section>'+
 '<div class="paa-level-heading">CHOOSE A LEVEL</div><nav class="paa-level-trail" aria-label="Performance levels"><svg class="paa-trail-path" viewBox="0 0 1000 170" preserveAspectRatio="none" aria-hidden="true"><path d="M105 95 C205 95 235 42 350 42 S485 95 600 95 S765 42 895 42"/></svg>'+
 '<button type="button" class="paa-level-node level-01" id="paa-open-rankings"><span class="paa-level-number">01</span><b>Rankings</b><small>Teams · Staff · Locations ↗</small></button>'+
 '<button type="button" class="paa-level-node level-02 is-highlighted" id="paa-open-improvements"><span class="paa-level-number">02</span><b>Improvements</b><small>Performance insights ↗</small></button>'+
 '<button type="button" class="paa-level-node level-03" id="paa-open-history"><span class="paa-level-number">03</span><b>History</b><small>Progress over time ↗</small></button>'+
 '<button type="button" class="paa-level-node level-04" id="paa-open-goals"><span class="paa-level-number">04</span><b>Targets</b><small>Recommended next steps ↗</small></button></nav></section>';
 root.querySelectorAll("[data-export]").forEach(button=>button.addEventListener("click",()=>runExport(button.dataset.export,button)));
 const setPeriod=days=>{const t=new Date(),p=new Date(t);p.setDate(t.getDate()-(days-1));start.value=iso(p);end.value=iso(t);root.querySelectorAll(".paa-period-chip[data-days]").forEach(x=>x.setAttribute("aria-pressed",String(Number(x.dataset.days)===days)));root.querySelector(".paa-custom-range").hidden=true;load();};
 root.querySelectorAll(".paa-period-chip[data-days]").forEach(button=>button.addEventListener("click",()=>setPeriod(Number(button.dataset.days))));
 root.querySelector("#paa-custom-toggle").onclick=()=>{const box=root.querySelector(".paa-custom-range");box.hidden=!box.hidden;};
 root.querySelector("#paa-custom-apply").onclick=()=>{if(!start.value||!end.value||start.value>end.value){status.textContent="Choose a valid date range.";status.hidden=false;return;}root.querySelectorAll(".paa-period-chip[data-days]").forEach(x=>x.setAttribute("aria-pressed","false"));root.querySelector(".paa-custom-range").hidden=true;load();};
 document.querySelectorAll(".paa-ranking-overlay").forEach(node=>node.remove());
 const rankingOverlay=document.createElement("div");
 rankingOverlay.className="paa-ranking-overlay";
 rankingOverlay.hidden=true;
 rankingOverlay.innerHTML='<section class="paa-ranking-dialog" role="dialog" aria-modal="true" aria-labelledby="paa-ranking-title"><header><div><p>PERFORMANCE RANKINGS</p><h2 id="paa-ranking-title">Leaderboards</h2></div><button type="button" class="paa-ranking-close" aria-label="Close leaderboards">×</button></header><div class="paa-ranking-content"></div></section>';
 const rankingContent=rankingOverlay.querySelector(".paa-ranking-content");
 rankingContent.innerHTML=rankingPanel;
 const bindRankingCards=()=>rankingContent.querySelectorAll("[data-rank-category]").forEach(btn=>btn.addEventListener("click",()=>{const cat=rankingCategories.find(x=>x.key===btn.dataset.rankCategory);if(cat)showRankingDetail(cat);}));
 const showRankingDetail=cat=>{
  const rows=[...cat.rows].sort((a,b)=>{const ar=Number(a.rank),br=Number(b.rank);if(Number.isFinite(ar)&&Number.isFinite(br))return ar-br;if(Number.isFinite(ar))return -1;if(Number.isFinite(br))return 1;return 0;});
  const ranked=rows.filter(x=>x.rank!==null&&x.rank!==undefined&&x.rank!==""&&Number.isFinite(Number(x.rank)));
  const podium=ranked.filter(x=>Number(x.rank)<=3).sort((a,b)=>Number(a.rank)-Number(b.rank));
  const podiumHtml=podium.length?'<div class="paa-podium">'+podium.map(x=>'<article class="paa-podium-card rank-'+Number(x.rank)+'"><span class="paa-podium-medal">'+({1:"♛",2:"Ⅱ",3:"Ⅲ"}[Number(x.rank)]||"★")+'</span><small>RANK #'+esc(x.rank)+'</small><b>'+esc(cat.name(x))+'</b><strong>'+esc(x.score??"Score unavailable")+'</strong><span>'+num(x.completed)+' / '+num(x.total_operations)+' completed</span></article>').join("")+'</div>':'<div class="paa-unranked-banner"><b>No ranked podium for this period</b><span>Ranking requires sufficient, valid source records. The report below still shows available operational data.</span></div>';
  const rowHtml=rows.map(x=>{
   const rank=x.rank!==null&&x.rank!==undefined&&x.rank!==""&&Number.isFinite(Number(x.rank))?"#"+esc(x.rank):"—";
   const completion=x.completion_rate==null?null:Math.max(0,Math.min(100,Number(x.completion_rate)||0));
   const stats=cat.fields.map(([label,key,type])=>'<div class="paa-leader-stat"><small>'+esc(label)+'</small><b>'+esc(x[key]==null?"—":type==="percent"?pct(x[key]):num(x[key]))+'</b></div>').join("");
   return '<article class="paa-leader-row" data-leader-search="'+esc((cat.name(x)+" "+cat.detail(x)).toLowerCase())+'"><span class="paa-leader-rank">'+rank+'</span><span class="paa-leader-identity"><b>'+esc(cat.name(x))+'</b><small>'+esc(cat.detail(x))+'</small></span><span class="paa-leader-score">'+esc(x.score??"Insufficient data")+'</span><span class="paa-leader-progress"><i style="width:'+(completion==null?0:completion)+'%"></i></span><span class="paa-leader-progress-label">'+(completion==null?"Completion unavailable":pct(completion))+'</span><span class="paa-leader-stats">'+stats+'</span></article>';
  }).join("");
  rankingContent.innerHTML='<section class="paa-leaderboard-detail"><button type="button" class="paa-leader-back">← All leaderboards</button><div class="paa-leaderboard-heading"><div><p>'+esc(cat.eyebrow)+'</p><h3>'+esc(cat.title)+'</h3><span>'+esc(cat.subtitle)+' · '+esc(data.period.start_date)+' — '+esc(data.period.end_date)+'</span></div><div class="paa-leaderboard-total"><b>'+num(rows.length)+'</b><small>RECORDS</small></div></div>'+podiumHtml+'<div class="paa-leader-tools"><label>Find entry<input type="search" class="paa-leader-search" placeholder="Search names…"></label><span>Sorted by source ranking</span></div><div class="paa-leader-list">'+(rowHtml||'<div class="paa-unranked-banner"><b>No recorded data for this period</b><span>There are no source records to display in this leaderboard.</span></div>')+'</div><p class="paa-note">Only source-provided ranks and scores are displayed. Completion bars represent the recorded completion rate, not a separately calculated score.</p></section>';
  rankingContent.querySelector(".paa-leader-back").onclick=()=>{rankingContent.innerHTML=rankingPanel;bindRankingCards();};
  rankingContent.querySelector(".paa-leader-search")?.addEventListener("input",e=>{const q=e.target.value.trim().toLowerCase();rankingContent.querySelectorAll(".paa-leader-row").forEach(row=>row.hidden=!row.dataset.leaderSearch.includes(q));});
 };
 bindRankingCards();
 document.body.appendChild(rankingOverlay);
 const closeRankings=()=>{rankingOverlay.hidden=true;document.body.classList.remove("paa-ranking-open");document.removeEventListener("keydown",rankingEsc);};
 root.querySelector("#paa-open-rankings").onclick=()=>{rankingOverlay.hidden=false;document.body.classList.add("paa-ranking-open");rankingOverlay.querySelector(".paa-ranking-content").scrollTop=0;rankingOverlay.querySelector(".paa-ranking-close").focus();document.addEventListener("keydown",rankingEsc);};
 rankingOverlay.querySelector(".paa-ranking-close").onclick=closeRankings;
 rankingOverlay.addEventListener("click",e=>{if(e.target===rankingOverlay)closeRankings();});
 const rankingEsc=e=>{if(e.key==="Escape"&&!rankingOverlay.hidden)closeRankings();};
 const historyOverlay=document.createElement("div");
 historyOverlay.className="paa-history-overlay";
 historyOverlay.hidden=true;
 historyOverlay.innerHTML='<section class="paa-ranking-dialog paa-history-dialog" role="dialog" aria-modal="true" aria-labelledby="paa-history-title"><header><div><p>PERFORMANCE TRENDS</p><h2 id="paa-history-title">Performance History</h2></div><button type="button" class="paa-ranking-close paa-history-close" aria-label="Close performance history">×</button></header><div class="paa-history-content"></div></section>';
 historyOverlay.querySelector(".paa-history-content").innerHTML='<section class="paa-section"><div class="paa-section-head"><div><p>SELECTED REPORTING PERIOD</p><h3>Progress over time</h3><span class="paa-period">'+esc(data.period.start_date)+' — '+esc(data.period.end_date)+'</span></div></div>'+table(["Period","Operations","Completed","Completion","On time","Approval","Overdue","Score"],histRows)+'</section>';
 document.body.appendChild(historyOverlay);
 const closeHistory=()=>{historyOverlay.hidden=true;document.body.classList.remove("paa-history-open");document.removeEventListener("keydown",historyEsc);};
 root.querySelector("#paa-open-history").onclick=()=>{historyOverlay.hidden=false;document.body.classList.add("paa-history-open");historyOverlay.querySelector(".paa-history-content").scrollTop=0;historyOverlay.querySelector(".paa-history-close").focus();document.addEventListener("keydown",historyEsc);};
 historyOverlay.querySelector(".paa-history-close").onclick=closeHistory;
 historyOverlay.addEventListener("click",e=>{if(e.target===historyOverlay)closeHistory();});
 const historyEsc=e=>{if(e.key==="Escape"&&!historyOverlay.hidden)closeHistory();};

 const goalsOverlay=document.createElement("div");
 goalsOverlay.className="paa-goals-overlay";
 goalsOverlay.hidden=true;
 goalsOverlay.innerHTML='<section class="paa-ranking-dialog paa-goals-dialog" role="dialog" aria-modal="true" aria-labelledby="paa-goals-title"><header><div><p>PERFORMANCE DEVELOPMENT</p><h2 id="paa-goals-title">Measurable Next Steps</h2></div><button type="button" class="paa-ranking-close paa-goals-close" aria-label="Close measurable next steps">×</button></header><div class="paa-goals-content"></div></section>';
 goalsOverlay.querySelector(".paa-goals-content").innerHTML='<section class="paa-section"><div class="paa-section-head"><div><p>BASED ON SELECTED REPORTING PERIOD</p><h3>Recommended performance targets</h3><span class="paa-period">'+esc(data.period.start_date)+' — '+esc(data.period.end_date)+'</span></div></div><div class="paa-goals">'+goals.map(g=>'<article><span>GOAL</span><h4>'+esc(g[1])+'</h4><p>Current baseline: '+esc(g[2])+'</p><small>'+esc(g[3])+'</small></article>').join("")+'</div><p class="paa-note">These recommendations are generated from historical performance data. They are not persisted targets and do not represent tracked progress.</p></section>';
 document.body.appendChild(goalsOverlay);
 const closeGoals=()=>{goalsOverlay.hidden=true;document.body.classList.remove("paa-goals-open");document.removeEventListener("keydown",goalsEsc);};
 root.querySelector("#paa-open-goals").onclick=()=>{goalsOverlay.hidden=false;document.body.classList.add("paa-goals-open");goalsOverlay.querySelector(".paa-goals-content").scrollTop=0;goalsOverlay.querySelector(".paa-goals-close").focus();document.addEventListener("keydown",goalsEsc);};
 goalsOverlay.querySelector(".paa-goals-close").onclick=closeGoals;
 goalsOverlay.addEventListener("click",e=>{if(e.target===goalsOverlay)closeGoals();});
 const goalsEsc=e=>{if(e.key==="Escape"&&!goalsOverlay.hidden)closeGoals();};

 const improvementOverlay=document.createElement("div");
 improvementOverlay.className="paa-improvement-overlay";
 improvementOverlay.hidden=true;
 improvementOverlay.innerHTML='<section class="paa-ranking-dialog paa-improvement-dialog" role="dialog" aria-modal="true" aria-labelledby="paa-improvement-title"><header><div><p>TEAM DEVELOPMENT</p><h2 id="paa-improvement-title">Areas for Improvement</h2></div><button type="button" class="paa-ranking-close paa-improvement-close" aria-label="Close areas for improvement">×</button></header><div class="paa-improvement-content"></div></section>';
 improvementOverlay.querySelector(".paa-improvement-content").innerHTML='<section class="paa-section">'+(notices?'<h3>Published by Admin</h3><div class="paa-guidance">'+notices+'</div>':'<p class="paa-note">No published Admin improvement guidance is assigned to this team.</p>')+'<h3>Automated suggestions from recorded performance</h3><div class="paa-guidance">'+(improvement||'<p class="paa-note">Not enough recorded data to generate suggestions.</p>')+'</div></section>';
 document.body.appendChild(improvementOverlay);
 const closeImprovements=()=>{improvementOverlay.hidden=true;document.body.classList.remove("paa-improvement-open");document.removeEventListener("keydown",improvementEsc);};
 root.querySelector("#paa-open-improvements").onclick=()=>{improvementOverlay.hidden=false;document.body.classList.add("paa-improvement-open");improvementOverlay.querySelector(".paa-improvement-content").scrollTop=0;improvementOverlay.querySelector(".paa-improvement-close").focus();document.addEventListener("keydown",improvementEsc);};
 improvementOverlay.querySelector(".paa-improvement-close").onclick=closeImprovements;
 improvementOverlay.addEventListener("click",e=>{if(e.target===improvementOverlay)closeImprovements();});
 const improvementEsc=e=>{if(e.key==="Escape"&&!improvementOverlay.hidden)closeImprovements();};

 body.hidden=false;status.hidden=true;
 
 
 }catch(e){console.error("MECHNAR Performance Analysis failed to render:",e);status.textContent=e?.message||"Performance data could not be loaded. Check your connection and try again.";status.hidden=false;status.classList.add("is-error");body.hidden=true;}
 }
 root.addEventListener("click",e=>{const exportButton=e.target.closest("[data-export]");if(exportButton&&root.contains(exportButton)){e.preventDefault();runExport(exportButton.dataset.export,exportButton);}});
 const arenaRefresh=root.querySelector("#paa-arena-refresh");if(arenaRefresh)arenaRefresh.addEventListener("click",load);
 const legacyRefresh=root.querySelector("#paa-refresh");if(legacyRefresh)legacyRefresh.addEventListener("click",load);
 await load();
}
window.MechnarPerformanceAnalysis={render};
})();