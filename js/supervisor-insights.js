(function(){
"use strict";
const API=window.CleanTrackApi, AUTH=window.CleanTrackAuth;
const $=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
const fmt=v=>v===null||v===undefined||v===""?"—":Number(v).toLocaleString();
const pct=v=>v===null||v===undefined?"—":Number(v).toFixed(1)+"%";
const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function style(){
 if(document.getElementById("mn-supervisor-insights-style"))return;
 const s=document.createElement("style");s.id="mn-supervisor-insights-style";s.textContent=`
 .mn-insights{box-sizing:border-box;width:100%;max-width:1600px;margin:0 auto;padding:2px 0 12px;display:flex;flex-direction:column;gap:18px;color:#e8ecf8;background:#0b1020;min-height:100%;font-family:"Space Grotesk",Inter,system-ui,sans-serif}
 .mn-insights-head{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;flex-wrap:nowrap;margin:0;padding:2px 0 14px;border-bottom:1px solid #293450}
 .mn-insights-kicker,.mn-insights-section-label{font-size:9px;letter-spacing:.2em;font-weight:700;color:#9aa6c7;margin:0 0 8px}
 .mn-insights-head h1{font-size:30px;line-height:1.12;font-weight:750;letter-spacing:-.03em;margin:0;color:#e8ecf8}
 .mn-insights-sub{font-size:12px;color:#9aa6c7;margin:5px 0 0;line-height:1.4}
 .mn-insights-controls{display:flex;gap:6px;align-items:center;flex:0 0 auto}
 .mn-insights-controls button{min-height:34px;padding:6px 11px;border:1px solid #344263;border-radius:9px;background:#121a31;color:#c6d0e6;font-size:10px;font-weight:700;cursor:pointer}
 .mn-insights-controls button[aria-pressed=true]{background:#263454;color:#fff;border-color:#63749d;text-decoration:underline;text-underline-offset:5px}
 .mn-insights-command-top{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:34px;align-items:start;min-width:0}
 .mn-insights-command-panel{min-width:0;background:transparent;border:0;border-radius:0;padding:0;color:#e8ecf8}
 .mn-insights-compliance{display:flex;flex-direction:column;align-items:flex-start}
 .mn-insights-compliance-value{font-size:26px;font-weight:750;color:#ffb547;line-height:1.15;margin:0 0 7px}
 .mn-insights-compliance-value strong{color:#ffb547}
 .mn-insights-compliance-bar{width:min(100%,430px);height:12px;display:flex;gap:4px;margin:0 0 8px}
 .mn-insights-compliance-bar span{display:block;height:100%;background:#4fd1c5;border-radius:3px;min-width:0}
 .mn-insights-command-note{font-size:10px;color:#9aa6c7;margin:3px 0 12px;line-height:1.45}
 .mn-insights-operation-marks{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:8px;width:min(100%,430px);margin:8px 0 10px}
 .mn-insights-operation-mark{position:relative;display:block;width:100%;aspect-ratio:1;border:2px solid #5b6a9a;border-radius:50%;color:#9aa6c7;box-sizing:border-box}
 .mn-insights-operation-mark:before,.mn-insights-operation-mark:after{content:"";position:absolute;left:22%;top:calc(50% - 1px);width:56%;height:2px;background:currentColor;transform:rotate(45deg)}
 .mn-insights-operation-mark:after{transform:rotate(-45deg)}
 .mn-insights-operation-mark.is-missed{border-color:#ffb547;color:#ffb547;background:#2a1f0a}
 .mn-insights-operation-mark.is-complete{border-color:#4fd1c5;color:#4fd1c5;background:#102c32}
 .mn-insights-operation-mark.is-other{border-color:#5b6a9a;color:#9aa6c7;background:#1d2644}
 .mn-insights-operation-legend{display:flex;flex-wrap:wrap;gap:16px;font-size:10px;color:#e8ecf8}
 .mn-insights-operation-legend>span{display:flex;align-items:center;gap:5px}
 .mn-insights-legend-dot{display:inline-block;width:10px;height:10px;border:2px solid;border-radius:50%}
 .mn-insights-legend-dot.is-complete{border-color:#4fd1c5}.mn-insights-legend-dot.is-missed{border-color:#ffb547}.mn-insights-legend-dot.is-other{border-color:#5b6a9a}
 .mn-insights-trend{padding-left:0!important}
 .mn-insights-chart{width:100%;height:190px;display:block}
 .mn-insights-trend svg{width:100%;height:100%;display:block;overflow:visible}
 .mn-insights-command-middle{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:26px;align-items:start;min-width:0}
 .mn-insights-heat{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 .mn-insights-heat-cell{appearance:none;text-align:left;min-width:0;min-height:132px;width:100%;padding:14px!important;border:2px solid #33406a!important;border-radius:13px!important;background:#0e1d3a!important;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;cursor:pointer;box-shadow:none!important;transition:border-color .18s,transform .18s}
 .mn-insights-heat-cell:hover{border-color:#4fd1c5!important;transform:translateY(-2px)}
 .mn-insights-heat-cell strong{font-size:15px!important;color:#e8ecf8!important}
 .mn-insights-heat-cell span{font-size:10px!important;color:#9aa6c7!important}
 .mn-insights-heat-cell small{font-size:10px!important;color:#e8ecf8!important;margin-top:10px}
 .mn-insights-staff{padding:0!important}
 .mn-insights-podium{height:188px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:end;gap:10px;border-bottom:1px solid #526184;position:relative;padding:12px 12px 0}
 .mn-insights-podium-slot{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;position:relative;min-width:0}
 .mn-insights-podium-avatar{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;border:1px solid #4a587d;background:#1b2746;color:#e8ecf8;font-size:12px;font-weight:700;margin-bottom:7px;z-index:1}
 .mn-insights-podium-avatar{appearance:none;padding:0;overflow:hidden;cursor:pointer;transition:transform .16s ease,border-color .16s ease}
 .mn-insights-podium-avatar:hover{transform:scale(1.07);border-color:#55d0c5}
 .mn-insights-podium-avatar:focus-visible{outline:2px solid #55d0c5;outline-offset:3px}
 .mn-insights-podium-avatar img{display:block;width:100%;height:100%;object-fit:cover;border-radius:50%}
 .mn-insights-podium-name{font-size:9px;color:#dbe4f7;text-align:center;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:4px}
 .mn-insights-podium-stat{font-size:9px;color:#9aa6c7;text-align:center;margin-bottom:6px}
 .mn-insights-podium-block{width:100%;border:1px dashed #344263;border-bottom:0;border-radius:8px 8px 0 0;display:grid;place-items:center;color:#526184;font-size:18px;font-weight:700;background:#111a31}
 .mn-insights-podium-slot:nth-child(1) .mn-insights-podium-block{height:48px}
 .mn-insights-podium-slot:nth-child(2) .mn-insights-podium-block{height:82px}
 .mn-insights-podium-slot:nth-child(3) .mn-insights-podium-block{height:62px}
 .mn-insights-operations{border-top:1px solid #344263!important;padding-top:12px!important}
 .mn-insights-drill-cards{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}
 .mn-insights-drill-card{appearance:none;position:relative;min-width:0;min-height:92px;padding:8px 4px!important;border:0!important;border-radius:0!important;background:transparent!important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;color:#e8ecf8;cursor:pointer}
 .mn-insights-drill-card:before{content:"";position:absolute;top:8px;width:54px;height:52px;border:2px solid #64749f;clip-path:polygon(25% 0,75% 0,100% 25%,100% 75%,75% 100%,25% 100%,0 75%,0 25%);background:transparent}
 .mn-insights-drill-card:nth-child(2):before,.mn-insights-drill-card:nth-child(6):before{border-color:#4fd1c5}
 .mn-insights-drill-card strong{position:relative;font-size:19px;color:#e8ecf8!important;margin-top:6px}
 .mn-insights-drill-card span{position:relative;font-size:10px;color:#c5d0e6;text-align:center}
 .mn-insights-drill-card:hover{filter:brightness(1.25);transform:translateY(-2px)}
 .mn-insights-foot{font-size:9px;color:#8190b2!important;letter-spacing:.1em;margin:0}
 .mn-insights-status{padding:12px;color:#9aa6c7;font-size:10px}
 .mn-insights-data-note{display:none!important}
 dialog.mn-insights-record-overlay.msz-modal[open]{position:fixed!important;inset:0!important;margin:auto!important;transform:none!important;z-index:10050!important;width:min(1000px,calc(100vw - 40px))!important;max-height:84vh!important;overflow:auto!important;padding:22px!important;border:1px solid #526184!important;border-radius:14px!important;background:#101a31!important;color:#e8ecf8!important;box-shadow:0 28px 100px #000c!important}
 dialog.mn-insights-record-overlay::backdrop{background:#050914cc!important;backdrop-filter:blur(5px)}
 .mn-insights-record-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px}
 .mn-insights-record-search{box-sizing:border-box;width:min(100%,420px);padding:9px 11px;margin-bottom:11px;border:1px solid #526184;border-radius:8px;color:#f0f4ff;background:#111a31}
 .mn-insights-record-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
 .mn-insights-record{padding:12px;border:1px solid #344263;border-radius:9px;background:#111a31}
 .mn-insights-record-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
 .mn-insights-record-fields>div{padding:7px;border-radius:7px;background:#1b2746}
 .mn-insights-record-fields small,.mn-insights-record-fields span{display:block;overflow-wrap:anywhere}
 .mn-insights-record-fields small{font-size:9px;color:#9aa6c7}.mn-insights-record-fields span{font-size:10px;color:#f0f4ff}
 .mn-insights-record-close{padding:8px 11px;border:1px solid #526184;border-radius:8px;background:#1b2746;color:#e8ecf8;cursor:pointer}
 @media(max-width:850px){.mn-insights{gap:14px}.mn-insights-command-top,.mn-insights-command-middle{grid-template-columns:1fr;gap:16px}.mn-insights-trend{padding:0!important}.mn-insights-drill-cards{grid-template-columns:repeat(3,minmax(0,1fr))}.mn-insights-operation-marks{grid-template-columns:repeat(8,minmax(0,1fr))}}
 @media(max-width:560px){.mn-insights-head{flex-wrap:wrap}.mn-insights-heat{grid-template-columns:1fr}.mn-insights-drill-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.mn-insights-record-list{grid-template-columns:1fr}.mn-insights-record-fields{grid-template-columns:1fr}.mn-insights-operation-marks{grid-template-columns:repeat(6,minmax(0,1fr))}}

 /* Targeted layout corrections for the Insights page only */
 .mn-insights .mn-insights-compliance{width:100%;min-width:0}
 .mn-insights .mn-insights-compliance>.mn-insights-command-note{display:block!important;width:100%!important;max-width:430px!important;min-width:0!important;white-space:normal!important;overflow-wrap:normal!important;word-break:normal!important;line-height:1.5!important}
 .mn-insights .mn-insights-operation-marks{display:grid!important;grid-template-columns:repeat(10,minmax(0,1fr))!important;align-items:center!important;justify-items:stretch!important;width:min(100%,430px)!important;max-width:430px!important;min-width:0!important}
 .mn-insights .mn-insights-operation-marks>.mn-insights-empty-operations{grid-column:1/-1!important;display:block!important;width:100%!important;max-width:100%!important;min-width:0!important;white-space:normal!important;word-break:normal!important;overflow-wrap:normal!important;margin:8px 0 10px!important;text-align:left!important}
 .mn-insights .mn-insights-operations{width:100%;min-width:0}
 .mn-insights .mn-insights-drill-cards{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr))!important;align-items:center!important;gap:10px!important;width:100%!important}
 .mn-insights .mn-insights-drill-card{position:relative!important;isolation:isolate!important;display:flex!important;min-width:0!important;min-height:104px!important;height:104px!important;padding:6px 2px!important;margin:0!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:3px!important;overflow:visible!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;color:#e8ecf8!important}
 .mn-insights .mn-insights-drill-card:before{content:""!important;position:absolute!important;z-index:-2!important;top:9px!important;left:50%!important;transform:translateX(-50%)!important;width:46px!important;height:44px!important;border:0!important;border-radius:0!important;background:#7182b4!important;clip-path:polygon(25% 0,75% 0,100% 25%,100% 75%,75% 100%,25% 100%,0 75%,0 25%)!important}
 .mn-insights .mn-insights-drill-card:after{content:""!important;position:absolute!important;z-index:-1!important;top:11px!important;left:50%!important;transform:translateX(-50%)!important;width:42px!important;height:40px!important;border:0!important;border-radius:0!important;background:#0b1020!important;clip-path:polygon(25% 0,75% 0,100% 25%,100% 75%,75% 100%,25% 100%,0 75%,0 25%)!important}
 .mn-insights .mn-insights-drill-card:nth-child(2):before,.mn-insights .mn-insights-drill-card:nth-child(6):before{background:#55d0c5!important}
 .mn-insights .mn-insights-drill-card strong{position:relative!important;z-index:1!important;display:block!important;margin:0!important;padding:0!important;font-size:19px!important;line-height:1!important;font-weight:750!important;color:#edf3ff!important}
 .mn-insights .mn-insights-drill-card span{position:relative!important;z-index:1!important;display:block!important;max-width:100%!important;margin-top:8px!important;padding:0!important;font-size:10px!important;line-height:1.2!important;text-align:center!important;white-space:normal!important;color:#c5d0e6!important}
 @media(max-width:850px){.mn-insights .mn-insights-operation-marks{grid-template-columns:repeat(8,minmax(0,1fr))!important}.mn-insights .mn-insights-drill-cards{grid-template-columns:repeat(3,minmax(0,1fr))!important}}
 @media(max-width:560px){.mn-insights .mn-insights-operation-marks{grid-template-columns:repeat(6,minmax(0,1fr))!important}.mn-insights .mn-insights-drill-cards{grid-template-columns:repeat(2,minmax(0,1fr))!important}}

 /* Only the clipped hexagon is interactive; the report label and surrounding space are not. */
 .mn-insights .mn-insights-drill-cards{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr))!important;gap:10px!important;align-items:start!important}
 .mn-insights .mn-insights-drill-item{display:flex!important;min-width:0!important;min-height:82px!important;flex-direction:column!important;align-items:center!important;justify-content:flex-start!important;gap:8px!important;background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important}
 .mn-insights .mn-insights-drill-hex{appearance:none!important;position:relative!important;isolation:isolate!important;display:grid!important;place-items:center!important;flex:0 0 54px!important;width:54px!important;height:52px!important;min-width:54px!important;min-height:52px!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;clip-path:polygon(25% 0,75% 0,100% 25%,100% 75%,75% 100%,25% 100%,0 75%,0 25%)!important;background:#7182b4!important;color:#edf3ff!important;cursor:pointer!important;box-shadow:none!important;transition:filter .16s ease,transform .16s ease!important}
 .mn-insights .mn-insights-drill-hex:before{content:""!important;position:absolute!important;z-index:-1!important;inset:2px!important;clip-path:inherit!important;background:#0b1020!important}
 .mn-insights .mn-insights-drill-item:nth-child(2) .mn-insights-drill-hex,.mn-insights .mn-insights-drill-item:nth-child(6) .mn-insights-drill-hex{background:#55d0c5!important}
 .mn-insights .mn-insights-drill-hex strong{display:block!important;position:relative!important;margin:0!important;padding:0!important;font-size:19px!important;line-height:1!important;font-weight:750!important;color:#edf3ff!important;pointer-events:none!important}
 .mn-insights .mn-insights-drill-hex:hover{filter:brightness(1.25)!important;transform:translateY(-2px)!important}
 .mn-insights .mn-insights-drill-hex:focus-visible{outline:2px solid #edf3ff!important;outline-offset:4px!important}
 .mn-insights .mn-insights-drill-label{display:block!important;position:static!important;max-width:100%!important;margin:0!important;padding:0!important;font-size:10px!important;line-height:1.25!important;text-align:center!important;white-space:normal!important;color:#c5d0e6!important;pointer-events:none!important}
 @media(max-width:850px){.mn-insights .mn-insights-drill-cards{grid-template-columns:repeat(3,minmax(0,1fr))!important}}
 @media(max-width:560px){.mn-insights .mn-insights-drill-cards{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
 `;
 document.head.appendChild(s);
}
function svgLine(rows){
 const w=720,h=230,p=28;
 const validRows=rows.filter(r=>r.compliance_pct!==null&&r.compliance_pct!==undefined&&Number.isFinite(Number(r.compliance_pct)));
 if(!validRows.length)return '<div class="mn-insights-status">No completed operations were recorded in this period, so a compliance trend cannot be calculated yet.</div>';
 const points=validRows.map((r,i)=>({x:p+(validRows.length<2?0:i*(w-p*2)/(validRows.length-1)),y:h-p-(Math.max(0,Math.min(100,Number(r.compliance_pct)||0))/100)*(h-p*2),v:Number(r.compliance_pct)||0,label:r.period}));
 const path=points.map((q,i)=>(i?"L":"M")+q.x.toFixed(1)+" "+q.y.toFixed(1)).join(" ");
 const grid=[0,25,50,75,100].map(v=>{const y=h-p-(v/100)*(h-p*2);return '<line x1="'+p+'" y1="'+y+'" x2="'+(w-p)+'" y2="'+y+'" stroke="currentColor" opacity=".12"/><text x="3" y="'+(y+4)+'" fill="currentColor" opacity=".55" font-size="10">'+v+'</text>';}).join("");
 const dots=points.map(q=>'<circle cx="'+q.x+'" cy="'+q.y+'" r="3.5" fill="#b58ae8"><title>'+safe(q.label)+': '+q.v+'%</title></circle>').join("");
 return '<svg class="mn-insights-chart" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Team compliance trend">'+grid+'<path d="'+path+'" fill="none" stroke="#b58ae8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+dots+'</svg>';
}
function groupTrend(rows,period){
 if(period==="daily")return rows.slice(-14);
 const groups=new Map();
 rows.forEach(r=>{const d=String(r.period||"");const key=period==="weekly"?d.slice(0,7)+" · W"+Math.ceil(Number(d.slice(8,10)||1)/7):d.slice(0,7);const x=groups.get(key)||{period:key,total:0,completed:0,missed:0};x.total+=Number(r.total)||0;x.completed+=Number(r.completed)||0;x.missed+=Number(r.missed)||0;x.compliance_pct=x.total?Math.round(x.completed*1000/x.total)/10:null;groups.set(key,x);});
 return Array.from(groups.values()).slice(period==="weekly"?-8:-6);
}
async function render(container){
 style();container.scrollTop=0;window.scrollTo(0,0);container.replaceChildren();
 const user=AUTH?.getCurrentUser?.();
 if(!user||String(user.role||"").toLowerCase()!=="supervisor"){container.appendChild($("p","mn-insights-status","Insights is available to Supervisors only."));return;}
 const page=$("section","mn-insights");
 const head=$("header","mn-insights-head"),intro=$("div","");
 intro.append($("p","mn-insights-kicker","TEAM INTELLIGENCE"),$("h1","","Insights"),$("p","mn-insights-sub","A data-backed view of your assigned team’s work, compliance and operational pressure points."));
 const controls=$("div","mn-insights-controls"),range=$("input","");range.type="hidden";range.value="30";const rangeButtons=$("div","mn-insights-periods");[["7","7D"],["30","30D"],["90","90D"]].forEach(([v,l])=>{const b=$("button","",l);b.type="button";b.setAttribute("aria-pressed",String(v==="30"));b.addEventListener("click",()=>{range.value=v;rangeButtons.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));load();});rangeButtons.appendChild(b);});const refresh=$("button","","↻");refresh.type="button";refresh.title="Refresh insights";refresh.setAttribute("aria-label","Refresh insights");controls.append(rangeButtons,refresh);head.append(intro,controls);page.appendChild(head);
 const status=$("div","mn-insights-status","Loading your team's verified records…");page.appendChild(status);container.appendChild(page);
 let request=0;
 async function load(){
  const token=++request;status.className="mn-insights-status";status.textContent="Updating team insights…";
  try{
   if(!API?.get)throw new Error("The data service is unavailable.");
   const data=await API.get("supervisor/insights?days="+encodeURIComponent(range.value));
   if(token!==request||!container.isConnected)return;
   const summary=data.summary||{},trend=Array.isArray(data.trend)?data.trend:[],staff=Array.isArray(data.staff)?data.staff:[],zones=Array.isArray(data.zones)?data.zones:[];
   const operations=Array.isArray(data.operations)?data.operations:[];
   const total=Number(summary.total_tasks)||0,done=Number(summary.completed)||0,missed=Number(summary.missed)||0;
   const pending=Math.max(0,total-done-missed);
   const commandTop=$("div","mn-insights-command-top");
   const compliancePanel=$("section","mn-insights-command-panel mn-insights-compliance");
   compliancePanel.append($("p","mn-insights-section-label","TEAM COMPLIANCE"));
   const complianceValue=$("div","mn-insights-compliance-value");complianceValue.append($("strong","",pct(summary.compliance_pct)));
   const complianceBar=$("div","mn-insights-compliance-bar");
   const completedPct=total?Math.max(0,Math.min(100,done/total*100)):0;
   complianceBar.appendChild(Object.assign(document.createElement("span"),{style:"width:"+completedPct+"%"}));
   compliancePanel.append(complianceBar,$("p","mn-insights-command-note","Average completion: "+(summary.avg_duration==null?"not available":fmt(summary.avg_duration)+" min")+". "+fmt(summary.staff_count)+" team member(s)."));
   const opsLabel=$("p","mn-insights-section-label",fmt(total)+" OPERATIONS, LAST "+range.value+" DAYS");
   const opsMarks=$("div","mn-insights-operation-marks");
   operations.forEach(op=>{const status=String(op.status||"other").toLowerCase();const mark=$("span","mn-insights-operation-mark "+(status==="completed"||status==="pending-approval"?"is-complete":status==="missed"?"is-missed":"is-other"));mark.title=(op.status||"Other")+" · "+(op.assigned_staff||"Unassigned");mark.setAttribute("aria-label",mark.title);opsMarks.appendChild(mark);});
   if(!operations.length)opsMarks.appendChild($("p","mn-insights-empty-operations","No operation records in this period."));
   const opLegend=$("div","mn-insights-operation-legend");
   [["is-complete","Completed "+fmt(done)],["is-missed","Missed "+fmt(missed)],["is-other","Other "+fmt(pending)]].forEach(([cls,label])=>{const item=$("span","");item.append($("i","mn-insights-legend-dot "+cls),document.createTextNode(label));opLegend.appendChild(item);});
   compliancePanel.append(opsLabel,opsMarks,opLegend);
   const trendPanel=$("section","mn-insights-command-panel mn-insights-trend");trendPanel.append($("p","mn-insights-section-label","COMPLIANCE OVER TIME"));
   const chart=$("div","mn-insights-chart");const trendInterval=Number(range.value)>=90?"weekly":"daily";chart.innerHTML=svgLine(groupTrend(trend,trendInterval));trendPanel.append(chart);
   const trendCaption=$("p","mn-insights-command-note",total?"Compliance trend across the selected reporting period.":"Flatline. Nothing completed in this period.");trendPanel.appendChild(trendCaption);
   commandTop.append(compliancePanel,trendPanel);
   const dataNote=$("div","mn-insights-data-note");
   if(total===0){dataNote.append($("strong","","No operations found in this reporting period"),$("span","","There are no operations assigned to your team within the selected dates. Try 90 days, or check that operations are assigned to your team, its locations or zones. MECHNAR will not generate placeholder figures."));}
   let personnelMembers=[];
   try{const personnelData=await API.get("supervisor/personnel");personnelMembers=Array.isArray(personnelData.members)?personnelData.members:[];}catch(_){}
   const findPersonnel=(person)=>{const id=person.staff_id??person.user_id??person.member_id??person.id;return personnelMembers.find(m=>(id!=null&&String(m.id)===String(id))||String(m.name||"").trim().toLowerCase()===String(person.name||"").trim().toLowerCase());};
   const staffPanel=$("section","mn-insights-command-panel mn-insights-staff");
   staffPanel.append($("p","mn-insights-section-label","STAFF PERFORMANCE RANKING"),$("p","mn-insights-command-note",staff.length&&done>0?"Ranked by completed work.":"No completed work, so nobody is ranked yet."));
   const podium=$("div","mn-insights-podium");
   const ranked=[...staff].sort((a,b)=>(Number(b.completed)||0)-(Number(a.completed)||0));
   const podiumPeople=ranked.slice(0,3);
   [1,0,2].forEach((rankIndex)=>{const person=podiumPeople[rankIndex];const slot=$("div","mn-insights-podium-slot");if(person){const name=String(person.name||"Staff"),member=findPersonnel(person),avatar=$("button","mn-insights-podium-avatar");avatar.type="button";avatar.setAttribute("aria-label","Open "+name+"'s personnel profile");avatar.title="Open "+name+"'s profile";const photo=member?.avatar_url||member?.personnel_avatar_url||person.avatar_url||person.personnel_avatar_url||"";if(photo){const img=document.createElement("img");img.src=photo;img.alt="";img.loading="lazy";avatar.appendChild(img);}else avatar.textContent=name.trim().charAt(0).toUpperCase()||"?";avatar.addEventListener("click",()=>{const memberId=member?.id??person.staff_id??person.user_id??person.member_id??person.id;if(memberId==null)return;window.__mechnarPendingPersonnelProfileId=String(memberId);window.CleanTrackNavigation?.setActivePage("personnel");});slot.append(avatar,$("div","mn-insights-podium-name",name),$("div","mn-insights-podium-stat",fmt(person.completed)+" / "+fmt(person.total_tasks)+", "+pct(person.compliance_pct)));}else{slot.append($("span","mn-insights-podium-avatar",""));}slot.appendChild($("div","mn-insights-podium-block",String(rankIndex+1)));podium.appendChild(slot);});
   staffPanel.appendChild(podium);

   const completedOps=operations.filter(x=>x.status==="completed"||x.status==="pending-approval");
   const overdueOps=operations.filter(x=>Number(x.is_overdue)===1&&x.status!=="completed");
   const missedOps=operations.filter(x=>x.status==="missed");
   const overview=$("section","mn-insights-panel mn-insights-overview");
   overview.append($("h2","","Operational intelligence"),$("p","mn-insights-muted","Open a focused report to inspect the records behind each team metric."));
   const detailHost=document.createElement("dialog");detailHost.className="mn-insights-record-detail mn-insights-record-overlay msz-modal";
   const cards=$("div","mn-insights-drill-cards");
   const drillDefs=[
    ["Operations",operations.length,"All assigned operations in this period",operations,"operations"],
    ["Team members",staff.length,"Staff assigned to your active team",staff,"staff"],
    ["Completed work",completedOps.length,"Completed or awaiting approval",completedOps,"completed"],
    ["Missed operations",missedOps.length,"Operations recorded as missed",missedOps,"missed"],
    ["Overdue work",overdueOps.length,"Open operations marked overdue",overdueOps,"overdue"],
    ["Zones",zones.length,"Zones with team-level records",zones,"zones"]
   ];
   const showRecords=(title,rows,kind)=>{
    const previousFocus=document.activeElement;
    detailHost.setAttribute("aria-label",title+" report");
    const cleanup=()=>{detailHost.remove();previousFocus?.focus?.();};
    const closePanel=()=>{if(detailHost.open)detailHost.close();else cleanup();};
    detailHost.addEventListener("close",cleanup,{once:true});
    detailHost.addEventListener("click",event=>{if(event.target===detailHost)closePanel();},{once:false});
    const top=$("div","mn-insights-record-head");top.append($("div","",""));top.firstChild.append($("h3","",title),$("p","mn-insights-muted",rows.length+" records · "+range.value+" day period"));
    const close=$("button","mn-insights-record-close","← Back to Insights");close.type="button";close.addEventListener("click",closePanel);top.appendChild(close);detailHost.replaceChildren(top);
    document.body.appendChild(detailHost);
    if(typeof detailHost.showModal==="function")detailHost.showModal();else detailHost.setAttribute("open","");
    const search=$("input","mn-insights-record-search");search.type="search";search.placeholder="Search names, zones, locations or status…";detailHost.appendChild(search);
    const list=$("div","mn-insights-record-list");
    const value=(v)=>v===null||v===undefined||v===""?"—":String(v);
    const fields=kind==="operations"?[["Staff","assigned_staff"],["Status","status"],["Scheduled","scheduled_at"],["Location","location_name"],["Zone","zone_name"],["Duration (min)","duration_minutes"],["Started","started_at"],["Completed","completed_at"],["Overdue","is_overdue"],["Notes","notes"]]
     :kind==="staff"?[["Completed","completed"],["Total operations","total_tasks"],["Missed","missed"],["Compliance","compliance_pct"],["Average duration (min)","avg_duration"]]
     :kind==="zones"?[["Location","location_name"],["Floor","floor"],["Total operations","total_tasks"],["Missed","missed_count"],["Completed","completed_count"],["Compliance","compliance_pct"]]
     :[["Staff","assigned_staff"],["Status","status"],["Scheduled","scheduled_at"],["Location","location_name"],["Zone","zone_name"],["Duration (min)","duration_minutes"],["Completed","completed_at"],["Notes","notes"]];
    rows.forEach((record,index)=>{
     const card=$("article","mn-insights-record");const heading=kind==="staff"?(record.name||"Staff member"):kind==="zones"?(record.name||"Zone"):"Operation · "+value(record.id).slice(0,12);
     card.append($("strong","",heading));
     const grid=$("div","mn-insights-record-fields");
     fields.forEach(([label,key])=>{const v=record[key];if(v===null||v===undefined||v==="")return;const cell=$("div","");cell.append($("small","",label),$("span","",key==="compliance_pct"?pct(v):key==="is_overdue"?(Number(v)?"Yes":"No"):value(v)));grid.appendChild(cell);});
     card.appendChild(grid);card.dataset.search=fields.map(([_,key])=>value(record[key])).join(" ").toLowerCase()+" "+heading.toLowerCase();list.appendChild(card);
    });
    if(!rows.length)list.appendChild($("p","mn-insights-muted","No matching records were returned for this period."));
    detailHost.appendChild(list);
    search.addEventListener("input",()=>{const q=search.value.trim().toLowerCase();list.querySelectorAll(".mn-insights-record").forEach(card=>card.hidden=!card.dataset.search.includes(q));});
    search.focus();
   };
   drillDefs.forEach(([title,count,desc,rows,kind])=>{const card=$("article","mn-insights-drill-card");card.append($("span","",title),$("strong","",fmt(count)),$("small","",desc));const button=$("button","","View details →");button.type="button";button.addEventListener("click",()=>showRecords(title,rows,kind));card.appendChild(button);cards.appendChild(card);});
   overview.append(cards,detailHost);
   const heat=$("section","mn-insights-panel");heat.append($("h2","","Zone Miss Heatmap"),$("p","mn-insights-muted","Zones within your assigned team's locations, ordered by missed operations."));
   const heatGrid=$("div","mn-insights-heat");zones.forEach((z,index)=>{const n=Number(z.missed_count)||0;const severity=n===0?"Low":n<=2?"Medium":n<=5?"High":"Critical";const cell=$("button","mn-insights-heat-cell");cell.type="button";cell.setAttribute("aria-haspopup","dialog");cell.append($("strong","",z.name||"Zone"),$("span","",(z.location_name||"Location")+" · "+severity+" · "+n+" missed"),$("small","","View zone details ↗"));cell.addEventListener("click",()=>showRecords("Zone · "+(z.name||"Zone"),[{...z,completed_count:z.completed_count??z.completed}], "zones"));heatGrid.appendChild(cell);});if(!zones.length)heatGrid.appendChild($("div","mn-insights-status","No zone-level task records are available for your assigned team."));heat.appendChild(heatGrid);
   const middle=$("div","mn-insights-command-middle");middle.append(heat,staffPanel);
   const lower=$("section","mn-insights-command-panel mn-insights-operations");lower.append($("p","mn-insights-section-label","OPERATIONAL INTELLIGENCE · OPEN A REPORT"));
   const commandCards=$("div","mn-insights-drill-cards");
   drillDefs.forEach(([title,count,desc,rows,kind],index)=>{const item=$("div","mn-insights-drill-item");const hex=$("button","mn-insights-drill-hex");hex.type="button";hex.setAttribute("aria-label","Open "+title+" report");hex.title=desc;hex.appendChild($("strong","",""+fmt(count)));hex.addEventListener("click",()=>showRecords(title,rows,kind));const label=$("span","mn-insights-drill-label",title);item.append(hex,label);commandCards.appendChild(item);});
   lower.appendChild(commandCards);
   const foot=$("p","mn-insights-muted mn-insights-foot","DATA SCOPE · "+(Array.isArray(data.teams)&&data.teams.length?data.teams.join(", "):"your assigned team")+" · "+range.value+" DAYS · VERIFIED RECORDS");
   page.replaceChildren(head,commandTop,middle,lower,foot);
  }catch(error){if(token!==request)return;status.className="mn-insights-status mn-insights-error";status.replaceChildren($("strong","","Insights could not be loaded"),$("span","",(error?.message||"The server could not return your team records.")+((error?.status===401||error?.status===403)?" Check that you are signed in with an active Supervisor account assigned to one active team.":" Check the backend terminal for the matching request error.")));const retry=$("button","mn-insights-retry","Try again");retry.type="button";retry.addEventListener("click",load);status.appendChild(retry);}
 }
 refresh.addEventListener("click",load);await load();
}
window.MechnarSupervisorInsights=Object.freeze({render});
})();