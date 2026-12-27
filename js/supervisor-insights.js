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
 .mn-insights{box-sizing:border-box;width:100%;max-width:1600px;height:calc(100dvh - 176px);min-height:520px;max-height:900px;margin:0 auto;padding:8px 10px;display:grid;grid-template-rows:auto auto minmax(0,1.1fr) minmax(0,.9fr) auto;gap:10px;overflow:hidden;color:#eee7fa}
 .mn-insights-head{display:flex;justify-content:space-between;align-items:center;gap:14px;margin:0;flex-wrap:nowrap;min-width:0}
 .mn-insights-kicker{font-size:9px;letter-spacing:.2em;font-weight:800;color:#c49af2;margin:0 0 3px}
 .mn-insights-head h1{font-size:clamp(21px,2vw,27px);margin:0}
 .mn-insights-sub{max-width:620px;color:#bdaacb;line-height:1.35;margin:3px 0 0;font-size:11px}
 .mn-insights-controls{display:flex;gap:6px;align-items:center;flex:0 0 auto}
 .mn-insights-controls select,.mn-insights-controls button{min-height:38px;padding:8px 12px;border:1px solid var(--border,#393342);border-radius:9px;background:var(--surface,#17151f);color:inherit;font:inherit}
 .mn-insights-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:0;min-height:0}
 .mn-insights-kpi{border:1px solid #59416f;border-radius:10px;padding:10px 14px;background:#171121;min-width:0;display:flex;flex-direction:column;justify-content:center}
 .mn-insights-kpi span{display:block;color:var(--text-secondary,#aaa5b8);font-size:12px}
 .mn-insights-kpi strong{display:block;font-size:clamp(20px,2vw,27px);margin-top:3px;font-weight:750}
 .mn-insights-kpi small{display:block;margin-top:4px;color:var(--text-secondary,#aaa5b8);font-size:11px}
 .mn-insights-panels{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(280px,.9fr);gap:10px;min-height:0;overflow:hidden}
 .mn-insights-panel{min-width:0;min-height:0;border:1px solid #59416f;border-radius:11px;background:#171121;padding:12px;overflow:auto}
 .mn-insights-panel h2{font-size:13px;margin:0 0 3px}
 .mn-insights-muted{font-size:10px;color:#bdaacb;margin:0 0 7px;line-height:1.35}
 .mn-insights-chart{width:100%;height:clamp(120px,18vh,190px);display:block;overflow:visible}
 .mn-insights-donut-wrap{display:flex;align-items:center;justify-content:center;gap:16px;flex-wrap:nowrap;padding:4px 0}
 .mn-insights-donut{width:clamp(112px,13vh,148px);height:clamp(112px,13vh,148px);flex:0 0 auto;border-radius:50%;position:relative;display:grid;place-items:center;background:conic-gradient(#b58ae8 0deg,#b58ae8 0deg,#49345c 0deg 360deg)}
 .mn-insights-donut:after{content:"";position:absolute;inset:20px;border-radius:50%;background:var(--surface,#17151f)}
 .mn-insights-donut-center{position:relative;z-index:1;text-align:center}
 .mn-insights-donut-center strong{display:block;font-size:27px}
 .mn-insights-donut-center span{font-size:11px;color:var(--text-secondary,#aaa5b8)}
 .mn-insights-legend{display:grid;gap:8px;min-width:110px}
 .mn-insights-legend div{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-secondary,#aaa5b8)}
 .mn-insights-dot{width:9px;height:9px;border-radius:3px;display:inline-block;flex:0 0 9px}
 .mn-insights-table{width:100%;border-collapse:collapse;font-size:12px}
 .mn-insights-table th,.mn-insights-table td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--border,#383241);white-space:nowrap}
 .mn-insights-table th{color:var(--text-secondary,#aaa5b8);font-weight:600}
 .mn-insights-table td:last-child,.mn-insights-table th:last-child{text-align:right}
 .mn-insights-bar{height:5px;border-radius:9px;background:var(--border,#383241);overflow:hidden;margin-top:5px;min-width:70px}
 .mn-insights-bar i{display:block;height:100%;background:#b58ae8;border-radius:9px}
 .mn-insights-heat{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:6px}
 .mn-insights-heat-cell{border:1px solid var(--border,#383241);border-radius:8px;padding:8px;background:var(--bg-elevated,#201c29)}
 .mn-insights-heat-cell strong{display:block;font-size:12px;margin-bottom:5px}
 .mn-insights-heat-cell span{font-size:11px;color:var(--text-secondary,#aaa5b8)}
 .mn-insights-status{padding:24px 18px;border:1px solid var(--border,#383241);border-radius:12px;color:var(--text-secondary,#aaa5b8);line-height:1.6;background:var(--surface,#17151f)}
 .mn-insights-error{color:#e7a1a1}
 .mn-insights-lower{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:10px;min-height:0;overflow:hidden}.mn-insights-lower>.mn-insights-panel{margin:0!important}.mn-insights-foot{font-size:9px;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}@media(max-width:900px){.mn-insights{height:auto;max-height:none;min-height:0;display:block;overflow:visible}.mn-insights-head{flex-wrap:wrap}.mn-insights-grid{grid-template-columns:repeat(2,minmax(0,1fr));margin:10px 0}.mn-insights-panels,.mn-insights-lower{grid-template-columns:1fr;overflow:visible}.mn-insights-panel{margin:0 0 10px!important}.mn-insights-chart{height:180px}.mn-insights-foot{white-space:normal}}
 .mn-insights{grid-template-rows:auto auto minmax(210px,1fr) auto auto auto;overflow-y:auto!important;align-content:start}
 .mn-insights-overview{margin:0!important;display:grid;gap:12px}
 .mn-insights-overview>h2{font-size:15px;margin:0;color:#f1e8fc}
 .mn-insights-drill-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
 .mn-insights-drill-card{display:flex;flex-direction:column;gap:7px;min-width:0;padding:14px;border:1px solid #59416f;border-radius:11px;background:linear-gradient(145deg,#211631,#120d1c)}
 .mn-insights-drill-card>span{font-size:11px;color:#c8b5dc}.mn-insights-drill-card>strong{font-size:25px;color:#f5edff}
 .mn-insights-drill-card>small{font-size:10px;line-height:1.4;color:#bdaacb;flex:1}
 .mn-insights-drill-card>button,.mn-insights-record-close{align-self:flex-start;padding:8px 11px;border:1px solid #795b9d;border-radius:8px;background:#2a1b3b;color:#eadcf8;font-size:10px;cursor:pointer}
 dialog.mn-insights-record-overlay.msz-modal[open]{position:fixed!important;inset:0!important;left:0!important;top:0!important;right:0!important;bottom:0!important;margin:auto!important;transform:none!important;z-index:10050!important;width:min(1120px,calc(100vw - 48px))!important;height:fit-content!important;max-height:84vh!important;overflow:auto!important;padding:22px!important;border:1px solid #9b70c8!important;border-radius:16px!important;background:linear-gradient(160deg,#211631 0%,#100b1a 68%,#09070f 100%)!important;color:#f5edff!important;box-shadow:0 28px 100px #000c!important;animation:mnInsightsReportEnter .2s ease-out}
 dialog.mn-insights-record-overlay::backdrop{background:#05030bcc!important;backdrop-filter:blur(5px)}
 dialog.mn-insights-record-overlay:not([open]){display:none}
 dialog.mn-insights-record-overlay .mn-insights-record-head{position:sticky;top:-22px;z-index:2;padding:14px 0 12px;background:linear-gradient(180deg,#211631 78%,#21163100)}
 dialog.mn-insights-record-overlay .mn-insights-record-list{max-height:none;overflow:visible}
 dialog.mn-insights-record-overlay .mn-insights-record-close{align-self:center;white-space:nowrap}
 @keyframes mnInsightsReportEnter{from{opacity:0;transform:translateY(10px) scale(.99)}to{opacity:1;transform:translateY(0) scale(1)}}
 @media(max-width:600px){dialog.mn-insights-record-overlay.msz-modal[open]{width:calc(100vw - 20px)!important;max-height:calc(100vh - 20px)!important;padding:14px!important}dialog.mn-insights-record-overlay .mn-insights-record-head{top:-14px}}
 .mn-insights-record-detail{padding:14px;border:1px solid #76549e;border-radius:12px;background:linear-gradient(145deg,#211631,#100b1a)}
 .mn-insights-record-detail[hidden]{display:none}
 .mn-insights-record-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px}
 .mn-insights-record-head h3{font-size:16px;margin:0;color:#f5edff}.mn-insights-record-head p{margin:4px 0 0}
 .mn-insights-record-search{box-sizing:border-box;width:min(100%,420px);padding:9px 11px;margin-bottom:11px;border:1px solid #684994;border-radius:8px;color:#f0eafa;background:#1a1230}
 .mn-insights-record-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;max-height:480px;overflow:auto}
 .mn-insights-record{min-width:0;padding:12px;border:1px solid #59416f;border-radius:9px;background:#171121}
 .mn-insights-record[hidden]{display:none}
 .mn-insights-record>strong{display:block;color:#f2eaff;font-size:12px;margin-bottom:9px;overflow-wrap:anywhere}
 .mn-insights-record-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
 .mn-insights-record-fields>div{min-width:0;padding:7px;border-radius:7px;background:#211831}
 .mn-insights-record-fields small,.mn-insights-record-fields span{display:block;overflow-wrap:anywhere}
 .mn-insights-record-fields small{font-size:9px;color:#bdaacb;margin-bottom:3px}
 .mn-insights-record-fields span{font-size:10px;color:#f0eafa}
 @media(max-width:900px){.mn-insights-drill-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.mn-insights-record-list{grid-template-columns:1fr}}
 @media(max-width:520px){.mn-insights-drill-cards{grid-template-columns:1fr}.mn-insights-record-fields{grid-template-columns:1fr}.mn-insights-record-head{align-items:flex-start;flex-direction:column}}
 .mn-insights-heat-cell{appearance:none;text-align:left;width:100%;cursor:pointer;transition:border-color .18s,transform .18s,box-shadow .18s}.mn-insights-heat-cell:hover,.mn-insights-heat-cell[aria-expanded="true"]{border-color:#b58ae8!important;transform:translateY(-1px);box-shadow:0 6px 18px #0004}.mn-insights-heat-cell small{display:block;margin-top:7px;color:#c49af2;font-size:9px}.mn-insights-heat-detail{margin-top:10px;padding:13px;border:1px solid #765b98;border-radius:10px;background:linear-gradient(145deg,#211831,#120d1b)}.mn-insights-heat-detail[hidden]{display:none}.mn-insights-heat-detail-head{display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:10px}.mn-insights-heat-detail-head strong{color:#f2eaff}.mn-insights-heat-detail-head span{font-size:9px;color:#c49af2;letter-spacing:.12em}.mn-insights-heat-detail-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:7px}.mn-insights-heat-detail-stat{padding:9px;border:1px solid #59416f;border-radius:8px;background:#171121}.mn-insights-heat-detail-stat small,.mn-insights-heat-detail-stat b{display:block}.mn-insights-heat-detail-stat small{font-size:9px;color:#bdaacb}.mn-insights-heat-detail-stat b{margin-top:4px;font-size:12px;color:#f2eaff}
 .mn-insights-periods{display:flex;gap:4px;align-items:center}.mn-insights-periods button{min-height:30px;padding:5px 10px;font-size:10px}.mn-insights-periods button[aria-pressed="true"]{background:#493264!important;border-color:#c49af2!important;color:#fff!important}@media(max-width:520px){.mn-insights{padding-left:2px;padding-right:2px}.mn-insights-grid{gap:7px}.mn-insights-kpi{padding:9px}.mn-insights-panel{padding:11px}.mn-insights-donut{width:112px;height:112px}}

 /* MECHNAR unified violet skin — applied to every Insights surface and control. */
 .mn-insights{
  --mi-bg:#0b0911;--mi-panel:#171121;--mi-panel-raised:#211831;
  --mi-line:#59416f;--mi-text:#eee7fa;--mi-muted:#bdaacb;
  --mi-accent:#b58ae8;--mi-accent-strong:#c49af2;
  color:var(--mi-text)!important;background:transparent!important;
 }
 .mn-insights :is(h1,h2,h3,strong){color:#f2eaff!important}
 .mn-insights-kicker{color:#c49af2!important}
 .mn-insights-sub,.mn-insights-muted,.mn-insights-kpi span,.mn-insights-kpi small,
 .mn-insights-donut-center span,.mn-insights-legend div,.mn-insights-heat-cell span,
 .mn-insights-table th,.mn-insights-status{color:#bdaacb!important}
 .mn-insights :is(.mn-insights-controls select,.mn-insights-controls button,
 .mn-insights-retry){
  color:#eee7fa!important;background:linear-gradient(145deg,#211831,#15101e)!important;
  border:1px solid #765b98!important;border-radius:7px!important;
 }
 .mn-insights :is(.mn-insights-controls select,.mn-insights-controls button,
 .mn-insights-retry):hover,:is(.mn-insights-controls select,.mn-insights-controls button,
 .mn-insights-retry):focus-visible{
  color:#fff!important;background:#493264!important;border-color:#c49af2!important;
 }
 .mn-insights-grid{gap:12px!important}
 .mn-insights-kpi,.mn-insights-panel,.mn-insights-status,.mn-insights-heat-cell{
  color:#eee7fa!important;
  background:linear-gradient(145deg,#1b1529,#100c18)!important;
  border:1px solid #59416f!important;border-radius:10px!important;
  box-shadow:inset 0 1px 0 #ffffff08,0 8px 24px #00000018!important;
 }
 .mn-insights-kpi{position:relative;overflow:hidden}
 .mn-insights-kpi:before{
  content:"";position:absolute;inset:0 auto 0 0;width:2px;
  background:linear-gradient(180deg,#c49af2,#76509c)!important;
 }
 .mn-insights-kpi strong{color:#f2eaff!important}
 .mn-insights-panel h2{color:#f2eaff!important}
 .mn-insights-donut{
  background:conic-gradient(#c49af2 0deg,#c49af2 0deg,#59416f 0deg 360deg)!important;
  box-shadow:0 0 24px #9b70d422!important;
 }
 .mn-insights-donut:after{background:#171121!important}
 .mn-insights-bar{background:#382a49!important}
 .mn-insights-bar i{background:linear-gradient(90deg,#76509c,#c49af2)!important}
 .mn-insights-dot{box-shadow:0 0 10px #b58ae844!important}
 .mn-insights-table{color:#eee7fa!important}
 .mn-insights-table th,.mn-insights-table td{border-bottom-color:#49345c!important}
 .mn-insights-table thead{background:#211831!important}
 .mn-insights-table tbody tr:hover{background:#49326455!important}
 .mn-insights-heat-cell{background:linear-gradient(145deg,#211831,#171121)!important}
 .mn-insights-data-note{
  display:grid;gap:6px;padding:13px 15px;margin:0 0 14px;
  border:1px solid #765b98;border-radius:9px;
  background:linear-gradient(120deg,#302141,#171121)!important;color:#eee7fa!important;
 }
 .mn-insights-data-note strong{color:#f2eaff!important}
 .mn-insights-data-note span{color:#cbbbd9!important;font-size:12px;line-height:1.55}
 .mn-insights-error{color:#d9b9f3!important}
 .mn-insights :is(button,select,input,textarea):focus-visible{
  outline:2px solid #c49af2!important;outline-offset:2px!important;
  box-shadow:0 0 0 3px #9b70d433!important;
 }
 @media(prefers-reduced-motion:no-preference){
  .mn-insights-kpi,.mn-insights-panel,.mn-insights-heat-cell{
   transition:border-color .18s ease,transform .18s ease,box-shadow .18s ease;
  }
  .mn-insights-kpi:hover,.mn-insights-panel:hover,.mn-insights-heat-cell:hover{
   border-color:#765b98!important;box-shadow:0 12px 28px #00000028,0 0 18px #9b70d414!important;
  }
 }

 .mn-insights .mn-insights-data-note{padding:7px 10px;margin:0;font-size:10px}.mn-insights .mn-insights-data-note span{font-size:10px}
 .mn-insights .mn-insights-kpi span{font-size:10px}.mn-insights .mn-insights-kpi small{font-size:9px}
 .mn-insights .mn-insights-heat-cell strong{font-size:10px}.mn-insights .mn-insights-heat-cell span{font-size:9px}
 .mn-insights .mn-insights-status{padding:12px;font-size:11px}
 .mn-insights .mn-insights-periods button{min-height:30px;padding:5px 10px;border:1px solid #59416f;border-radius:6px;background:#171121;color:#cdbbe0;cursor:pointer}
 .mn-insights .mn-insights-periods button[aria-pressed="true"]{background:#493264!important;border-color:#c49af2!important;color:#fff!important}
 @media(max-height:760px) and (min-width:901px){.mn-insights{height:calc(100dvh - 150px);min-height:480px;gap:7px}.mn-insights-kpi{padding:7px 11px}.mn-insights-chart{height:clamp(105px,15vh,145px)}.mn-insights-donut{width:clamp(100px,11vh,125px);height:clamp(100px,11vh,125px)}.mn-insights-table th,.mn-insights-table td{padding:4px 7px}}

 /* Operations Command Deck — visual system matched to supplied reference */
 .mn-insights{--mi-bg:#0d142b;--mi-panel:#111d3a;--mi-line:#35476f;--mi-muted:#9aabc9;--mi-text:#edf3ff;--mi-teal:#55d0c5;--mi-amber:#f2b64d;color:var(--mi-text)!important;background:transparent!important;width:100%;max-width:none;height:auto;min-height:0;max-height:none;margin:0;padding:4px 2px 18px;display:flex;flex-direction:column;gap:18px;overflow:visible!important}
 .mn-insights-head{align-items:flex-start;margin:0;gap:20px}.mn-insights-kicker{color:#9fb4e0!important;font-size:9px;letter-spacing:.2em}.mn-insights-head h1{font-size:30px;font-weight:760;letter-spacing:-.035em;color:#f2f6ff!important}.mn-insights-sub{font-size:12px;color:#9eafd0!important}
 .mn-insights-controls button{background:transparent!important;border:0!important;color:#899bbd!important;border-radius:4px!important;min-height:28px;padding:4px 8px!important;font-size:10px;letter-spacing:.1em}.mn-insights-controls button[aria-pressed=true]{color:#f3f6ff!important;text-decoration:underline;text-underline-offset:5px}
 .mn-insights-section-label{font-size:9px!important;letter-spacing:.18em;color:#91a5cc!important;margin:0 0 8px!important;font-weight:750}
 .mn-insights-command-top{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(320px,.85fr);gap:22px;min-height:190px}
 .mn-insights-command-panel{min-width:0;min-height:0;background:transparent!important;border:0!important;border-radius:0!important;padding:0!important;box-shadow:none!important;color:#edf3ff}
 .mn-insights-compliance{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start}
 .mn-insights-compliance-value{font-size:32px;font-weight:800;color:var(--mi-amber);line-height:1.1;margin:0 0 8px}
 .mn-insights-compliance-value strong{color:var(--mi-amber)!important}
 .mn-insights-compliance-bar{display:flex;gap:4px;width:min(100%,390px);height:10px;margin:0 0 8px}
 .mn-insights-compliance-bar span{display:block;background:var(--mi-teal);border-radius:2px;min-width:0}
 .mn-insights-command-note{font-size:10px;color:#9aabcd!important;margin:6px 0 12px;line-height:1.45}
 .mn-insights-operation-marks{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:7px;max-width:430px;margin:8px 0 10px}
 .mn-insights-operation-mark{aspect-ratio:1;border-radius:50%;display:block;border:2px solid #7182ae;position:relative;min-width:0}
 .mn-insights-operation-mark:before,.mn-insights-operation-mark:after{content:"";position:absolute;width:55%;height:2px;left:22%;top:calc(50% - 1px);background:currentColor;transform:rotate(45deg)}
 .mn-insights-operation-mark:after{transform:rotate(-45deg)}
 .mn-insights-operation-mark.is-missed{border-color:var(--mi-amber);color:var(--mi-amber)}
 .mn-insights-operation-mark.is-complete{border-color:var(--mi-teal);color:var(--mi-teal)}
 .mn-insights-operation-mark.is-other{border-color:#8291b4;color:#8291b4}
 .mn-insights-operation-mark.is-complete:before,.mn-insights-operation-mark.is-complete:after{width:28%;left:34%;height:2px;transform:rotate(45deg)}
 .mn-insights-operation-mark.is-complete:after{width:48%;left:42%;top:43%;transform:rotate(-48deg)}
 .mn-insights-operation-legend{display:flex;flex-wrap:wrap;gap:16px;font-size:10px;color:#c4d0e7}.mn-insights-operation-legend>span{display:flex;align-items:center;gap:5px}.mn-insights-legend-dot{display:inline-block;width:10px;height:10px;border-radius:50%;border:2px solid}
 .mn-insights-legend-dot.is-complete{border-color:var(--mi-teal)}.mn-insights-legend-dot.is-missed{border-color:var(--mi-amber)}.mn-insights-legend-dot.is-other{border-color:#8797ba}
 .mn-insights-trend{padding-left:12px!important}.mn-insights-chart{height:160px;max-height:160px;color:#8799bc}.mn-insights-trend .mn-insights-status{background:transparent;border:0;padding:8px;color:#9aabcd}
 .mn-insights-command-middle{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(320px,.95fr);gap:24px;align-items:start}
 .mn-insights-heat{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 .mn-insights-heat-cell{min-height:120px;text-align:left;padding:14px!important;border:1px solid #3b4e78!important;border-radius:12px!important;background:linear-gradient(145deg,#142344,#101a35)!important;box-shadow:inset 0 1px 0 #ffffff0a,0 8px 18px #0003!important;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between}
 .mn-insights-heat-cell strong{font-size:14px!important;color:#f1f5ff!important}.mn-insights-heat-cell span{font-size:10px!important;color:#9fb2d4!important}.mn-insights-heat-cell small{color:#d1ddf2!important;font-size:10px!important}
 .mn-insights-staff{padding-left:10px!important}.mn-insights-staff .mn-insights-table{margin-top:10px}.mn-insights-table th,.mn-insights-table td{padding:8px 6px;border-bottom:1px solid #2b3b60!important;font-size:10px;color:#dce6f8}
 .mn-insights-operations{border-top:1px solid #29385c!important;padding-top:14px!important}
 .mn-insights-drill-cards{grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}
 .mn-insights-drill-card{min-height:84px;justify-content:center;align-items:center;text-align:center;gap:5px;padding:10px 6px!important;border:0!important;border-radius:0!important;background:transparent!important;color:#e7eefc;cursor:pointer;transition:transform .18s ease,filter .18s ease}
 .mn-insights-drill-card:before{content:"";width:38px;height:38px;border:2px solid #7183b2;clip-path:polygon(25% 0,75% 0,100% 25%,100% 75%,75% 100%,25% 100%,0 75%,0 25%);position:absolute}
 .mn-insights-drill-card strong{position:relative;font-size:17px;color:#edf3ff!important}.mn-insights-drill-card span{position:relative;font-size:10px;color:#c1cee5}.mn-insights-drill-card:hover{transform:translateY(-3px);filter:brightness(1.2)}
 .mn-insights-foot{font-size:9px;color:#8498bd!important;letter-spacing:.12em}
 .mn-insights-data-note{background:#172341!important;border-color:#455a87!important}
 @media(max-width:850px){.mn-insights-command-top,.mn-insights-command-middle{grid-template-columns:1fr}.mn-insights-staff{padding-left:0!important}.mn-insights-drill-cards{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @media(max-width:520px){.mn-insights-head{flex-wrap:wrap}.mn-insights-operation-marks{grid-template-columns:repeat(6,minmax(0,1fr))}.mn-insights-drill-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.mn-insights-heat{grid-template-columns:1fr}}
 `;document.head.appendChild(s);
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
   if(!operations.length)opsMarks.appendChild($("p","mn-insights-command-note","No operation records in this period."));
   const opLegend=$("div","mn-insights-operation-legend");
   [["is-complete","Completed "+fmt(done)],["is-missed","Missed "+fmt(missed)],["is-other","Other "+fmt(pending)]].forEach(([cls,label])=>{const item=$("span","");item.append($("i","mn-insights-legend-dot "+cls),document.createTextNode(label));opLegend.appendChild(item);});
   compliancePanel.append(opsLabel,opsMarks,opLegend);
   const trendPanel=$("section","mn-insights-command-panel mn-insights-trend");trendPanel.append($("p","mn-insights-section-label","COMPLIANCE OVER TIME"));
   const chart=$("div","");const trendInterval=Number(range.value)>=90?"weekly":"daily";chart.innerHTML=svgLine(groupTrend(trend,trendInterval));trendPanel.append(chart);
   const trendCaption=$("p","mn-insights-command-note",total?"Compliance trend across the selected reporting period.":"Flatline. Nothing completed in this period.");trendPanel.appendChild(trendCaption);
   commandTop.append(compliancePanel,trendPanel);
   const dataNote=$("div","mn-insights-data-note");
   if(total===0){dataNote.append($("strong","","No operations found in this reporting period"),$("span","","There are no operations assigned to your team within the selected dates. Try 90 days, or check that operations are assigned to your team, its locations or zones. MECHNAR will not generate placeholder figures."));}
   const staffPanel=$("section","mn-insights-command-panel mn-insights-staff");
   staffPanel.append($("p","mn-insights-section-label","STAFF PERFORMANCE RANKING"),$("p","mn-insights-command-note",staff.length?"Team ranking based on recorded completion.":"No completed work, so nobody is ranked yet."));
   const table=$("table","mn-insights-table"),thead=$("thead",""),tr=$("tr","");["Staff","Completed / Total","Compliance"].forEach(x=>tr.appendChild($("th","",x)));thead.appendChild(tr);table.appendChild(thead);
   const tbody=$("tbody","");staff.forEach(person=>{const row=$("tr","");row.append($("td","",person.name||"Staff"),$("td","",fmt(person.completed)+" / "+fmt(person.total_tasks)),$("td","",pct(person.compliance_pct)));tbody.appendChild(row);});if(!staff.length){const row=$("tr","");const cell=$("td","","No staff performance records are available for this period.");cell.colSpan=3;row.appendChild(cell);tbody.appendChild(row);}table.appendChild(tbody);staffPanel.appendChild(table);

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
   drillDefs.forEach(([title,count,desc,rows,kind])=>{const card=$("button","mn-insights-drill-card");card.type="button";card.append($("strong","",""+fmt(count)),$("span","",title));card.title=desc;card.addEventListener("click",()=>showRecords(title,rows,kind));commandCards.appendChild(card);});
   lower.appendChild(commandCards);
   const foot=$("p","mn-insights-muted mn-insights-foot","DATA SCOPE · "+(Array.isArray(data.teams)&&data.teams.length?data.teams.join(", "):"your assigned team")+" · "+range.value+" DAYS · VERIFIED RECORDS");
   page.replaceChildren(head,commandTop,middle,lower,...(total===0?[dataNote]:[]),foot);
  }catch(error){if(token!==request)return;status.className="mn-insights-status mn-insights-error";status.replaceChildren($("strong","","Insights could not be loaded"),$("span","",(error?.message||"The server could not return your team records.")+((error?.status===401||error?.status===403)?" Check that you are signed in with an active Supervisor account assigned to one active team.":" Check the backend terminal for the matching request error.")));const retry=$("button","mn-insights-retry","Try again");retry.type="button";retry.addEventListener("click",load);status.appendChild(retry);}
 }
 refresh.addEventListener("click",load);await load();
}
window.MechnarSupervisorInsights=Object.freeze({render});
})();