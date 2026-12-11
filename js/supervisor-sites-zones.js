(function () {
"use strict";
const API=window.CleanTrackApi;
const $=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
const button=(label,cls,fn)=>{const b=$("button",cls,label);b.type="button";b.addEventListener("click",fn);return b;};
const rows=(r,k)=>Array.isArray(r)?r:Array.isArray(r?.[k])?r[k]:[];
const val=(v,fallback="—")=>v===null||v===undefined||v===""?fallback:String(v);
const done=new Set(["completed","complete","approved","done","closed","cancelled","canceled"]);
let host,sites=[],zones=[],operations=[],selectedSite=null,selectedZone=null,map=null,mapLayer=null,mapSearchLayer=null,search="",status="all",busy=false;
const css=`
.msz{max-width:1480px;margin:0 auto;color:var(--text,var(--text-primary,#eee));}
.msz *{box-sizing:border-box}.msz-head{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;flex-wrap:wrap;margin-bottom:22px}
.msz-kicker{font-size:10px;letter-spacing:.17em;font-weight:700;color:var(--muted,#999);margin:0 0 7px}
.msz h1{font-size:clamp(26px,3vw,34px);margin:0 0 7px}.msz-intro{max-width:760px;color:var(--muted,#999);font-size:13px;line-height:1.6;margin:0}
.msz-tools,.msz-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.msz-btn{border:1px solid var(--border,#41414a);background:transparent;color:inherit;border-radius:8px;padding:9px 12px;font-size:12px;cursor:pointer}
.msz-btn:hover{border-color:#8b63d9}.msz-btn:disabled{opacity:.55;cursor:wait}.msz-primary{background:#7044b8;border-color:#7044b8;color:white}
.msz-input,.msz-select,.msz-textarea{background:var(--surface,#17171d);border:1px solid var(--border,#41414a);border-radius:8px;color:inherit;padding:10px 11px;font:inherit;font-size:12px;min-width:0}
.msz-toolbar{display:flex;gap:9px;flex-wrap:wrap;margin:18px 0 14px}.msz-toolbar .msz-input{flex:1;min-width:220px}
.msz-notice{min-height:20px;font-size:12px;color:var(--muted,#999);margin:8px 0}.msz-notice.error{color:#e58b8b}.msz-notice.success{color:#6ac6a0}
.msz-metrics{display:flex;gap:30px;flex-wrap:wrap;border-top:1px solid var(--border,#383840);border-bottom:1px solid var(--border,#383840);padding:13px 4px;margin:14px 0 22px}
.msz-metrics-row{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:14px 0 22px}.msz-metrics-row .msz-metrics{flex:1;margin:0}.msz-open-sites-panel{flex:0 0 auto;white-space:nowrap}.msz-modal-body>.msz-sites-workspace{margin:0;width:100%}
.msz-metric{min-width:120px}.msz-metric strong{display:block;font-size:23px;font-weight:650}.msz-metric span{font-size:11px;color:var(--muted,#999)}
.msz-map-panel[hidden]{display:none!important}.msz-map-panel{position:fixed;inset:4vh 4vw;z-index:10040;border:1px solid var(--border,#383840);border-radius:12px;margin:0;overflow:auto;background:var(--surface,#17171d);box-shadow:0 24px 90px #000b}.msz-map-panel .msz-map{height:min(62vh,680px)}.msz-map-panel .msz-map-head{position:sticky;top:0;z-index:5;background:var(--surface,#17171d)}.msz-map-head{padding:14px 16px;display:flex;justify-content:space-between;gap:12px;align-items:center}.msz-map-chip{margin-left:auto}.msz-map-close{flex:0 0 auto;margin-left:12px}.msz-map-head strong{font-size:15px}.msz-map-head p{margin:5px 0 0;font-size:12px;color:var(--muted,#999);line-height:1.5}.msz-map-chip{font-size:10px;color:var(--muted,#999);border:1px solid var(--border,#41414a);border-radius:20px;padding:5px 9px;white-space:nowrap}.msz-map-search{display:flex;gap:8px;padding:0 14px 10px}.msz-map-search input{flex:1}.msz-map{display:block;width:100%;height:560px;border:0;background:#dce3e8;position:relative;z-index:0;touch-action:pan-x pan-y}.msz-map .leaflet-tile-pane{filter:grayscale(1) invert(1) brightness(.43) contrast(1.2)}.msz-map{background:#08080b}.msz-map-notice{font-size:11px;color:var(--muted,#999);padding:0 14px 9px}.msz-map-notice.is-error{color:#e58b8b}.msz-map-results{display:grid;gap:7px;padding:0 14px 10px}.msz-map-result{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px;border:1px solid var(--border,#383840);border-radius:8px}.msz-map-result-copy{display:grid;gap:3px;min-width:0}.msz-map-result-copy strong{font-size:12px}.msz-map-result-copy span,.msz-map-result-copy small{font-size:10px;color:var(--muted,#999);overflow-wrap:anywhere}.msz-map-picked{font-size:11px;color:#6ac6a0;padding:0 14px 10px}.msz-map-footer{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;border-top:1px solid var(--border,#383840)}.msz-map-footer p{margin:0;font-size:10px;color:var(--muted,#999)}
.msz-overview{display:grid;grid-template-columns:1.1fr .9fr;gap:22px;margin:16px 0 24px;align-items:stretch}
.msz-sites-workspace{padding:18px 20px 20px}.msz-sites-workspace>.msz-overview{margin:0 0 22px}.msz-sites-workspace>.msz-overview .msz-overview-main{background:rgba(255,255,255,.018)}.msz-sites-workspace>h2{margin-top:0}
.msz-overview-main{padding:18px 20px;border:1px solid var(--border,#383840);border-radius:12px;background:linear-gradient(135deg,rgba(112,68,184,.13),rgba(112,68,184,.025) 62%,transparent)}
.msz-overview-main strong{display:block;font-size:19px;margin-bottom:6px}.msz-overview-main p{font-size:12px;color:var(--muted,#999);line-height:1.65;margin:0}
.msz-overview-aside{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:var(--border,#383840);border:1px solid var(--border,#383840);border-radius:12px;overflow:hidden}
.msz-overview-stat{background:var(--surface,#17171d);padding:15px}.msz-overview-stat strong{display:block;font-size:21px}.msz-overview-stat span{font-size:10px;color:var(--muted,#999);letter-spacing:.04em}
.msz-columns{display:grid;grid-template-columns:minmax(270px,.82fr) minmax(0,1.45fr);gap:28px;align-items:start}
.msz-section{border:1px solid var(--border,#383840);border-radius:12px;padding:16px 18px;background:rgba(255,255,255,.012)}
.msz-section h2{display:flex;align-items:center;justify-content:space-between;gap:10px}
.msz-site{padding:15px 10px;border-radius:8px;border:1px solid transparent;margin:3px 0}
.msz-site.active{border-color:rgba(139,99,217,.48);background:rgba(112,68,184,.12)}
.msz-site:focus-visible,.msz-btn:focus-visible{outline:2px solid #9b78df;outline-offset:2px}
.msz-zone-row{padding:15px 4px}.msz-zone-row:hover{background:rgba(112,68,184,.045)}
.msz-detail-empty{min-height:240px;display:grid;align-content:center;justify-items:center;text-align:center;padding:26px}
.msz-detail-empty strong{font-size:15px;margin:8px 0}.msz-detail-empty p{max-width:420px;color:var(--muted,#999);font-size:12px;line-height:1.6;margin:0}
.msz-section-sub{font-size:11px;color:var(--muted,#999);line-height:1.55;margin:-5px 0 13px}
@media(max-width:850px){.msz-columns{grid-template-columns:1fr}.msz-overview{grid-template-columns:1fr}.msz-map{height:420px}}
.msz-section{border-top:1px solid var(--border,#383840);padding-top:13px;min-width:0;width:100%}.msz-section h2{font-size:16px;margin:0 0 11px}
.msz-directory{display:grid}.msz-site{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 8px;border-bottom:1px solid var(--border,#303039);cursor:pointer}
.msz-site:hover,.msz-site.active{background:rgba(130,91,204,.08)}.msz-site h3{font-size:14px;margin:0 0 5px}.msz-site p{font-size:11px;color:var(--muted,#999);margin:0;line-height:1.5}
.msz-site-meta{text-align:right;white-space:nowrap;font-size:11px;color:var(--muted,#999)}.msz-status{display:inline-block;border:1px solid var(--border,#45454d);border-radius:20px;padding:3px 8px;font-size:10px}
.msz-zone-row{padding:13px 2px;border-bottom:1px solid var(--border,#303039)}.msz-zone-title{display:flex;justify-content:space-between;align-items:center;gap:8px}.msz-zone-title strong{font-size:13px}.msz-zone-row p{font-size:11px;color:var(--muted,#999);line-height:1.5;margin:6px 0}
.msz-empty{font-size:12px;color:var(--muted,#999);line-height:1.6;padding:16px 2px}.msz-detail{min-height:170px}.msz-detail h3{font-size:14px;margin:17px 0 8px}.msz-kv{display:grid;grid-template-columns:125px 1fr;gap:10px;padding:9px 0;border-bottom:1px solid var(--border,#303039)}.msz-kv span:first-child{font-size:11px;color:var(--muted,#999)}.msz-kv span:last-child{font-size:12px;overflow-wrap:anywhere}
.msz-table-wrap{overflow:auto;margin-top:8px}.msz-table{width:100%;border-collapse:collapse;font-size:11px}.msz-table th,.msz-table td{text-align:left;padding:9px 8px;border-bottom:1px solid var(--border,#34343d);vertical-align:top}.msz-table th{color:var(--muted,#999);font-weight:600}
.msz-modal-bg{position:fixed;inset:0;z-index:10050;display:grid;place-items:center;padding:clamp(12px,3vw,34px);overflow:hidden;background:radial-gradient(ellipse at 50% 48%,rgba(99,48,172,.24),transparent 58%),rgba(3,3,13,.78);backdrop-filter:blur(11px) saturate(1.15);animation:mszHoloBackdrop .24s ease-out both}
.msz-modal-bg:before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.22;background-image:linear-gradient(rgba(164,125,255,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(164,125,255,.08) 1px,transparent 1px);background-size:54px 54px;mask-image:radial-gradient(ellipse at center,#000 12%,transparent 78%)}
.msz-modal{position:relative;isolation:isolate;display:flex;flex-direction:column;width:min(980px,94vw);max-height:min(88vh,920px);min-height:180px;overflow:hidden;border:1px solid rgba(180,139,255,.82);border-radius:7px;background:linear-gradient(145deg,rgba(31,20,61,.985),rgba(13,10,34,.99) 48%,rgba(8,9,27,.99));box-shadow:0 0 0 1px rgba(130,78,230,.3),0 0 20px rgba(161,91,255,.55),0 0 58px rgba(126,54,220,.38),0 34px 110px rgba(0,0,0,.72);animation:mszHoloPanel .48s cubic-bezier(.16,.82,.2,1) both}
.msz-modal:before{content:"";position:absolute;inset:7px;z-index:0;pointer-events:none;border:1px solid rgba(176,132,255,.27);clip-path:polygon(0 0,12% 0,12% 1px,88% 1px,88% 0,100% 0,100% 13%,calc(100% - 1px) 13%,calc(100% - 1px) 87%,100% 87%,100% 100%,88% 100%,88% calc(100% - 1px),12% calc(100% - 1px),12% 100%,0 100%,0 87%,1px 87%,1px 13%,0 13%);box-shadow:inset 0 0 26px rgba(140,77,255,.08)}
.msz-modal:after{content:"";position:absolute;z-index:0;pointer-events:none;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,transparent 2%,#8e55ec 18%,#e1c3ff 50%,#8e55ec 82%,transparent 98%);box-shadow:0 0 14px #a96aff}
.msz-modal-head{position:relative;z-index:1;flex:none;display:flex;justify-content:space-between;align-items:center;gap:18px;min-height:66px;padding:17px 24px 15px 27px;border-bottom:1px solid rgba(171,132,239,.3);background:linear-gradient(90deg,rgba(92,51,151,.23),rgba(31,20,65,.12) 45%,rgba(92,51,151,.18));}
.msz-modal-head:before{content:"MECHNAR  /  SUPERVISOR INTERFACE";display:block;position:absolute;left:27px;top:7px;color:rgba(193,164,255,.62);font-size:8px;font-weight:800;letter-spacing:.2em;pointer-events:none}
.msz-modal-head h2{font-size:clamp(15px,1.4vw,19px);font-weight:750;letter-spacing:.035em;color:#f1eaff;text-shadow:0 0 16px rgba(190,145,255,.42);margin:5px 0 0;line-height:1.3}
.msz-modal-head h2:before{content:"";display:inline-block;width:5px;height:17px;margin-right:11px;vertical-align:-3px;background:linear-gradient(180deg,#e5caff,#8d4df1);box-shadow:0 0 12px #b16cff}
.msz-modal-body{position:relative;isolation:isolate;min-height:0;overflow:auto;padding:clamp(19px,2.6vw,31px);color:#f0eaff;background:radial-gradient(ellipse at 50% 0%,rgba(112,65,184,.28),transparent 48%),linear-gradient(180deg,rgba(24,15,51,.98),rgba(9,10,31,.99));scrollbar-color:rgba(169,123,239,.55) rgba(13,10,31,.5);scrollbar-width:thin}
.msz-modal-body:before{content:"";position:absolute;z-index:-1;inset:0;pointer-events:none;opacity:.25;background-image:linear-gradient(rgba(178,144,245,.12) 1px,transparent 1px),linear-gradient(90deg,rgba(178,144,245,.12) 1px,transparent 1px),radial-gradient(ellipse at 50% 30%,rgba(132,75,221,.16),transparent 70%);background-size:42px 42px,42px 42px,auto}
.msz-modal-body:after{content:"";position:absolute;z-index:0;pointer-events:none;left:0;right:0;top:-35%;height:24%;opacity:.28;background:linear-gradient(180deg,transparent,rgba(190,142,255,.13),transparent);animation:mszHoloScan 7s linear infinite}
.msz-modal-body>*{position:relative;z-index:1}
.msz-modal-body .msz-intro,.msz-modal-body .msz-muted{color:#c2b4df}
.msz-modal-body .msz-kv{border:1px solid rgba(173,132,239,.34);background:linear-gradient(110deg,rgba(89,57,139,.24),rgba(20,17,48,.72));box-shadow:inset 0 0 22px rgba(150,99,224,.07),0 5px 18px rgba(0,0,0,.15)}
.msz-modal-body .msz-kv span:first-child{color:#b6a5d5}
.msz-modal-body .msz-kv span:last-child{color:#fff5ff;text-shadow:0 0 12px rgba(188,145,255,.18)}
.msz-modal-body .msz-table{border-color:rgba(173,132,239,.3);background:rgba(9,10,32,.68)}
.msz-modal-body .msz-table th{background:linear-gradient(90deg,rgba(116,69,178,.4),rgba(62,42,105,.32));color:#eadcff;border-color:rgba(173,132,239,.3);text-transform:uppercase;letter-spacing:.1em}
.msz-modal-body .msz-table td{border-color:rgba(165,128,220,.22);color:#eee7fa}
.msz-modal-body .msz-table tbody tr{background:rgba(30,22,59,.42);transition:background .18s}
.msz-modal-body .msz-table tbody tr:hover{background:rgba(111,67,170,.24)}
.msz-modal-body .msz-form{gap:14px}
.msz-modal-body .msz-field{color:#cbbbe5}
.msz-modal-body input:not([type=checkbox]):not([type=radio]),.msz-modal-body select,.msz-modal-body textarea{background:linear-gradient(145deg,rgba(35,26,69,.96),rgba(13,14,39,.98));border:1px solid rgba(165,126,231,.42);color:#f4edff;box-shadow:inset 0 0 16px rgba(131,82,194,.08)}
.msz-modal-body input:focus,.msz-modal-body select:focus,.msz-modal-body textarea:focus{outline:1px solid rgba(203,166,255,.8);border-color:#bd91ff;box-shadow:0 0 0 3px rgba(149,91,222,.16),0 0 18px rgba(156,91,232,.15)}
.msz-modal-body .msz-btn{border-color:rgba(185,147,242,.5);background:linear-gradient(135deg,rgba(103,69,153,.42),rgba(41,29,76,.72));color:#f2eaff;transition:transform .18s,border-color .18s,background .18s,box-shadow .18s}
.msz-modal-body .msz-btn:hover{transform:translateY(-1px);border-color:#d0adff;background:linear-gradient(135deg,rgba(143,88,211,.55),rgba(69,43,113,.8));box-shadow:0 0 18px rgba(155,93,235,.28)}
.msz-modal-body .msz-primary{background:linear-gradient(135deg,#9a62e9,#6134a5);border-color:#d1adff;color:#fff;box-shadow:0 0 18px rgba(143,82,220,.24)}
.msz-modal-body .msz-empty{color:#c5b5df}
.msz-holo-side{position:absolute;z-index:1;top:13%;bottom:13%;width:5px;pointer-events:none;border-radius:8px;background:linear-gradient(180deg,transparent 0%,#a95cff 13%,#e0baff 50%,#a95cff 87%,transparent 100%);box-shadow:0 0 8px #a95cff,0 0 20px rgba(173,91,255,.95),0 0 42px rgba(139,57,235,.7);opacity:.88;animation:mszHoloSidePulse 2.8s ease-in-out infinite}
.msz-holo-side-left{left:0}.msz-holo-side-right{right:0;animation-delay:1.4s}
@keyframes mszHoloSidePulse{0%,100%{opacity:.55;filter:brightness(.85);transform:scaleY(.96)}50%{opacity:1;filter:brightness(1.5);transform:scaleY(1)}}
@keyframes mszHoloScan{0%{transform:translateY(0)}100%{transform:translateY(620%)}}
@keyframes mszHoloBackdrop{from{opacity:0}to{opacity:1}}
@keyframes mszHoloPanel{0%{opacity:0;transform:perspective(1200px) translateY(18px) scale(.965);filter:brightness(1.5)}65%{opacity:1;transform:perspective(1200px) translateY(-2px) scale(1.005);filter:brightness(1.12)}100%{opacity:1;transform:perspective(1200px) translateY(0) scale(1);filter:brightness(1)}}
@media(max-width:650px){.msz-modal-bg{padding:9px}.msz-modal{width:100%;max-height:92vh}.msz-modal-head{min-height:60px;padding:18px 15px 12px}.msz-modal-head:before{left:15px;font-size:7px}.msz-modal-body{padding:15px}.msz-modal:before{inset:4px}.msz-holo-side{width:3px;top:17%;bottom:17%}}
@media(prefers-reduced-motion:reduce){.msz-modal-bg,.msz-modal,.msz-holo-side,.msz-modal-body:after{animation:none}.msz-close,.msz-modal-body .msz-btn{transition:none}}
.msz-form{display:grid;grid-template-columns:1fr 1fr;gap:12px}.msz-field{display:grid;gap:6px;font-size:11px;color:var(--muted,#999)}.msz-field.full{grid-column:1/-1}.msz-field input,.msz-field select,.msz-field textarea{width:100%}.msz-form-actions{grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px}
.msz-qr{width:220px;height:220px;background:#fff;margin:12px auto;padding:10px;display:grid;place-items:center}.msz-qr canvas,.msz-qr img{max-width:100%;max-height:100%}
.msz-event{padding:10px 0;border-bottom:1px solid var(--border,#333)}.msz-event strong{font-size:12px}.msz-event small,.msz-event p{display:block;color:var(--muted,#999);font-size:11px;margin:5px 0;overflow-wrap:anywhere}
.msz-map-link{font-size:12px;color:inherit;display:inline-block;margin-top:9px}
@media(max-width:850px){.msz-columns{grid-template-columns:1fr}.msz-map{height:420px}}
@media(max-width:560px){.msz-form{grid-template-columns:1fr}.msz-field.full,.msz-form-actions{grid-column:auto}.msz-map-search{flex-wrap:wrap}.msz-map-search input{min-width:100%}.msz-map{height:340px}.msz-map-head{align-items:flex-start;flex-direction:column}.msz-map-footer{align-items:flex-start;flex-direction:column}.msz-site{align-items:flex-start}.msz-site-meta{white-space:normal}}

/* Unified site card: details and its zones live together in one directory entry. */
.msz-site-card{padding:17px 0 15px;border-bottom:1px solid var(--border,#303039);min-width:0}
.msz-site-card-top{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
.msz-site-card-copy{min-width:0}.msz-site-card-copy h3{font-size:15px;margin:0 0 6px}
.msz-site-card-copy p{font-size:11px;color:var(--muted,#999);line-height:1.55;margin:3px 0;overflow-wrap:anywhere}
.msz-site-meta{flex:0 0 auto;text-align:right;white-space:normal}
.msz-site-actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 14px}
.msz-site-zones{margin-top:4px;padding:12px 14px;border:1px solid var(--border,#383840);border-radius:9px;background:rgba(255,255,255,.018)}
.msz-site-zones-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:4px}
.msz-site-zones-head h4{font-size:12px;font-weight:700;margin:0}
.msz-site-zone-count{font-size:10px;color:var(--muted,#999)}
.msz-site-zones .msz-empty{padding:9px 0 2px}
.msz-site-zones .msz-zone-row:last-child{border-bottom:0}
@media(max-width:560px){.msz-site-card-top{flex-direction:column}.msz-site-meta{text-align:left}.msz-site-actions{margin-top:10px}}

.msz-overview-stat{border:0;text-align:left;cursor:pointer;transition:background .18s ease}
.msz-overview-stat:hover,.msz-overview-stat:focus-visible{background:rgba(255,255,255,.055);outline:1px solid var(--border,#48434f);outline-offset:-1px}


/* Interactive procedural facility model */
.msz3d-panel{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(245px,.7fr);gap:12px;margin:16px 0 22px;padding:12px;border:1px solid var(--border,#34445b);border-radius:13px;background:linear-gradient(145deg,rgba(18,28,46,.96),rgba(9,15,27,.98));}
.msz3d-shell{display:contents}.msz3d-stage{position:relative;min-width:0;min-height:430px;overflow:hidden;border:1px solid rgba(115,139,177,.25);border-radius:11px;background:radial-gradient(ellipse at 50% 45%,#1c2a42 0%,#0c1525 58%,#080e19 100%);touch-action:pan-y;}
.msz3d-stage canvas{display:block;width:100%;height:430px;cursor:grab;touch-action:pan-y}.msz3d-stage canvas:active{cursor:grabbing}
.msz3d-overlay{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(5,10,20,.18),transparent 35%,rgba(5,10,20,.12));}
.msz3d-title{position:absolute;top:16px;left:17px;z-index:2;pointer-events:none;color:#f0f4ff;font-size:16px;font-weight:750;letter-spacing:.01em;text-shadow:0 2px 12px #000}
.msz3d-caption{position:absolute;top:41px;left:17px;z-index:2;max-width:70%;font-size:10px;color:#aab9d0;pointer-events:none}
.msz3d-mode{position:absolute;top:13px;right:13px;z-index:3;display:flex;gap:4px;padding:4px;border:1px solid #3a4960;border-radius:9px;background:rgba(8,14,25,.84)}
.msz3d-mode button{border:0;border-radius:6px;padding:7px 9px;background:transparent;color:#aab8cc;font-size:10px;cursor:pointer}
.msz3d-mode button.is-active{background:#34435d;color:#f0f4ff}
.msz3d-hint{position:absolute;bottom:13px;left:15px;color:#a7b5ca;font-size:10px;pointer-events:none}
.msz3d-badge{position:absolute;bottom:12px;right:13px;border:1px solid rgba(142,160,190,.35);border-radius:20px;padding:5px 8px;background:rgba(8,14,25,.78);color:#aebbd0;font-size:8px;letter-spacing:.1em}
.msz3d-loading{position:absolute;inset:0;display:grid;place-items:center;background:rgba(7,13,24,.88);color:#dce5f7;font-size:12px;z-index:5}
.msz3d-loading.is-error{color:#ffb7b7}.msz3d-loading[hidden]{display:none}
.msz3d-side{min-width:0;display:flex;flex-direction:column;gap:11px;padding:8px 5px 5px}
.msz3d-side-head{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;border-bottom:1px solid rgba(124,144,174,.2);padding:2px 0 11px}
.msz3d-side-head>div{display:grid;gap:5px;min-width:0}.msz3d-side-head span{font-size:9px;letter-spacing:.14em;color:#9b8bd0;font-weight:800}.msz3d-side-head strong{font-size:15px;color:#edf2fc;overflow-wrap:anywhere}.msz3d-side-head small{font-size:10px;color:#9eacc1;white-space:nowrap}
.msz3d-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.msz3d-metric{display:grid;gap:4px;padding:9px 8px;border:1px solid rgba(124,144,174,.2);border-radius:8px;background:rgba(255,255,255,.025)}
.msz3d-metric strong{font-size:19px;color:#f0f3fb}.msz3d-metric span{font-size:8px;letter-spacing:.08em;color:#9eacc1}
.msz3d-zone-list{display:grid;gap:6px;max-height:260px;overflow:auto;padding-right:3px}
.msz3d-zone-row{display:flex;align-items:center;gap:8px;width:100%;padding:9px;border:1px solid rgba(124,144,174,.2);border-radius:8px;background:rgba(255,255,255,.025);color:#edf2fc;text-align:left;cursor:pointer}
.msz3d-zone-row:hover,.msz3d-zone-row:focus-visible{border-color:#8171b5;background:rgba(129,113,181,.12);outline:none}
.msz3d-dot{width:8px;height:8px;flex:none;border-radius:50%;background:var(--zone-color)}
.msz3d-zone-copy{display:grid;gap:3px;min-width:0;flex:1}.msz3d-zone-copy strong{font-size:11px;overflow-wrap:anywhere}.msz3d-zone-copy small{font-size:9px;color:#9eacc1;line-height:1.4}
.msz3d-zone-state{font-size:8px;color:#c0c9d9;text-transform:capitalize;white-space:nowrap}
.msz3d-note,.msz3d-empty{margin:0;color:#8998ae;font-size:9px;line-height:1.55}
.msz3d-site-select{display:flex;align-items:center;gap:9px;margin:0 0 10px;flex-wrap:wrap}
.msz3d-site-select label{font-size:10px;color:var(--muted,#9aa8bc);font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.msz3d-site-select select{min-width:min(100%,280px);max-width:100%;background:var(--surface,#151f31);border:1px solid var(--border,#34445b);border-radius:8px;color:inherit;padding:8px 10px}
@media(max-width:900px){.msz3d-panel{grid-template-columns:1fr}.msz3d-stage,.msz3d-stage canvas{min-height:360px;height:360px}.msz3d-zone-list{max-height:220px}}
@media(max-width:560px){.msz3d-panel{padding:8px}.msz3d-stage,.msz3d-stage canvas{min-height:300px;height:300px}.msz3d-mode{top:auto;bottom:42px;right:9px}.msz3d-caption{max-width:60%}}
/* Supervisor Sites & Zones: 3D-first command view */
.msz-command-head{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;margin-bottom:16px;padding:2px 0 14px;border-bottom:1px solid rgba(133,151,181,.2)}
.msz-command-head .msz-intro{max-width:720px;margin:7px 0 0;color:#aab7cb;font-size:12px;line-height:1.55}
.msz-command-head h1{margin:4px 0 0;font-size:clamp(24px,2.5vw,32px);letter-spacing:-.035em}
.msz-command-head .msz-kicker{color:#a797d8;font-size:9px;font-weight:800;letter-spacing:.17em}
.msz-command-actions{display:flex;gap:7px;flex-wrap:wrap;justify-content:flex-end}
.msz-command-actions .msz-btn{white-space:nowrap}
.msz3d-hero{position:relative;margin:14px 0 16px;padding:14px;border:1px solid rgba(126,145,178,.27);border-radius:15px;background:radial-gradient(ellipse at 48% 0%,rgba(92,81,137,.18),transparent 44%),linear-gradient(145deg,#111d30,#0a1220 70%);box-shadow:0 16px 42px rgba(0,0,0,.22)}
.msz3d-hero-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 0 10px}
.msz3d-hero-heading{display:grid;gap:3px}.msz3d-hero-heading strong{font-size:14px;color:#f0f3fb}.msz3d-hero-heading span{font-size:10px;color:#93a3ba}
.msz3d-site-select{margin:0}.msz3d-site-select label{font-size:9px;letter-spacing:.12em}.msz3d-site-select select{min-width:220px;max-width:360px}
.msz3d-panel{margin:0;padding:9px;min-height:450px;grid-template-columns:minmax(0,1.85fr) minmax(240px,.72fr);background:rgba(5,10,19,.48);border-color:rgba(126,145,178,.2)}
.msz3d-stage,.msz3d-stage canvas{height:450px;min-height:450px}
.msz3d-side{padding:8px 7px}
.msz3d-hint{font-size:9px}
.msz3d-footnote{margin:9px 2px 0;color:#8191a9;font-size:9px;line-height:1.5}
.msz-command-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:12px 0}
.msz-command-stat{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:11px 13px;border:1px solid rgba(124,144,174,.2);border-radius:10px;background:linear-gradient(145deg,rgba(23,35,54,.85),rgba(12,20,33,.9))}
.msz-command-stat strong{font-size:21px;color:#f0f3fb}.msz-command-stat span{font-size:9px;color:#9baac0;letter-spacing:.06em;text-transform:uppercase;text-align:right}
.msz-management-drawer{margin:12px 0;border:1px solid rgba(124,144,174,.22);border-radius:11px;background:rgba(13,22,36,.72);overflow:hidden}
.msz-management-drawer>summary{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 15px;color:#e8edf8;font-size:12px;font-weight:750;cursor:pointer;list-style:none}
.msz-management-drawer>summary::-webkit-details-marker{display:none}
.msz-management-drawer>summary:after{content:"＋";color:#b4a4e7;font-size:16px}
.msz-management-drawer[open]>summary:after{content:"−"}
.msz-management-drawer>summary small{margin-left:auto;color:#91a0b6;font-size:10px;font-weight:500}
.msz-management-content{padding:0 14px 14px;border-top:1px solid rgba(124,144,174,.16)}
.msz-management-content .msz-toolbar{margin:12px 0}
.msz-management-content .msz-directory{margin-top:8px}
.msz-management-content .msz-zones{margin-top:10px}
.msz-management-content h2{font-size:14px;margin:12px 0}
.msz-management-content .msz-section-sub{font-size:10px}
.msz-management-content .msz-metrics-row{margin:8px 0}
@media(max-width:900px){.msz-command-head{align-items:flex-start;flex-direction:column}.msz-command-actions{justify-content:flex-start}.msz3d-panel{grid-template-columns:1fr}.msz3d-stage,.msz3d-stage canvas{height:360px;min-height:360px}.msz-command-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){.msz-command-head h1{font-size:24px}.msz3d-hero{padding:9px}.msz3d-hero-head{align-items:flex-start;flex-direction:column}.msz3d-panel{padding:6px}.msz3d-stage,.msz3d-stage canvas{height:300px;min-height:300px}.msz-command-stat{padding:9px}.msz-command-stat strong{font-size:18px}}


`;
function notify(message,type=""){const n=host?.querySelector("[data-notice]");if(n){n.textContent=message||"";n.className="msz-notice "+type;}}
function siteZones(site){return zones.filter(z=>String(z.location_id)===String(site.id));}
const FAV_KEY="mechnar.supervisor.site-zone-favourites.v1";
function readZoneFavourites(){try{const v=JSON.parse(localStorage.getItem(FAV_KEY)||"{}");return v&&typeof v==="object"?v:{}}catch(_){return {}}}
function zoneFavourites(site){const all=readZoneFavourites(),ids=Array.isArray(all[String(site.id)])?all[String(site.id)].map(String):[];return ids.filter(id=>siteZones(site).some(z=>String(z.id)===id)).slice(0,3);}
function saveZoneFavourites(site,ids){const all=readZoneFavourites();all[String(site.id)]=ids.slice(0,3);try{localStorage.setItem(FAV_KEY,JSON.stringify(all));return true}catch(_){notify("Could not save zone favourites in this browser.","error");return false;}}
function showOtherZones(site,otherZones){modal("Other zones · "+site.name,(body)=>{body.append($("p","msz-intro","These zones are not pinned to the site directory. Favourite up to three to show them on the site card."));otherZones.forEach(zone=>{const item=$("article","msz-zone-row"),title=$("div","msz-zone-title");title.append($("strong","",zone.name),$("span","msz-status",val(zone.status)));item.append(title,$("p","",[(zone.floor_label||"Area not specified"),zone.description].filter(Boolean).join(" · ")));const actions=$("div","msz-actions");actions.append(button("☆ Add to favourites","msz-btn",()=>{const favs=zoneFavourites(site);if(favs.length>=3){notify("You can favourite up to 3 zones for each site. Remove one first.","error");return;}if(saveZoneFavourites(site,[...favs,String(zone.id)])){drawDirectory();notify("Zone added to site favourites.","success");}}),button("View details","msz-btn",()=>selectZone(zone.id)));item.append(actions);body.append(item);});});}

function siteOps(site){const ids=new Set(siteZones(site).map(z=>String(z.id)));return operations.filter(o=>String(o.location_id)===String(site.id)||ids.has(String(o.zone_id)));}
function authorized(site){return site?.supervisor_authorized===true;}
function modal(title,build){const returnFocus=document.activeElement,bg=$("div","msz-modal-bg"),box=$("section","msz-modal"),head=$("header","msz-modal-head"),body=$("div","msz-modal-body");bg.dataset.mszHolo="true";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label",title);box.tabIndex=-1;const close=()=>{if(!bg.isConnected)return;bg.remove();document.removeEventListener("keydown",esc);if(returnFocus&&typeof returnFocus.focus==="function")returnFocus.focus({preventScroll:true});};const esc=e=>{if(e.key==="Escape"&&document.querySelector(".msz-modal-bg:last-of-type")===bg){e.preventDefault();close();}};head.append($("h2","",title),button("×","msz-close",close));const sideL=$("span","msz-holo-side msz-holo-side-left"),sideR=$("span","msz-holo-side msz-holo-side-right");sideL.setAttribute("aria-hidden","true");sideR.setAttribute("aria-hidden","true");box.append(sideL,sideR,head,body);bg.append(box);bg.addEventListener("click",e=>{if(e.target===bg)close();});document.addEventListener("keydown",esc);document.body.append(bg);build(body,bg);requestAnimationFrame(()=>box.focus({preventScroll:true}));return bg;}
async function load(){const [a,b,c]=await Promise.all([API.get("locations"),API.get("zones"),API.get("operations").catch(()=>({operations:[]}))]);sites=rows(a,"locations");zones=rows(b,"zones");operations=rows(c,"operations");if(selectedSite&&!sites.some(s=>String(s.id)===String(selectedSite)))selectedSite=null;}
function openMetricPanel(label,items,kind){
 modal(label,(body)=>{
  if(!items.length){body.append($("p","msz-empty","No "+label.toLowerCase()+" to display."));return;}
  if(kind==="sites"){items.forEach(site=>{const row=$("article","msz-zone-row");row.append($("strong","",site.name),$("p","msz-muted",val(site.address,"Address not recorded")+" · "+val(site.team_name,"Team not recorded")));row.append(button("Open site details","msz-btn",()=>openSiteDetails(site)));body.append(row);});return;}
  if(kind==="zones"){items.forEach(zone=>{const row=$("article","msz-zone-row");row.append($("strong","",zone.name),$("p","msz-muted",val(zone.location_name||sites.find(x=>String(x.id)===String(zone.location_id))?.name,"Site not recorded")+" · "+val(zone.status)));row.append(button("View zone details","msz-btn",()=>selectZone(zone.id)));body.append(row);});return;}
  items.forEach(op=>{const row=$("article","msz-zone-row");row.append($("strong","",val(op.title||op.name,"Untitled operation")),$("p","msz-muted",val(op.status,"Status unavailable")+" · "+val(op.priority,"No priority")+" · "+val(op.location_name||sites.find(x=>String(x.id)===String(op.location_id))?.name,"Site not recorded")));body.append(row);});
 });
}
function openOverviewCards(){
 const authorised=sites.filter(s=>authorized(s));
 const activeZones=zones.filter(z=>String(z.status||"active").toLowerCase()==="active");
 const openOps=operations.filter(o=>!done.has(String(o.status||"").toLowerCase()));
 modal("Operational overview",body=>{
  const grid=$("div","msz-overview-aside");
  const data=[[authorised.length,"SITES IN SCOPE",authorised,"sites"],[activeZones.length,"ACTIVE ZONES",activeZones,"zones"],[operations.length,"LINKED OPERATIONS",operations,"operations"],[openOps.length,"OPEN OPERATIONS",openOps,"operations"]];
  data.forEach(([v,l,items,kind])=>{const item=$("button","msz-overview-stat");item.type="button";item.append($("strong","",v),$("span","",l));item.addEventListener("click",()=>openMetricPanel(l,items,kind));grid.append(item);});
  body.append(grid);
 });
}
function drawMetrics(){
 const n=host.querySelector("[data-metrics]");if(!n)return;n.replaceChildren();
 const authorised=sites.filter(s=>authorized(s)),activeZones=zones.filter(z=>String(z.status||"active").toLowerCase()==="active"),openOps=operations.filter(o=>!done.has(String(o.status||"").toLowerCase()));
 [[sites.length,"Organisation sites"],[authorised.length,"Sites in your team scope"],[activeZones.length,"Active zones"],[openOps.length,"Open operations"]].forEach(([v,l])=>{const d=$("div","msz-metric");d.append($("strong","",v),$("span","",l));n.append(d);});
}
function drawDirectory(){
 const n=document.querySelector("[data-sites]");if(!n)return;n.replaceChildren();
 const filtered=sites.filter(site=>(status==="all"||String(site.status||"active").toLowerCase()===status)&&(!search||[site.name,site.address,site.description,site.team_name].join(" ").toLowerCase().includes(search)));
 if(!filtered.length){n.append($("p","msz-empty",sites.length?"No sites match the selected filters.":"No organisation locations have been created by Admin yet."));return;}
 filtered.forEach(site=>{
  const card=$("article","msz-site-card"),top=$("div","msz-site-card-top"),copy=$("div","msz-site-card-copy"),meta=$("div","msz-site-meta");
  copy.append($("h3","",site.name),$("p","msz-site-address",val(site.address,"Address not recorded")));
  if(site.team_name)copy.append($("p","msz-site-team","Team: "+site.team_name));
  const own=siteZones(site),favs=zoneFavourites(site),favZones=favs.map(id=>own.find(z=>String(z.id)===id)).filter(Boolean),otherZones=own.filter(z=>!favs.includes(String(z.id)));
  meta.append($("span","msz-status",val(site.status,"active")),$("p","",authorized(site)?own.length+" authorised zones":"Directory only · outside team scope"));
  top.append(copy,meta);card.append(top);
  const actions=$("div","msz-site-actions");
  actions.append(button("Open site details","msz-btn",()=>openSiteDetails(site)));
  if(authorized(site))actions.append(button("+ Create zone","msz-btn msz-primary",()=>zoneForm(null,site)));
  card.append(actions);
  const zoneSection=$("section","msz-site-zones"),zoneHead=$("div","msz-site-zones-head");
  zoneHead.append($("h4","","Zones"));
  zoneSection.append(zoneHead);
  if(!authorized(site)){zoneSection.append($("p","msz-empty","Zone management is outside your authorised team scope."));}
  else{
   if(!favZones.length)zoneSection.append($("p","msz-empty",own.length?"No zones selected for this location yet.":"No zones have been created for this location yet."));
   favZones.forEach(zone=>{
    const item=$("article","msz-zone-row"),title=$("div","msz-zone-title");
    title.append($("strong","","★ "+zone.name),$("span","msz-status",val(zone.status)));
    item.append(title,$("p","",[(zone.floor_label||"Area not specified"),zone.description].filter(Boolean).join(" · ")));
    item.append($("p","",val(zone.effective_team_name||zone.team_name,"Team not recorded")+" · "+val(zone.member_count,0)+" assigned members · "+val(zone.operation_count,0)+" operations"));
    const zoneActions=$("div","msz-actions");
    zoneActions.append(button("View details","msz-btn",()=>selectZone(zone.id)),button("Remove favourite","msz-btn",()=>{saveZoneFavourites(site,favs.filter(id=>id!==String(zone.id)));drawDirectory();}),button("Edit zone","msz-btn",()=>zoneForm(zone,site)),button("QR code","msz-btn",()=>zoneQr(zone)),button("Activity","msz-btn",()=>zoneHistory(zone)));
    item.append(zoneActions);zoneSection.append(item);
   });
   if(otherZones.length)zoneSection.append(button("View other zones ("+otherZones.length+")","msz-btn msz-other-zones",()=>showOtherZones(site,otherZones)));
  }
  card.append(zoneSection);n.append(card);
 });
}
function drawZones(){const n=host?.querySelector("[data-zones]");if(!n)return;n.replaceChildren();const site=sites.find(s=>String(s.id)===String(selectedSite));n.append($("h2","",site?site.name+" · Operational zones":"Operational zones"));if(!site){const empty=$("div","msz-detail-empty");empty.append($("span","","⌖"),$("strong","","Select a site to begin"),$("p","","Choose a location from the directory to inspect its authorised zones, team coverage, staff assignments and linked operations."));n.append(empty);return;}const own=siteZones(site);if(!authorized(site)){n.append($("p","msz-empty","This site is visible in the organisation directory, but its operational details and zone controls are outside your authorised team scope."));return;}const add=button("+ Create zone","msz-btn msz-primary",()=>zoneForm(null,site));n.append(add);if(!own.length){n.append($("p","msz-empty","No zones have been created for this site yet. Create the internal floors, blocks or work areas your team is authorised to manage."));return;}own.forEach(z=>{const item=$("article","msz-zone-row"),title=$("div","msz-zone-title");title.append($("strong","",z.name),$("span","msz-status",val(z.status)));item.append(title,$("p","",[(z.floor_label||"Area not specified"),z.description].filter(Boolean).join(" · ")));item.append($("p","",val(z.effective_team_name||z.team_name,"Team not recorded")+" · "+val(z.member_count,0)+" assigned members · "+val(z.operation_count,0)+" operations"));const actions=$("div","msz-actions");actions.append(button("View details","msz-btn",()=>selectZone(z.id)),button("Edit zone","msz-btn",()=>zoneForm(z,site)),button("QR code","msz-btn",()=>zoneQr(z)),button("Activity","msz-btn",()=>zoneHistory(z)));item.append(actions);n.append(item);});}
function drawBlueprint(){
 const root=host?.querySelector("[data-blueprint]");if(!root)return;root.replaceChildren();
 const site=sites.find(s=>String(s.id)===String(selectedSite))||sites.find(s=>authorized(s)&&String(s.status||"active").toLowerCase()==="active")||sites[0];
 if(!site){root.append($("p","msz-blueprint-empty","No organisation locations have been created yet."));return;}
 const allowed=authorized(site),own=allowed?siteZones(site):[],ops=allowed?siteOps(site):[],open=ops.filter(o=>!done.has(String(o.status||"").toLowerCase()));
 const left=$("aside","msz-territory-left"),center=$("section","msz-plan-center"),right=$("aside","msz-territory-right");
 left.append($("span","msz-eyebrow","SELECTED SITE"),$("h2","",site.name),$("p","msz-site-address",val(site.address,"Address not recorded")), $("div","msz-team-line","Team "+(site.team_name||"Not assigned")), $("span","msz-state-chip "+String(site.status||"active").toLowerCase(),val(site.status,"active")), $("p","msz-scope-line",allowed?own.length+" authorised zones":"Directory entry · outside your team scope"),button("Open site details ↗","msz-plan-link",()=>openSiteDetails(site)));
 const boundary=$("div","msz-boundary-label",String(site.name||"SITE").toUpperCase()+" · SITE BOUNDARY"),plan=$("div","msz-site-plan"),top=$("div","msz-plan-top"),grid=$("div","msz-zone-grid");
 top.append($("span","msz-eyebrow","INTERNAL ZONE GRID"),$("span","msz-plan-count",allowed?own.length+" ZONES":"ACCESS RESTRICTED"));
 if(!allowed)grid.append($("div","msz-zone-locked","Zone layout is restricted to your authorised team scope."));
 else if(!own.length){const empty=$("div","msz-zone-empty");empty.append($("span","","＋"),$("strong","","No zones mapped yet"),$("small","","Create the first internal area for this site."),button("Create first zone","msz-plan-create",()=>zoneForm(null,site)));grid.append(empty);}
 else own.forEach((z,i)=>{
  const zops=ops.filter(o=>String(o.zone_id)===String(z.id)),openZone=zops.filter(o=>!done.has(String(o.status||"").toLowerCase()));
  const card=button("","msz-zone-block "+(String(z.status||"active").toLowerCase()==="active"?"is-active":"is-muted"),()=>selectZone(z.id));card.style.setProperty("--zone-index",String(i));
  const cap=$("div","msz-zone-block-cap");cap.append($("span","msz-zone-index","ZONE "+String(i+1).padStart(2,"0")),$("span","msz-zone-state",val(z.status,"active")));
  const foot=$("div","msz-zone-block-foot");foot.append($("span","",val(z.member_count,0)+" MEMBERS"),$("span","",zops.length+" OPS"),$("span","",openZone.length+" OPEN"));
  card.append(cap,$("strong","msz-zone-name",z.name||"Unnamed zone"),$("span","msz-zone-floor",val(z.floor_label,"Area not specified")),$("span","msz-zone-team","Authorised · "+val(z.effective_team_name||z.team_name,site.team_name||"Team not recorded")),foot);grid.append(card);
 });
 if(allowed){const add=button("","msz-zone-add",()=>zoneForm(null,site));add.append($("span","","＋"),$("strong","","Create zone"),$("small","","Add an internal area"));grid.append(add);}
 plan.append(top,grid);center.append(boundary,plan);
 right.append($("span","msz-eyebrow","TERRITORY"));
 [[sites.length,"ORGANISATION SITES"],[sites.filter(authorized).length,"IN YOUR TEAM SCOPE"],[zones.filter(z=>String(z.status||"active").toLowerCase()==="active"&&sites.some(s=>authorized(s)&&String(s.id)===String(z.location_id))).length,"ACTIVE ZONES IN SCOPE"],[open.length,"OPEN OPERATIONS"]].forEach(([v,l],i)=>{const row=$("div","msz-territory-stat");row.append($("strong","",v),$("span","",l));if(i===3)row.classList.add("is-warning");right.append(row);});
 const rail=$("section","msz-operations-rail"),head=$("div","msz-ops-head"),dots=$("div","msz-ops-dots");head.append($("span","msz-eyebrow",open.length+" OPEN OPERATIONS IN PLAY"),button("View operations ↗","msz-plan-link",()=>openMetricPanel("Open operations",open,"operations")));
 if(!open.length)dots.append($("span","msz-ops-none","No open operations recorded for this site."));
 else open.slice(0,40).forEach((op,i)=>{const dot=button("","msz-op-dot",()=>modal("Operation · "+(op.title||op.name||"Untitled"),body=>{kv(body,"Status",op.status);kv(body,"Priority",op.priority);kv(body,"Assigned to",op.assigned_to_name||op.assignee_name);kv(body,"Due",op.due_at||op.due_date);}));dot.title=(op.title||op.name||"Operation")+" · "+(op.status||"Open");dot.style.setProperty("--dot-index",String(i));dots.append(dot);});
 rail.append(head,dots);root.append(left,center,right,rail);
}
function draw(){drawMetrics();drawDirectory();drawZones();drawBlueprint();if(map&&mapLayer)drawMapPins();refresh3d();}
function focusSiteOnMap(site){if(!map){notify("The embedded map is not ready yet.","error");return;}if(site.latitude==null||site.longitude==null){notify("This site has no saved map coordinates. Open its location in Admin and use Browse map to select the exact place, then save it.","error");return;}const lat=Number(site.latitude),lon=Number(site.longitude);if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -90||lat>90||lon < -180||lon>180){notify("This site has invalid saved map coordinates. Correct them in Admin.","error");return;}const point=[lat,lon];map.invalidateSize();map.flyTo(point,18,{animate:true,duration:1.1});let marker=null;mapLayer?.eachLayer(layer=>{const ll=layer.getLatLng?.();if(ll&&Math.abs(ll.lat-lat)<0.000001&&Math.abs(ll.lng-lon)<0.000001)marker=layer;});if(marker)marker.openPopup();}
function selectSite(id){selectedSite=id;selectedZone=null;drawBlueprint();const picker=host?.querySelector("[data-site-picker]");if(picker){const label=picker.querySelector(".msz-site-picker-copy");const site=sites.find(s=>String(s.id)===String(id));if(label)label.textContent=site?.name||"Choose a site";picker.classList.add("has-selection");const results=host.querySelector("[data-site-options]");if(results)results.querySelectorAll(".msz-site-option").forEach(x=>x.classList.toggle("is-selected",x.getAttribute("aria-selected")==="true"));}refresh3d();const site=sites.find(s=>String(s.id)===String(id));if(site&&map)focusSiteOnMap(site);}
function openSiteDetails(site){modal("Site details · "+site.name,(body)=>{body.append($("p","msz-intro",authorized(site)?"Authorised site · operational information available":"Organisation directory entry · operational information restricted to your team"));kv(body,"Address",site.address);kv(body,"Description",site.description);kv(body,"Status",site.status);if(authorized(site)){kv(body,"Assigned team",site.team_name||site.team_id);kv(body,"Zones",siteZones(site).length);const ops=siteOps(site);kv(body,"Operations",ops.length);kv(body,"Open operations",ops.filter(o=>!done.has(String(o.status||"").toLowerCase())).length);if(site.latitude!=null&&site.longitude!=null){const a=$("a","msz-map-link","Open navigation ↗");a.href="https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(site.latitude+","+site.longitude);a.target="_blank";a.rel="noopener noreferrer";body.append(a);}const actions=$("div","msz-actions");actions.append(button("Site activity","msz-btn",()=>siteHistory(site)),button("Report site problem","msz-btn",()=>reportIssue(site)),button("Site QR","msz-btn",()=>siteQr(site)));body.append(actions);renderSiteOperations(body,ops);renderSiteZones(body,site);}else{body.append($("p","msz-empty","This site is visible in the organisation directory, but its operational controls are restricted until Admin assigns it to your team."));const accessActions=$("div","msz-actions");accessActions.append(button("Request team access","msz-btn msz-primary",()=>requestSiteAccess(site)));body.append(accessActions);}});}
function kv(parent,label,value){const row=$("div","msz-kv");row.append($("span","",label),$("span","",val(value)));parent.append(row);}
function renderSiteOperations(parent,ops){const section=$("section");section.append($("h3","","Operational activity"));if(!ops.length)section.append($("p","msz-empty","No operations are linked to this site."));else{const wrap=$("div","msz-table-wrap"),table=$("table","msz-table"),head=$("tr");["Operation","Status","Priority","Assigned to","Due"].forEach(t=>head.append($("th","",t)));table.append(head);ops.slice(0,30).forEach(o=>{const tr=$("tr");[o.title||o.name,o.status,o.priority,o.assigned_to_name||o.assignee_name,o.due_at?new Date(o.due_at).toLocaleString():"—"].forEach(v=>tr.append($("td","",val(v))));table.append(tr);});wrap.append(table);section.append(wrap);}parent.append(section);}
function renderSiteZones(parent,site){const section=$("section");section.append($("h3","","Internal areas"));siteZones(site).forEach(z=>{const p=$("p","msz-muted");p.textContent=z.name+" · "+val(z.floor_label,"Area not specified")+" · "+val(z.status);section.append(p);});parent.append(section);}
async function selectZone(id){selectedZone=id;const z=zones.find(x=>String(x.id)===String(id));if(!z)return;const site=sites.find(s=>String(s.id)===String(z.location_id));const panel=modal("Zone details · "+z.name,body=>{body.append($("p","msz-muted","Loading zone assignments and operations…"));});const d=panel.querySelector(".msz-modal-body");try{const r=await API.get("zones/"+encodeURIComponent(z.id));const data=r.zone||z;d.replaceChildren($("p","msz-intro","Zone · "+val(data.location_name||site?.name)));kv(d,"Floor / area",data.floor_label);kv(d,"Description",data.description);kv(d,"Status",data.status);kv(d,"Assigned team",data.effective_team_name||data.team_name);kv(d,"Supervisor",data.supervisor_name);kv(d,"Floor plan",data.has_floor_plan?"Available":"Not uploaded");const people=rows(data,"assigned_people"),ops=rows(data,"operations");d.append($("h3","","Staff assigned to this zone"));if(!people.length)d.append($("p","msz-empty","No active team members are currently assigned."));else{const t=$("table","msz-table"),h=$("tr");["Name","Role","Assigned since"].forEach(x=>h.append($("th","",x)));t.append(h);people.forEach(p=>{const tr=$("tr");[p.name,p.role,p.assigned_at?new Date(p.assigned_at).toLocaleDateString():"—"].forEach(x=>tr.append($("td","",val(x))));t.append(tr);});d.append(t);}d.append($("h3","","Operations in this zone"));if(!ops.length)d.append($("p","msz-empty","No operations are linked to this zone."));else{const t=$("table","msz-table"),h=$("tr");["Operation","Status","Priority","Assigned staff","Due"].forEach(x=>h.append($("th","",x)));t.append(h);ops.forEach(o=>{const tr=$("tr");[o.title,o.status,o.priority,o.assigned_to_name,o.due_at?new Date(o.due_at).toLocaleString():"—"].forEach(x=>tr.append($("td","",val(x))));t.append(tr);});d.append(t);}const actions=$("div","msz-actions");actions.append(button("Edit zone","msz-btn",()=>zoneForm(data,site)),button("QR code","msz-btn",()=>zoneQr(data)),button("Activity history","msz-btn",()=>zoneHistory(data)));d.append(actions);}catch(e){d.replaceChildren($("p","msz-notice error",e.message||"Zone details could not be loaded."));}}
function zoneForm(existing,site){if(!authorized(site)){notify("Zone controls are unavailable outside your authorised team scope.","error");return;}modal(existing?"Edit operational zone":"Create operational zone",(body,bg)=>{const form=$("form","msz-form");const field=(label,type,value,wide=false)=>{const l=$("label","msz-field"+(wide?" full":""),label),i=$(type==="textarea"?"textarea":"input","msz-input");if(type==="textarea")i.rows=4;else i.type=type;i.value=value||"";l.append(i);form.append(l);return i;};const name=field("Zone name","text",existing?.name);name.maxLength=150;name.required=true;const floor=field("Floor / block / area","text",existing?.floor_label);floor.maxLength=120;const description=field("Description","textarea",existing?.description,true);const actions=$("div","msz-form-actions");const save=button(existing?"Save changes":"Create zone","msz-btn msz-primary",async()=>{if(busy||!name.value.trim())return;busy=true;save.disabled=true;try{const payload={name:name.value.trim(),floor_label:floor.value.trim(),description:description.value.trim()};if(existing)await API.patch("zones/"+existing.id,payload);else{payload.location_id=site.id;const response=await API.post("zones",payload);selectedZone=response.zone?.id||null;}bg.remove();await load();draw();notify(existing?"Zone updated and audit history recorded.":"Zone created and made available to your team.","success");if(selectedZone)await selectZone(selectedZone);else selectSite(site.id);}catch(e){notify(e.message||"Zone could not be saved.","error");save.disabled=false;}finally{busy=false;}});actions.append(button("Cancel","msz-btn",()=>bg.remove()),save);form.append(actions);body.append(form);if(existing){const archive=button("Archive zone","msz-btn",async()=>{if(!confirm("Archive this zone? Its records and history will be retained."))return;try{await API.patch("zones/"+existing.id,{status:"archived"});bg.remove();await load();draw();selectSite(site.id);notify("Zone archived. Historical records have been retained.","success");}catch(e){notify(e.message||"Zone could not be archived.","error");}});archive.classList.add("msz-danger");body.append(archive);}});}
async function siteHistory(site){modal("Site activity · "+site.name,async body=>{body.append($("p","msz-muted","Loading audit history…"));try{const r=await API.get("locations/"+site.id+"/history"),events=rows(r,"history");body.replaceChildren();if(!events.length)body.append($("p","msz-empty","No location activity has been recorded."));events.forEach(e=>eventRow(body,e));}catch(e){body.replaceChildren($("p","msz-notice error",e.message||"Site history is unavailable."));}});}
async function zoneHistory(zone){modal("Zone activity · "+zone.name,async body=>{body.append($("p","msz-muted","Loading zone operations and activity…"));try{const r=await API.get("zones/"+zone.id+"/history"),events=rows(r,"history"),ops=rows(r,"operations"),logs=rows(r,"operation_history");body.replaceChildren();const summary=$("div","msz-zone-activity-summary");const closed=new Set(["completed","complete","approved","done","closed","cancelled","canceled"]);const completed=ops.filter(o=>closed.has(String(o.status||"").toLowerCase())).length;[[ops.length,"Total operations"],[completed,"Completed"],[ops.length-completed,"Still open"]].forEach(([v,l])=>{const card=$("div","msz-metric");card.append($("strong","",v),$("span","",l));summary.append(card);});body.append(summary);body.append($("h3","","Work in this zone"));if(!ops.length)body.append($("p","msz-empty","No operations have been assigned to this zone yet."));ops.forEach(o=>{const card=$("article","msz-zone-activity-operation"),head=$("div","msz-zone-title");head.append($("strong","",o.title||"Untitled operation"),$("span","msz-status",o.status||"Unknown"));card.append(head);const details=$("div","msz-zone-activity-meta");if(o.assigned_to_name)details.append($("span","","Assigned to: "+o.assigned_to_name));if(o.assigned_supervisor_name)details.append($("span","","Supervisor: "+o.assigned_supervisor_name));if(o.priority)details.append($("span","","Priority: "+o.priority));if(o.due_at)details.append($("span","","Due: "+new Date(o.due_at).toLocaleString()));if(o.submitted_at)details.append($("span","","Submitted: "+new Date(o.submitted_at).toLocaleString()));if(o.reviewed_at)details.append($("span","","Reviewed: "+new Date(o.reviewed_at).toLocaleString()));if(o.review_feedback)details.append($("p","", "Review: "+o.review_feedback));card.append(details);body.append(card);});body.append($("h3","","Recent work activity"));if(!logs.length)body.append($("p","msz-empty","No operation updates have been recorded for this zone yet."));logs.forEach(log=>{const row=$("div","msz-event");const label=String(log.action||"updated").replace(/[._]/g," ");row.append($("strong","",(log.operation_title||"Operation")+" · "+label),$("small","",log.created_at?new Date(log.created_at).toLocaleString():"Timestamp unavailable"));if(log.actor_name)row.append($("p","","By "+log.actor_name));if(log.previous_status||log.new_status)row.append($("p","","Status: "+(log.previous_status||"—")+" → "+(log.new_status||"—")));if(log.message)row.append($("p","",log.message));body.append(row);});if(events.length){body.append($("h3","","Zone configuration activity"));events.forEach(e=>eventRow(body,e));}}catch(e){body.replaceChildren($("p","msz-notice error",e.message||"Zone activity is unavailable."));}});}
function eventRow(parent,e){const row=$("div","msz-event");const action=String(e.action||"updated").replace(/[._]/g," ").replace(/\\b\\w/g,c=>c.toUpperCase());row.append($("strong","",action),$("small","",e.created_at?new Date(e.created_at).toLocaleString():"Timestamp unavailable"));if(e.actor_name)row.append($("p","","By "+e.actor_name));const details=e.details&&typeof e.details==="object"?e.details:{};const meaningful=[["name","Zone"],["previous_status","Previous status"],["new_status","New status"],["status","Status"],["team_name","Team"],["supervisor_name","Supervisor"],["floor_label","Area"]];const lines=meaningful.filter(([key])=>details[key]!==undefined&&details[key]!==null&&details[key]!=="").map(([key,label])=>label+": "+details[key]);if(lines.length)row.append($("p","",lines.join(" · ")));parent.append(row);}
function requestSiteAccess(site){modal("Request team access · "+site.name,(body,bg)=>{body.append($("p","msz-intro","Send Admin a formal request to assign this site to your team. This does not change permissions until Admin approves the assignment."));const note=$("textarea","msz-textarea");note.rows=4;note.maxLength=2000;note.placeholder="Optional context for the access request";const label=$("label","msz-field full","Reason (optional)");label.append(note);const form=$("div","msz-form");form.append(label);const actions=$("div","msz-form-actions");actions.append(button("Cancel","msz-btn",()=>bg.remove()),button("Send request","msz-btn msz-primary",async()=>{try{const r=await API.post("locations/"+site.id+"/issues",{category:"Team access request",subject:"Request team access to "+site.name,description:note.value.trim()||"Please review this site and assign it to my team if appropriate."});bg.remove();notify(r.message||"Access request sent to Admin.","success");}catch(e){notify(e.message||"Access request could not be sent.","error");}}));form.append(actions);body.append(form);});}
function reportIssue(site){modal("Report a problem to Admin · "+site.name,body=>{const form=$("form","msz-form"),cat=$("select","msz-select");["Access issue","Incorrect map/address details","Damaged or non-functional QR code","Zone-related problem","Other"].forEach(x=>cat.append(new Option(x,x)));const subject=$("input","msz-input");subject.maxLength=160;subject.placeholder="Short issue summary";const detail=$("textarea","msz-textarea");detail.rows=5;detail.maxLength=5000;detail.placeholder="Explain what is wrong, where it occurs and what needs attention.";[[ "Problem type",cat,false],["Subject",subject,false],["Details",detail,true]].forEach(([label,input,wide])=>{const l=$("label","msz-field"+(wide?" full":""),label);l.append(input);form.append(l);});const actions=$("div","msz-form-actions");actions.append(button("Cancel","msz-btn",()=>body.closest(".msz-modal-bg").remove()),button("Send report","msz-btn msz-primary",async()=>{if(!subject.value.trim()||!detail.value.trim()){notify("Enter a subject and problem details.","error");return;}try{const r=await API.post("locations/"+site.id+"/issues",{category:cat.value,subject:subject.value.trim(),description:detail.value.trim()});body.closest(".msz-modal-bg").remove();notify(r.message||"Report delivered to Admin.","success");}catch(e){notify(e.message||"Report could not be sent.","error");}}));form.append(actions);body.append(form);});}
function qrModal(title,textValue,filename){modal(title,body=>{body.append($("p","msz-intro","This QR identifies a work area or opens its saved navigation destination. It does not grant access by itself."));const qr=$("div","msz-qr");body.append(qr);if(window.QRCode){new QRCode(qr,{text:textValue,width:200,height:200,correctLevel:QRCode.CorrectLevel.M});}else qr.textContent="QR library unavailable. Refresh the page and try again.";body.append(button("Download QR PNG","msz-btn msz-primary",()=>{const img=qr.querySelector("canvas")||qr.querySelector("img");if(!img)return;const a=$("a");a.href=img.tagName==="CANVAS"?img.toDataURL("image/png"):img.src;a.download=filename;a.click();}));});}
function siteQr(site){if(!site.qr_token||site.qr_enabled===false){notify("This site QR is unavailable or has been disabled by Admin.","error");return;}if(site.qr_expires_at&&Date.parse(site.qr_expires_at)<=Date.now()){notify("This site QR has expired. Ask Admin to issue a new code.","error");return;}const base=String(window.CleanTrackConfig?.apiBaseUrl||"").replace(/\/$/,"");qrModal("Site identity QR · "+site.name,base+"/locations/resolve/"+encodeURIComponent(site.qr_token),"mechnar-site-"+site.id+".png");}
function zoneQr(zone){if(!zone.qr_token||zone.qr_enabled===false){notify("This zone QR is unavailable or has been disabled by Admin.","error");return;}if(zone.qr_expires_at&&Date.parse(zone.qr_expires_at)<=Date.now()){notify("This zone QR has expired. Ask Admin to issue a new code.","error");return;}const base=String(window.CleanTrackConfig?.apiBaseUrl||"").replace(/\/$/,"");qrModal("Zone identity QR · "+zone.name,base+"/zones/resolve/"+encodeURIComponent(zone.qr_token),"mechnar-zone-"+zone.id+".png");}

let mapNode=null,mapNoticeNode=null,searchResultsNode=null,lastPlaceSearchAt=0;
function mapMsg(message,error){if(!mapNoticeNode)return;mapNoticeNode.hidden=!message;mapNoticeNode.textContent=message||"";mapNoticeNode.classList.toggle("is-error",!!error);}
function validSiteCoords(site){const lat=Number(site?.latitude),lon=Number(site?.longitude);return site?.latitude!==null&&site?.latitude!==undefined&&site?.longitude!==null&&site?.longitude!==undefined&&Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=-90&&lat<=90&&lon>=-180&&lon<=180;}
function drawMapPins(){
 if(!map||!mapLayer||!window.L)return;
 mapLayer.clearLayers();
 sites.filter(validSiteCoords).forEach(site=>{
  const selected=String(selectedSite)===String(site.id);
  const marker=L.circleMarker([Number(site.latitude),Number(site.longitude)],{
   radius:selected?11:8,color:selected?"#ffffff":"#7044b8",
   fillColor:selected?"#8b63d9":"#7044b8",fillOpacity:.95,weight:selected?4:2
  }).addTo(mapLayer);
  marker.bindPopup("<strong>"+String(site.name||"Organisation site").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]))+"</strong><br>"+String(site.address||"Saved organisation location").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch])));
  marker.on("click",()=>{selectedSite=site.id;selectedZone=null;drawDirectory();drawMapPins();});
 });
}
function fitAllSitePins(){
 if(!map)return;
 const valid=sites.filter(validSiteCoords);
 if(!valid.length){map.setView([20,0],2);mapMsg("No organisation sites have saved GPS coordinates. Admin must save the map position for a site before it can be pinpointed.",false);return;}
 const points=valid.map(s=>[Number(s.latitude),Number(s.longitude)]);
 if(points.length===1)map.setView(points[0],15);
 else map.fitBounds(L.latLngBounds(points),{padding:[36,36],maxZoom:15});
 mapMsg("Showing all organisation sites with saved coordinates. Select a site in the directory to zoom to its position.",false);
}
function focusSiteOnMap(site){
 if(!map){notify("The interactive map is still loading.","error");return;}
 if(!validSiteCoords(site)){mapMsg("“"+(site.name||"This site")+"” has no saved GPS coordinates. Admin must save its exact map position; the map will not guess.",true);return;}
 const point=[Number(site.latitude),Number(site.longitude)];
 map.invalidateSize();
 map.flyTo(point,17,{animate:true,duration:1});
 drawMapPins();
 let marker=null;
 mapLayer?.eachLayer(layer=>{const ll=layer.getLatLng?.();if(ll&&Math.abs(ll.lat-point[0])<1e-7&&Math.abs(ll.lng-point[1])<1e-7)marker=layer;});
 if(marker)marker.openPopup();
 mapMsg("Map centred on "+(site.name||"the selected organisation site")+". Drag to browse nearby streets and use zoom to explore.",false);
}
function selectSite(id){selectedSite=id;selectedZone=null;drawDirectory();drawZones();refresh3d();const site=sites.find(x=>String(x.id)===String(id));if(site){const panel=host.querySelector("[data-map-panel]");if(panel){panel.hidden=false;if(!map)initMap();else setTimeout(()=>map&&map.invalidateSize(),80);setTimeout(()=>focusSiteOnMap(site),120);}}}
function initMap(){
 mapNode=host.querySelector("[data-map-node]");
 if(!mapNode){mapMsg("Map container could not be found.",true);return;}
 if(!window.L){mapMsg("Map library did not load. Refresh MECHNAR and try again.",true);return;}
 if(map){try{map.remove();}catch(_){}map=null;}
 map=L.map(mapNode,{zoomControl:true,scrollWheelZoom:false,dragging:false,doubleClickZoom:true,keyboard:true,touchZoom:false,worldCopyJump:true}).setView([20,0],2);
 // Keep the page easy to scroll: map panning and wheel zoom activate only while Ctrl is held.
 let mapPointerInside=false;
 const enableMapGestures=()=>{if(!mapPointerInside||!map)return;map.dragging.enable();map.scrollWheelZoom.enable();mapNode.classList.add("msz-map-gestures-enabled");};
 const disableMapGestures=()=>{if(!map)return;map.dragging.disable();map.scrollWheelZoom.disable();mapNode.classList.remove("msz-map-gestures-enabled");};
 mapNode.addEventListener("pointerenter",()=>{mapPointerInside=true;});
 mapNode.addEventListener("pointerleave",()=>{mapPointerInside=false;disableMapGestures();});
 const ctrlDown=e=>{if(e.key==="Control")enableMapGestures();};
 const ctrlUp=e=>{if(e.key==="Control"||!e.ctrlKey)disableMapGestures();};
 document.addEventListener("keydown",ctrlDown);
 document.addEventListener("keyup",ctrlUp);
 window.addEventListener("blur",disableMapGestures);
 const tiles=L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{
  subdomains:"abc",maxZoom:19,
  attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
 });
 tiles.on("tileerror",()=>mapMsg("Map imagery could not load. Check your internet connection.",true));
 tiles.addTo(map);
 mapLayer=L.layerGroup().addTo(map);
 drawMapPins();
 fitAllSitePins();
 setTimeout(()=>map&&map.invalidateSize(),150);
}
async function searchPlaces(value){
 if(!value||!map)return;
 const buttonNode=host.querySelector("[data-map-find]");
 if(buttonNode){buttonNode.disabled=true;buttonNode.textContent="Searching…";}
 searchResultsNode?.replaceChildren($("p","msz-muted","Searching for a map location…"));
 try{
  const wait=Math.max(0,1100-(Date.now()-lastPlaceSearchAt));if(wait)await new Promise(resolve=>setTimeout(resolve,wait));lastPlaceSearchAt=Date.now();
  const response=await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q="+encodeURIComponent(value),{headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("Place search is temporarily unavailable.");
  const results=await response.json();searchResultsNode?.replaceChildren();
  if(!Array.isArray(results)||!results.length){searchResultsNode?.append($("p","msz-muted","No matching places found. Try adding the city, state and country."));return;}
  results.forEach(place=>{
   const lat=Number(place.lat),lon=Number(place.lon);if(!Number.isFinite(lat)||!Number.isFinite(lon))return;
   const row=$("div","msz-map-result"),copy=$("div","msz-map-result-copy");
   copy.append($("strong","",place.name||String(place.display_name||"").split(",")[0]),$("small","",place.display_name||""));
   row.append(copy,button("Show on map","msz-btn",()=>{map.setView([lat,lon],16);if(mapSearchLayer)map.removeLayer(mapSearchLayer);mapSearchLayer=L.marker([lat,lon]).addTo(map).bindPopup(String(place.display_name||place.name||"Search result")).openPopup();mapMsg("Showing search result. Organisation site pins remain on the map.",false);}));
   searchResultsNode?.append(row);
  });
 }catch(error){searchResultsNode?.replaceChildren($("p","msz-notice error",error.message||"Place search failed."));}
 finally{if(buttonNode){buttonNode.disabled=false;buttonNode.textContent="Search places";}}
}
function exportCsv(){const header=["Record","Site ID","Site","Address","Site status","Team","Zone ID","Zone","Floor / area","Zone status","Assigned members","Operations"];const quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"';const data=[header];sites.forEach(s=>{const allowed=authorized(s),zs=allowed?siteZones(s):[];if(!zs.length)data.push(["Site",s.id,s.name,s.address,s.status,allowed?(s.team_name||s.team_id):"Restricted","","","","","",""]);zs.forEach(z=>data.push(["Zone",s.id,s.name,s.address,s.status,z.effective_team_name||z.team_name,z.id,z.name,z.floor_label,z.status,z.member_count,z.operation_count]));});const blob=new Blob(["\ufeff"+data.map(r=>r.map(quote).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=$("a");a.href=url;a.download="mechnar-supervisor-sites-zones.csv";a.click();URL.revokeObjectURL(url);notify("Exported organisation directory and authorised zone information.","success");}
function exportPdf(){
 const site=sites.find(s=>String(s.id)===String(selectedSite))||sites.find(s=>authorized(s)&&String(s.status||"active").toLowerCase()==="active")||sites.find(authorized);
 if(!site){notify("There is no site available to report.","error");return;}
 if(!authorized(site)){notify("Operational PDF reports are available only for sites within your authorised team scope.","error");return;}
 const w=window.open("","_blank");if(!w){notify("Allow pop-ups to create the PDF report.","error");return;}
 const esc=v=>String(v??"—").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 const zs=siteZones(site),ops=siteOps(site),openOps=ops.filter(o=>!done.has(String(o.status||"").toLowerCase()));
 const completed=ops.filter(o=>["completed","complete","approved","done","closed"].includes(String(o.status||"").toLowerCase()));
 const cancelled=ops.filter(o=>["cancelled","canceled"].includes(String(o.status||"").toLowerCase()));
 const now=new Date(),overdue=ops.filter(o=>{const due=o.due_at||o.due_date||o.deadline;if(!due||done.has(String(o.status||"").toLowerCase()))return false;const d=new Date(due);return Number.isFinite(d.getTime())&&d<now;});
 const activeZones=zs.filter(z=>String(z.status||"active").toLowerCase()==="active");
 const loads=zs.map(z=>({zone:z,ops:ops.filter(o=>String(o.zone_id)===String(z.id))}));
 const assigned=loads.reduce((n,x)=>n+x.ops.length,0),unassigned=Math.max(0,ops.length-assigned);
 const completion=ops.length?Math.round(completed.length/ops.length*100):0,overdueRate=ops.length?Math.round(overdue.length/ops.length*100):0;
 const priority={critical:0,high:0,medium:0,low:0,other:0};
 ops.forEach(o=>{const p=String(o.priority||"").toLowerCase();if(p.includes("critical"))priority.critical++;else if(p.includes("high"))priority.high++;else if(p.includes("medium"))priority.medium++;else if(p.includes("low"))priority.low++;else priority.other++;});
 const team=site.team_name||site.team_id||"Not assigned",generated=now.toLocaleString();
 const fmtDate=v=>{if(!v)return"—";const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleDateString():"—";};
 const joinRows=(a,fn)=>a.map(fn).join("");
 function territoryPng(){
  const W=1800,H=1120,cv=document.createElement("canvas");cv.width=W;cv.height=H;const g=cv.getContext("2d");
  const bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,"#081b32");bg.addColorStop(.55,"#0a2440");bg.addColorStop(1,"#07172c");g.fillStyle=bg;g.fillRect(0,0,W,H);
  g.strokeStyle="rgba(104,157,207,.12)";g.lineWidth=1;for(let xx=0;xx<W;xx+=36){g.beginPath();g.moveTo(xx,0);g.lineTo(xx,H);g.stroke();}for(let yy=0;yy<H;yy+=36){g.beginPath();g.moveTo(0,yy);g.lineTo(W,yy);g.stroke();}
  g.fillStyle="#dff5ff";g.font="700 38px Arial";g.fillText("MECHNAR  /  SITE TERRITORY",64,74);
  g.fillStyle="#74a5c4";g.font="18px Arial";g.fillText("SUPERVISOR OPERATIONAL BLUEPRINT  ·  "+generated.toUpperCase(),66,108);
  g.fillStyle="#b9d8ef";g.font="700 34px Arial";g.fillText(String(site.name||"SITE").toUpperCase(),64,178);
  g.fillStyle="#8faec9";g.font="20px Arial";g.fillText(String(site.address||"Address not recorded"),66,216);
  g.fillStyle="#54ded2";g.font="700 17px Arial";g.fillText("TEAM  "+String(team).toUpperCase()+"     /     "+String(site.status||"active").toUpperCase()+"     /     "+zs.length+" INTERNAL ZONES",66,256);
  const bx=64,by=310,bw=1260,bh=650;g.strokeStyle="#51dacf";g.lineWidth=4;g.strokeRect(bx,by,bw,bh);g.fillStyle="rgba(27,91,111,.12)";g.fillRect(bx+3,by+3,bw-6,bh-6);
  g.fillStyle="#82b8d0";g.font="700 18px Arial";g.fillText("SITE BOUNDARY  /  INTERNAL ZONE PLAN",bx+24,by-20);
  const cols=Math.max(1,Math.min(3,Math.ceil(Math.sqrt(Math.max(1,zs.length))))),rn=Math.max(1,Math.ceil(Math.max(1,zs.length)/cols)),gap=22,cw=(bw-64-gap*(cols-1))/cols,ch=(bh-88-gap*(rn-1))/rn;
  zs.forEach((z,i)=>{const col=i%cols,row=Math.floor(i/cols),xx=bx+24+col*(cw+gap),yy=by+28+row*(ch+gap),list=loads[i],zopen=list.ops.filter(o=>!done.has(String(o.status||"").toLowerCase())).length;
   g.fillStyle=String(z.status||"active").toLowerCase()==="active"?"rgba(25,105,122,.52)":"rgba(53,69,91,.55)";g.strokeStyle=String(z.status||"active").toLowerCase()==="active"?"#4fe0d2":"#7389a7";g.lineWidth=3;g.beginPath();g.roundRect(xx,yy,cw,ch,14);g.fill();g.stroke();
   g.fillStyle="#69e4dc";g.font="700 15px Arial";g.fillText("ZONE "+String(i+1).padStart(2,"0")+"  /  "+String(z.status||"active").toUpperCase(),xx+20,yy+32);
   g.fillStyle="#f0f8ff";g.font="700 27px Arial";g.fillText(String(z.name||"Unnamed zone").slice(0,30),xx+20,yy+76);
   g.fillStyle="#a9c4dc";g.font="17px Arial";g.fillText(String(z.floor_label||"Area not specified").slice(0,42),xx+20,yy+108);
   g.fillStyle="#9ce9e3";g.font="16px Arial";g.fillText("TEAM  "+String(z.effective_team_name||z.team_name||team).slice(0,28),xx+20,yy+146);
   g.fillStyle="#d5e6f7";g.font="16px Arial";g.fillText(String(val(z.member_count,0))+" MEMBERS     "+list.ops.length+" OPERATIONS     "+zopen+" OPEN",xx+20,yy+ch-24);
   for(let p=0;p<Math.min(12,list.ops.length);p++){g.fillStyle=p<zopen?"#ffb34e":"#56d9ce";g.beginPath();g.arc(xx+cw-25-(p%6)*19,yy+30+Math.floor(p/6)*19,5,0,Math.PI*2);g.fill();}
  });
  if(!zs.length){g.fillStyle="#9db9d3";g.font="28px Arial";g.fillText("NO INTERNAL ZONES HAVE BEEN CREATED",bx+50,by+150);g.font="19px Arial";g.fillText("Create zones in MECHNAR to populate this territory plan.",bx+50,by+192);}
  const sx=1370;g.fillStyle="#dff5ff";g.font="700 20px Arial";g.fillText("TERRITORY DATA",sx,by+10);
  [["ZONES",zs.length],["ACTIVE ZONES",activeZones.length],["OPERATIONS",ops.length],["OPEN",openOps.length],["OVERDUE",overdue.length],["COMPLETED",completed.length]].forEach((v,i)=>{const yy=by+70+i*86;g.fillStyle="rgba(16,48,75,.8)";g.fillRect(sx,yy-30,350,62);g.fillStyle=i===4?"#ffb34e":"#53ded3";g.font="700 30px Arial";g.fillText(String(v[1]),sx+18,yy+10);g.fillStyle="#9fbad3";g.font="700 14px Arial";g.fillText(v[0],sx+115,yy+8);});
  g.fillStyle="#88a9c5";g.font="16px Arial";g.fillText("Schematic territory · not a surveyed floor plan",64,H-42);g.fillText("MECHNAR  /  CONFIDENTIAL OPERATIONAL REPORT",W-550,H-42);
  return cv.toDataURL("image/png");
 }
 let png;try{
  // Capture the already-mounted live digital twin. Avoid a second WebGL renderer
  // and asynchronous module loading while the report tab is still blank.
  const liveSnapshot=facility3d&&typeof facility3d.snapshot==="function"?facility3d.snapshot():null;
  if(liveSnapshot)png=liveSnapshot;else png=territoryPng();
 }catch(e){w.close();notify("Could not capture the site territory image: "+e.message,"error");return;}
 const zoneRows=zs.length?joinRows(zs,z=>{const zo=ops.filter(o=>String(o.zone_id)===String(z.id));return "<tr><td>"+esc(z.name)+"</td><td>"+esc(z.floor_label||"—")+"</td><td>"+esc(z.effective_team_name||z.team_name||team)+"</td><td>"+esc(z.status||"active")+"</td><td class='num'>"+esc(val(z.member_count,0))+"</td><td class='num'>"+zo.length+"</td><td class='num'>"+zo.filter(o=>!done.has(String(o.status||"").toLowerCase())).length+"</td></tr>";}):"<tr><td colspan='7'>No zones recorded for this site.</td></tr>";
 const opRows=ops.length?joinRows(ops,(o,i)=>"<tr><td>"+(i+1)+"</td><td>"+esc(o.title||o.name||("Operation "+(o.id??"")))+"</td><td>"+esc(o.status||"Unspecified")+"</td><td>"+esc(o.priority||"—")+"</td><td>"+esc(o.assigned_to_name||o.assignee_name||o.assigned_member_name||"Unassigned")+"</td><td>"+esc(o.zone_name||zs.find(z=>String(z.id)===String(o.zone_id))?.name||"Site-level / unassigned")+"</td><td>"+esc(fmtDate(o.due_at||o.due_date||o.deadline))+"</td></tr>"):"<tr><td colspan='7'>No operations are recorded for this site.</td></tr>";
 const cards=[["TOTAL OPERATIONS",ops.length],["COMPLETED",completed.length],["OPEN",openOps.length],["OVERDUE",overdue.length],["COMPLETION RATE",completion+"%"],["OVERDUE RATE",overdueRate+"%"]];
 const html=[
 "<!doctype html><html><head><meta charset='utf-8'><title>MECHNAR Site Report</title><style>",
 "@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:10px/1.45 Arial;color:#17263a;margin:0}h1{font-size:25px;color:#10253d;margin:0 0 5px}h2{font-size:16px;color:#12314d;margin:0 0 10px}h3{font-size:11px;color:#176b78;margin:15px 0 7px;letter-spacing:.08em}.muted{color:#65788d}.topline{display:flex;justify-content:space-between;border-bottom:3px solid #1d9b9b;padding-bottom:10px;margin-bottom:15px}.brand{font-weight:800;letter-spacing:.16em;color:#147d83}.meta{text-align:right;color:#65788d}.site-meta{padding:12px 14px;background:#eff6fa;border-left:4px solid #25a9a2;margin:12px 0 16px}.site-meta strong{font-size:15px}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:12px 0}.metric{padding:9px;background:#f0f5f8;border:1px solid #dce6ec}.metric b{display:block;font-size:20px;color:#126c79}.metric span{font-size:8px;color:#62778a;letter-spacing:.08em}.insight{padding:10px 12px;background:#f2f8f8;border:1px solid #cfe8e4;margin:12px 0}table{width:100%;border-collapse:collapse;font-size:9px}th{background:#12314d;color:white;text-align:left;padding:7px 6px}td{padding:6px;border-bottom:1px solid #dce5ec;vertical-align:top}tr{break-inside:avoid}.num{text-align:right}.small{font-size:8px;color:#6d8092}.page-break{break-before:page}.territory{width:100%;height:auto;border:1px solid #d3e0e9;display:block}.foot{border-top:1px solid #d8e2e9;margin-top:18px;padding-top:7px;color:#73869a;font-size:8px;display:flex;justify-content:space-between}@media print{.page-break{break-before:page}}</style></head><body>",
 "<div class='topline'><div><div class='brand'>MECHNAR / OPERATIONS INTELLIGENCE</div><div class='muted'>SITE PERFORMANCE & TERRITORY REPORT</div></div><div class='meta'>Generated "+esc(generated)+"<br>Supervisor authorised scope</div></div>",
 "<h1>"+esc(site.name)+" — Site report</h1><p class='muted'>Operational summary, workload distribution, zone inventory and territory blueprint.</p>",
 "<div class='site-meta'><strong>"+esc(site.name)+"</strong><br>"+esc(site.address||"Address not recorded")+"<br><b>Team:</b> "+esc(team)+" &nbsp; <b>Status:</b> "+esc(site.status||"active")+" &nbsp; <b>Site ID:</b> "+esc(site.id)+"<br><b>Coordinates:</b> "+(site.latitude!=null&&site.longitude!=null?esc(site.latitude+", "+site.longitude):"Not recorded")+"</div>",
 "<h2>01 / Operational performance</h2><div class='metrics'>"+joinRows(cards,m=>"<div class='metric'><b>"+esc(m[1])+"</b><span>"+esc(m[0])+"</span></div>")+"</div>",
 "<div class='insight'><b>Performance interpretation</b><br>"+(ops.length?completed.length+" of "+ops.length+" operations are completed/closed ("+completion+"%). "+overdue.length+" open operations have a due date before report generation ("+overdueRate+"% of all site operations).":"No operation records are associated with this site; completion and overdue rates are not calculable.")+" "+(zs.length?"Average workload is "+(ops.length/zs.length).toFixed(1)+" operations per recorded zone.":"No zones are recorded; zone workload distribution is not calculable.")+"</div>",
 "<h3>WORKLOAD & STATUS BREAKDOWN</h3><table><thead><tr><th>Status group</th><th class='num'>Operations</th><th>Share of total</th></tr></thead><tbody><tr><td>Completed / closed</td><td class='num'>"+completed.length+"</td><td>"+(ops.length?(completed.length/ops.length*100).toFixed(1)+"%":"N/A")+"</td></tr><tr><td>Open / in progress</td><td class='num'>"+openOps.length+"</td><td>"+(ops.length?(openOps.length/ops.length*100).toFixed(1)+"%":"N/A")+"</td></tr><tr><td>Cancelled</td><td class='num'>"+cancelled.length+"</td><td>"+(ops.length?(cancelled.length/ops.length*100).toFixed(1)+"%":"N/A")+"</td></tr></tbody></table>",
 "<h3>PRIORITY DISTRIBUTION</h3><table><thead><tr><th>Critical</th><th>High</th><th>Medium</th><th>Low</th><th>Other / not set</th></tr></thead><tbody><tr>"+Object.values(priority).map(n=>"<td class='num'>"+n+"</td>").join("")+"</tr></tbody></table>",
 "<h3>ZONE WORKLOAD DISTRIBUTION</h3><table><thead><tr><th>Zone</th><th>Floor / area</th><th>Assigned team</th><th>Status</th><th>Members</th><th>Operations</th><th>Open</th></tr></thead><tbody>"+zoneRows+"</tbody></table><p class='small'>Operations without a matching zone: "+unassigned+". Figures are based on records available within this Supervisor's authorised scope.</p>",
 "<div class='foot'><span>MECHNAR · "+esc(site.name)+"</span><span>Page 1 · Performance & zone inventory</span></div>",
 "<div class='page-break'></div><h2>02 / Site territory blueprint</h2><p class='muted'>PNG generated from this site's saved zone records. Every zone block reflects its saved name, floor/area, team, status, member count and operation workload.</p><img class='territory' src='"+png+"' alt='Generated site territory blueprint'><p class='small'>Live procedural 3D digital-twin snapshot. Model geometry and operational overlays are generated from saved site, zone and operation records; this is not a surveyed architectural plan.</p>",
 "<div class='foot'><span>MECHNAR · "+esc(site.name)+"</span><span>Page 2 · Territory plan (PNG)</span></div>",
 "<div class='page-break'></div><h2>03 / Operation register</h2><p class='muted'>Individual operations associated with this site, including zone, status, priority, assignee and due date where recorded.</p><table><thead><tr><th>#</th><th>Operation</th><th>Status</th><th>Priority</th><th>Assigned to</th><th>Zone</th><th>Due date</th></tr></thead><tbody>"+opRows+"</tbody></table>",
 "<div class='foot'><span>MECHNAR · "+esc(site.name)+"</span><span>Page 3 · Operation register</span></div><script>window.onload=()=>setTimeout(()=>window.print(),350)<\/script></body></html>"
 ].join("");
 w.document.open();w.document.write(html);w.document.close();
 notify("Site performance report and territory PNG prepared. Choose Save as PDF in the print dialog.","success");
}
let facility3d=null,facility3dRequest=0,facility3dLoading=null,facility3dSiteId=null;
function ensureFacility3D(){
 if(window.MechnarFacility3D)return Promise.resolve();
 if(facility3dLoading)return facility3dLoading;
 facility3dLoading=new Promise((resolve,reject)=>{
  const script=document.createElement("script");script.src="js/supervisor-sites-zones-3d.js?v=20261210-pdf-live-twin-v12";
  script.onload=()=>window.MechnarFacility3D?resolve():reject(new Error("3D renderer loaded but did not initialise."));
  script.onerror=()=>reject(new Error("3D renderer script could not be downloaded."));
  document.head.appendChild(script);
 }).finally(()=>{facility3dLoading=null;});
 return facility3dLoading;
}
function refresh3d(){
 const target=host?.querySelector("[data-facility-3d]");if(!target)return;
 const site=sites.find(x=>String(x.id)===String(selectedSite))||sites.find(x=>authorized(x)&&String(x.status||"active").toLowerCase()==="active")||sites[0];
 if(!site){target.replaceChildren($("p","msz-empty","No organisation locations are available yet."));return;}
 selectedSite=site.id;const picker=host?.querySelector("[data-site-picker]");if(picker){const label=picker.querySelector(".msz-site-picker-copy");if(label)label.textContent=site.name||"Choose a site";picker.classList.add("has-selection");}
 const allowed=authorized(site),visibleZones=allowed?siteZones(site):[],visibleOps=allowed?siteOps(site):[];
 // Keep one Three.js renderer mounted; rebuild its scene when the selected site changes.
 if(facility3d){facility3dSiteId=String(site.id);facility3d.update(site,visibleZones,visibleOps);return;}
 const request=++facility3dRequest;facility3dSiteId=String(site.id);
 target.replaceChildren($("div","msz3d-loading","Preparing this location’s 3D environment…"));
 ensureFacility3D().then(()=>{
  if(request!==facility3dRequest||!target.isConnected)return;
  target.replaceChildren();
  return window.MechnarFacility3D.mount(target,site,visibleZones,visibleOps,{onZoneSelect:id=>selectZone(id)});
 }).then(controller=>{
  if(!controller)return;
  if(request!==facility3dRequest||!target.isConnected){controller.destroy();return;}
  facility3d=controller;
 }).catch(err=>{
  if(request!==facility3dRequest)return;
  target.replaceChildren($("div","msz3d-loading is-error",err.message||"3D site model could not be constructed."));
  console.error("MECHNAR facility renderer failed:",err);
 });
}
function render(container){
 facility3dRequest++;if(facility3d){facility3d.destroy();facility3d=null;}facility3dSiteId=null;
 host=container;host.replaceChildren();
 const page=$("main","msz"),style=$("style");
  style.textContent=css+`
/* Live connected 3D digital-twin command view */
.msz3d-hero{padding:12px;background:radial-gradient(ellipse at 50% 38%,rgba(0,191,216,.13),transparent 54%),linear-gradient(145deg,#071b2b,#06111f 70%);border-color:rgba(44,207,224,.25);box-shadow:0 18px 54px rgba(0,0,0,.3)}
.msz3d-hero-head{padding:2px 5px 10px}.msz3d-hero-heading strong{font-size:13px;letter-spacing:.1em;color:#baf8ff}.msz3d-hero-heading span{color:#8eafbf}
.msz3d-panel{grid-template-columns:minmax(0,2.45fr) minmax(255px,.62fr);gap:0;padding:0;min-height:700px;border:1px solid rgba(49,205,223,.2);background:#061321;overflow:hidden}
.msz3d-stage,.msz3d-stage canvas{height:700px;min-height:700px}.msz3d-stage{border:0;border-radius:0;background:radial-gradient(ellipse at 49% 47%,#0d3c4b 0%,#082536 35%,#061624 72%,#04111d 100%)}
.msz3d-stage:before{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;background:radial-gradient(ellipse at 50% 48%,transparent 32%,rgba(1,9,18,.2) 78%)}
.msz3d-title{top:18px;left:20px;font-size:17px;color:#d8fbff;letter-spacing:.03em}.msz3d-caption{top:44px;left:20px;color:#80b5c3}
.msz3d-live{position:absolute;top:78px;left:20px;z-index:3;display:flex;align-items:center;gap:7px;color:#8bdce4;font-size:9px;letter-spacing:.15em}
.msz3d-live span{width:7px;height:7px;border-radius:50%;background:#49f2d0;box-shadow:0 0 12px #49f2d0;animation:mszLivePulse 1.7s ease-in-out infinite}
@keyframes mszLivePulse{50%{opacity:.38;box-shadow:0 0 3px #49f2d0}}
.msz3d-mode{top:15px;right:15px;border-color:rgba(68,208,221,.3);background:rgba(3,19,31,.84)}.msz3d-mode button.is-active{background:#087b8b;color:#e3fdff}
.msz3d-hint{bottom:15px;left:18px;color:#79aeba;z-index:2;letter-spacing:.07em}
.msz3d-legend{position:absolute;bottom:14px;right:15px;z-index:2;display:flex;gap:12px;padding:8px 10px;border:1px solid rgba(78,181,198,.22);border-radius:7px;background:rgba(3,17,29,.78);color:#9bbac4;font-size:8px}
.msz3d-legend span{display:flex;align-items:center;gap:5px}.msz3d-legend i{width:6px;height:6px;border-radius:50%;display:inline-block}.msz3d-legend .late{background:#ff6478}.msz3d-legend .active{background:#55c9ed}.msz3d-legend .clear{background:#6d9eb7}
.msz3d-side{padding:18px 14px;background:linear-gradient(180deg,#091c2b,#071523);border-left:1px solid rgba(60,188,204,.2);gap:13px}
.msz3d-side-head{padding-bottom:13px;border-color:rgba(66,177,191,.2)}.msz3d-side-head span,.msz3d-side-label{color:#5fc9d5;letter-spacing:.15em;font-size:9px;font-weight:800}
.msz3d-side-head strong{font-size:16px;color:#e2faff}.msz3d-side-head small{font-size:9px;white-space:normal;line-height:1.5;color:#7fa6b4}
.msz3d-metric{border-color:rgba(66,177,191,.2);background:rgba(17,57,72,.28)}.msz3d-metric strong{color:#d6faff}.msz3d-metric span{color:#79aeba}
.msz3d-network{padding:10px;border:1px solid rgba(66,177,191,.2);border-radius:8px;background:rgba(8,39,53,.38)}
.msz3d-network-visual{height:64px;position:relative;margin-top:8px;background:radial-gradient(ellipse at center,rgba(28,213,223,.14),transparent 65%)}
.msz3d-network-visual:before,.msz3d-network-visual:after{content:"";position:absolute;left:10%;right:10%;top:50%;height:1px;background:linear-gradient(90deg,transparent,#20c7d6,transparent);transform:rotate(-15deg);box-shadow:0 0 9px #20c7d6}
.msz3d-network-visual:after{transform:rotate(18deg)}
.msz3d-network-visual span{position:absolute;width:8px;height:8px;border:1px solid #6cf6f2;border-radius:50%;background:#0b6c7a;box-shadow:0 0 12px #32e4e6;top:calc(50% - 4px);left:calc(12% + var(--i,0)*18%);animation:mszNodePulse 2.1s ease-in-out infinite}
.msz3d-network-visual span:nth-child(2){--i:1;animation-delay:.25s}.msz3d-network-visual span:nth-child(3){--i:2;animation-delay:.5s}.msz3d-network-visual span:nth-child(4){--i:3;animation-delay:.75s}.msz3d-network-visual span:nth-child(5){--i:4;animation-delay:1s}
@keyframes mszNodePulse{50%{transform:scale(1.6);filter:brightness(1.6)}}
.msz3d-zone-list{max-height:270px}.msz3d-zone-row{border-color:rgba(66,177,191,.2);background:rgba(14,48,62,.38)}.msz3d-zone-row:hover{border-color:#39c9d6;background:rgba(15,90,102,.28)}
.msz3d-note,.msz3d-empty,.msz3d-footnote{color:#7296a5}
@media(max-width:900px){.msz3d-panel{grid-template-columns:1fr}.msz3d-stage,.msz3d-stage canvas{height:520px;min-height:520px}.msz3d-side{border-left:0;border-top:1px solid rgba(60,188,204,.2)}}
@media(max-width:560px){.msz3d-stage,.msz3d-stage canvas{height:340px;min-height:340px}.msz3d-legend{display:none}}
  `;
  style.textContent += `
.msz{max-width:1600px;color:#e7efff}.msz-command-head{border:0;margin:0 0 10px;padding:0 0 12px}.msz-command-head .msz-kicker{color:#9fb0d0}.msz-command-head h1{font-size:clamp(27px,3vw,38px);color:#edf3ff}.msz-command-head .msz-intro{color:#92a4c4}
.msz-site-command{position:relative;margin:12px 0 18px;padding:15px 16px 12px;border:1px solid rgba(98,132,190,.25);border-radius:13px;overflow:hidden;background-color:#09162d;background-image:linear-gradient(rgba(71,105,157,.10) 1px,transparent 1px),linear-gradient(90deg,rgba(71,105,157,.10) 1px,transparent 1px),linear-gradient(rgba(71,105,157,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(71,105,157,.035) 1px,transparent 1px);background-size:112px 112px,112px 112px,22px 22px,22px 22px;box-shadow:0 22px 65px rgba(0,0,0,.25)}
.msz-site-command:before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,rgba(23,94,145,.15),transparent 60%)}
.msz-site-command-top{position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:12px}
.msz-site-command-title{display:grid;gap:4px}.msz-site-command-title .msz-eyebrow{font-size:9px;letter-spacing:.18em;color:#9aaccd}.msz-site-command-title strong{font-size:14px;letter-spacing:.1em;color:#dceaff}
.msz3d-site-select{display:flex;align-items:center;gap:8px;margin:0}.msz3d-site-select label{font-size:9px;letter-spacing:.12em;color:#9aaccd}.msz3d-site-select select{min-width:210px;background:#0c1d39;border:1px solid #30466c;color:#e6efff;border-radius:6px}
.msz-view-switch{display:flex;gap:4px;padding:3px;border:1px solid rgba(116,145,193,.26);border-radius:7px;background:#08142a}.msz-view-switch button{padding:7px 11px;border:0;border-radius:5px;background:transparent;color:#92a5c7;font-size:9px;font-weight:800;letter-spacing:.12em;cursor:pointer}.msz-view-switch button.is-active{background:#17385a;color:#6fe7df;box-shadow:inset 0 0 0 1px rgba(79,222,213,.35)}
.msz-blueprint-layout{position:relative;z-index:1;display:grid;grid-template-columns:minmax(170px,.72fr) minmax(0,3fr) minmax(150px,.62fr);grid-template-rows:minmax(360px,auto) auto;gap:14px;align-items:stretch}
.msz-territory-left,.msz-territory-right{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:11px;min-width:0;padding:12px 8px}.msz-eyebrow{font-size:9px;font-weight:800;letter-spacing:.16em;color:#9aaccd}
.msz-territory-left h2{font-size:clamp(20px,2vw,28px);margin:0;color:#f0f4ff;overflow-wrap:anywhere}.msz-site-address{font-size:11px;line-height:1.65;color:#a4b4d0;margin:0;overflow-wrap:anywhere}.msz-team-line{font-size:11px;color:#b9c8e0}
.msz-state-chip{font-size:10px;padding:4px 9px;border:1px solid rgba(76,218,200,.35);border-radius:20px;color:#62ddcc;background:rgba(31,151,137,.1);text-transform:lowercase}.msz-state-chip.inactive,.msz-state-chip.archived{color:#b2bdd0;border-color:#50617f;background:rgba(87,105,135,.12)}.msz-scope-line{font-size:10px;color:#a3b4d1;margin:0}
.msz-plan-link{padding:0;border:0;background:none;color:#6ce1dc;font-size:10px;font-weight:750;cursor:pointer;text-align:left}
.msz-plan-center{position:relative;min-width:0;display:flex;flex-direction:column;justify-content:center;padding:12px 0}.msz-boundary-label{position:relative;text-align:center;margin:0 auto 9px;padding:0 12px;color:#a9bad8;font-size:10px;letter-spacing:.16em}
.msz-site-plan{position:relative;min-height:330px;padding:14px;border:1px solid #314a78;border-radius:8px;background:rgba(11,26,51,.86);box-shadow:0 0 0 1px rgba(67,98,148,.12),0 0 38px rgba(22,125,164,.08);overflow:hidden}
.msz-site-plan:before{content:"";position:absolute;inset:7px;border:2px solid rgba(75,220,210,.82);border-radius:7px;clip-path:polygon(0 0,8% 0,8% 1%,92% 1%,92% 0,100% 0,100% 12%,99.7% 12%,99.7% 88%,100% 88%,100% 100%,92% 100%,92% 99.5%,8% 99.5%,8% 100%,0 100%,0 88%,.3% 88%,.3% 12%,0 12%);pointer-events:none}
.msz-plan-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 4px 10px}.msz-plan-count{font-size:9px;color:#6fded8;letter-spacing:.12em}
.msz-zone-grid{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;max-height:580px;overflow:auto;padding:3px 4px 4px}
.msz-zone-block{position:relative;min-height:132px;display:flex;flex-direction:column;align-items:stretch;gap:7px;padding:12px 13px;border:2px solid rgba(64,211,200,.86);border-radius:10px;background:linear-gradient(145deg,rgba(30,91,105,.62),rgba(18,48,77,.88));color:#e5f7ff;text-align:left;cursor:pointer;overflow:hidden;animation:mszZoneArrive .48s both;animation-delay:calc(var(--zone-index)*45ms);transition:transform .2s,border-color .2s,box-shadow .2s}
.msz-zone-block:before{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 20%,rgba(94,243,231,.08) 48%,transparent 72%);transform:translateX(-120%);animation:mszZoneScan 6s ease-in-out infinite;animation-delay:calc(var(--zone-index)*.3s);pointer-events:none}
.msz-zone-block:hover,.msz-zone-block:focus-visible{transform:translateY(-3px);border-color:#8bfff0;box-shadow:0 0 22px rgba(64,222,211,.2);outline:none}.msz-zone-block.is-muted{border-color:#52678c;background:rgba(30,47,77,.48)}
.msz-zone-block-cap,.msz-zone-block-foot{position:relative;display:flex;justify-content:space-between;gap:7px;align-items:center}.msz-zone-index,.msz-zone-state{font-size:8px;letter-spacing:.12em;color:#9fbed0;text-transform:uppercase}.msz-zone-state{color:#70e5d7}
.msz-zone-name{position:relative;font-size:16px;color:#65e3d8;overflow-wrap:anywhere}.msz-zone-floor,.msz-zone-team{position:relative;font-size:9px;color:#b2c8d9;overflow-wrap:anywhere}.msz-zone-block-foot{margin-top:auto;padding-top:8px;border-top:1px solid rgba(123,211,218,.19);color:#a5c3d4;font-size:8px;letter-spacing:.06em}
.msz-zone-add,.msz-zone-empty{min-height:132px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border:2px dashed #3dd7ca;border-radius:10px;background:rgba(9,37,61,.65);color:#61e0d8;cursor:pointer}.msz-zone-add>span,.msz-zone-empty>span{font-size:42px;font-weight:300;line-height:1}.msz-zone-add strong,.msz-zone-empty strong{font-size:12px;color:#e5efff}.msz-zone-add small,.msz-zone-empty small{font-size:9px;color:#a6bad3}.msz-zone-empty{grid-column:1/-1;border-color:#49628b;color:#8ca3c6;cursor:default}.msz-zone-empty button{margin-top:5px}.msz-zone-locked{grid-column:1/-1;min-height:220px;display:grid;place-items:center;color:#9cacc7;font-size:12px}
.msz-territory-right{gap:13px;padding-left:15px;border-left:1px solid rgba(103,135,187,.2)}.msz-territory-stat{display:grid;gap:3px}.msz-territory-stat strong{font-size:25px;line-height:1;color:#e6efff}.msz-territory-stat span{font-size:9px;color:#a0b1d0;line-height:1.4}.msz-territory-stat.is-warning strong{color:#ffbd54}
.msz-operations-rail{grid-column:2/3;min-width:0;padding:5px 0 0}.msz-ops-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px}.msz-ops-dots{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-height:36px;padding:9px 12px;border:1px dashed rgba(96,130,181,.45);border-radius:22px;background:rgba(8,21,42,.52)}
.msz-op-dot{width:14px;height:14px;flex:0 0 14px;padding:0;border:0;border-radius:50%;background:#ffb642;box-shadow:0 0 10px rgba(255,182,66,.3);cursor:pointer;animation:mszDotPulse 2.4s ease-in-out infinite;animation-delay:calc(var(--dot-index)*.08s)}.msz-op-dot:hover{transform:scale(1.3);box-shadow:0 0 15px #ffb642}.msz-ops-none{font-size:10px;color:#a0b1d0}
@keyframes mszZoneArrive{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}@keyframes mszZoneScan{0%,65%,100%{transform:translateX(-120%)}85%{transform:translateX(120%)}}@keyframes mszDotPulse{50%{box-shadow:0 0 16px rgba(255,182,66,.72);opacity:.72}}
.msz3d-panel[hidden]{display:none!important}.msz3d-panel{margin:0;min-height:600px;grid-template-columns:minmax(0,2.2fr) minmax(240px,.72fr);background:#061321;border-color:rgba(49,205,223,.2)}.msz3d-stage,.msz3d-stage canvas{height:600px;min-height:600px}
@media(max-width:1050px){.msz-blueprint-layout{grid-template-columns:minmax(150px,.7fr) minmax(0,2.5fr)}.msz-territory-right{grid-column:1/-1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-left:0;border-top:1px solid rgba(103,135,187,.2);padding:12px 4px}.msz-territory-right>.msz-eyebrow{grid-column:1/-1}.msz-operations-rail{grid-column:2/3}}
@media(max-width:700px){.msz-blueprint-layout{grid-template-columns:1fr;grid-template-rows:auto}.msz-territory-left{padding:8px 4px}.msz-territory-right{grid-column:1;grid-template-columns:repeat(2,minmax(0,1fr))}.msz-plan-center{grid-row:2}.msz-operations-rail{grid-column:1}.msz-zone-grid{grid-template-columns:1fr;max-height:480px}.msz-site-plan{padding:10px}.msz-zone-block{min-height:116px}.msz-site-command-top{align-items:flex-start}.msz3d-panel{grid-template-columns:1fr}.msz3d-stage,.msz3d-stage canvas{height:420px;min-height:420px}}
`;
  style.textContent += `
.msz-command-stats,.msz-management-drawer,.msz-zone-drawer,.msz-notice{display:none!important}
.msz-site-command{padding:17px 18px 18px;border-radius:16px;background-color:#07152b;background-image:linear-gradient(rgba(81,120,178,.09) 1px,transparent 1px),linear-gradient(90deg,rgba(81,120,178,.09) 1px,transparent 1px),radial-gradient(ellipse at 52% 48%,rgba(17,131,163,.16),transparent 58%);background-size:52px 52px,52px 52px,auto;border:1px solid rgba(93,160,201,.3);box-shadow:0 24px 70px rgba(0,0,0,.34),inset 0 0 55px rgba(25,110,154,.06)}
.msz-site-command-top{padding:3px 2px 14px;border-bottom:1px solid rgba(102,147,195,.16);margin-bottom:14px}
.msz-site-command-title strong{font-size:15px;letter-spacing:.14em}
.msz3d-site-select{gap:10px}.msz-site-select-label{font-size:9px;font-weight:800;letter-spacing:.15em;color:#8ea7ca}
.msz-site-picker-wrap{position:relative;min-width:230px}.msz-site-picker-trigger{display:flex;align-items:center;justify-content:space-between;gap:20px;width:100%;min-height:40px;padding:0 13px;border:1px solid rgba(91,190,210,.45);border-radius:8px;background:linear-gradient(120deg,rgba(15,55,81,.96),rgba(10,31,56,.98));color:#e7f7ff;font-size:12px;font-weight:750;text-align:left;cursor:pointer;box-shadow:0 0 20px rgba(36,177,198,.08);transition:border-color .18s,box-shadow .18s}
.msz-site-picker-trigger:hover,.msz-site-picker-trigger[aria-expanded=true]{border-color:#58e5e2;box-shadow:0 0 0 2px rgba(70,219,216,.1),0 0 26px rgba(36,177,198,.15)}
.msz-site-picker-copy{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.msz-site-picker-caret{color:#6ee6df;font-size:15px}
.msz-site-picker-menu{position:absolute;top:calc(100% + 8px);left:0;z-index:80;width:min(340px,82vw);padding:10px;border:1px solid rgba(84,205,211,.45);border-radius:11px;background:rgba(5,19,37,.98);box-shadow:0 22px 60px rgba(0,0,0,.55),0 0 30px rgba(32,168,190,.1);backdrop-filter:blur(16px)}
.msz-site-picker-menu[hidden]{display:none!important}.msz-site-search{width:100%;height:36px;padding:0 10px;border:1px solid #2b4968;border-radius:6px;background:#091a31;color:#e6f3ff;font-size:11px;outline:none}.msz-site-search:focus{border-color:#55dcd7}
.msz-site-filter-row{display:flex;gap:4px;margin:8px 0}.msz-site-filter-row button{flex:1;padding:6px 3px;border:1px solid transparent;border-radius:5px;background:transparent;color:#849dbd;font-size:8px;font-weight:800;letter-spacing:.07em;cursor:pointer}.msz-site-filter-row button.is-active{border-color:rgba(73,217,209,.32);background:rgba(37,145,151,.16);color:#6de4dc}
.msz-site-picker-results{display:grid;gap:4px;max-height:260px;overflow:auto}.msz-site-option{display:flex;flex-direction:column;align-items:flex-start;gap:4px;width:100%;padding:9px 10px;border:1px solid transparent;border-radius:6px;background:rgba(21,42,69,.55);color:#e4efff;text-align:left;cursor:pointer}.msz-site-option:hover,.msz-site-option.is-selected{border-color:rgba(75,219,209,.5);background:rgba(20,86,101,.42)}.msz-site-option-name{font-size:11px;font-weight:750}.msz-site-option-meta{font-size:8px;color:#8ca9c5;letter-spacing:.08em}.msz-site-no-results{padding:12px;color:#8da5c2;font-size:10px}
.msz-blueprint-layout{grid-template-columns:minmax(170px,.68fr) minmax(0,3.2fr) minmax(145px,.56fr);grid-template-rows:minmax(400px,auto) auto;gap:16px}
.msz-site-plan{min-height:390px;padding:17px;background:linear-gradient(145deg,rgba(9,29,54,.97),rgba(7,22,43,.96));border-color:rgba(79,139,184,.48);box-shadow:inset 0 0 50px rgba(19,118,150,.07),0 15px 42px rgba(0,0,0,.2)}
.msz-zone-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));align-content:start;max-height:unset;overflow:visible;gap:12px}
.msz-zone-block{min-height:150px;border-radius:9px;background:linear-gradient(145deg,rgba(18,69,89,.85),rgba(12,35,61,.97));box-shadow:inset 0 0 25px rgba(54,205,199,.035)}
.msz-zone-add{min-height:150px;border-style:dashed;background:rgba(9,35,56,.38);transition:background .2s,box-shadow .2s}.msz-zone-add:hover{background:rgba(16,77,89,.45);box-shadow:0 0 24px rgba(60,220,209,.13)}
.msz-territory-left,.msz-territory-right{padding:12px 10px}.msz-territory-stat strong{font-size:clamp(22px,2.2vw,30px)}
.msz-operations-rail{grid-column:2/3;margin-top:2px}.msz-ops-dots{min-height:44px}
.msz-ops-head .msz-plan-link{font-size:9px}
.msz3d-footnote{margin:10px 2px 0;font-size:9px;color:#7895b3}
@media(max-width:900px){.msz-site-command-top{align-items:flex-start}.msz-blueprint-layout{grid-template-columns:1fr}.msz-territory-left{display:grid;grid-template-columns:1fr 1fr;align-items:center}.msz-territory-right{grid-column:1;grid-template-columns:repeat(4,minmax(0,1fr));display:grid;border:0;border-top:1px solid rgba(103,135,187,.2)}.msz-operations-rail{grid-column:1}.msz-plan-center{grid-row:auto}}
@media(max-width:600px){.msz-site-command{padding:12px}.msz-site-command-top{gap:10px}.msz3d-site-select{width:100%;align-items:flex-start;flex-direction:column}.msz-site-picker-wrap{width:100%}.msz-territory-left{display:flex}.msz-territory-right{grid-template-columns:repeat(2,minmax(0,1fr))}.msz-zone-grid{grid-template-columns:1fr}.msz-zone-block,.msz-zone-add{min-height:128px}}
`;
  page.append(style);
 const header=$("header","msz-head msz-command-head"),intro=$("div");
 intro.append($("p","msz-kicker","TEAM OPERATIONS  /  PLACE DIRECTORY"),$("h1","","Sites & Zones"),$("p","msz-intro","Explore your authorised sites as an interactive 3D operational environment. Select a location to inspect its zones, teams and live workload."));
 const tools=$("div","msz-tools msz-command-actions");
 tools.append(button("Site map","msz-btn",()=>{mapPanel.hidden=false;if(!map)initMap();else setTimeout(()=>map&&map.invalidateSize(),80);}),button("Export CSV","msz-btn",exportCsv),button("PDF report","msz-btn",exportPdf));
 header.append(intro,tools);page.append(header);
 const noticeNode=$("p","msz-notice");noticeNode.dataset.notice="1";page.append(noticeNode);
 const metricsRow=$("div","msz-command-stats");metricsRow.dataset.metrics="1";page.append(metricsRow);
 const command=$("section","msz-site-command"),commandTop=$("div","msz-site-command-top"),commandTitle=$("div","msz-site-command-title");
  commandTitle.append($("span","msz-eyebrow","LOCATION CONTROL / TEAM OPERATIONS"),$("strong","","LIVE SITE TERRITORY"));
  const spatialControls=$("div","msz3d-site-select"),spatialLabel=$("span","msz-site-select-label","SELECT SITE");
  const pickerWrap=$("div","msz-site-picker-wrap"),spatialPicker=button("Choose a site","msz-site-picker-trigger",()=>{const open=siteMenu.hidden;siteMenu.hidden=!open;spatialPicker.setAttribute("aria-expanded",String(open));});
  spatialPicker.type="button";spatialPicker.dataset.sitePicker="1";spatialPicker.setAttribute("aria-haspopup","listbox");spatialPicker.setAttribute("aria-expanded","false");
  const siteMenu=$("div","msz-site-picker-menu");siteMenu.hidden=true;siteMenu.setAttribute("role","listbox");siteMenu.setAttribute("aria-label","Choose an authorised site");
  const pickerSearch=$("input","msz-site-search");pickerSearch.placeholder="Search locations…";pickerSearch.type="search";pickerSearch.addEventListener("input",renderSiteOptions);
  const pickerFilters=$("div","msz-site-filter-row");
  let pickerStatus="all";
  [["all","ALL"],["active","ACTIVE"],["inactive","INACTIVE"],["archived","ARCHIVED"]].forEach(([v,label],i)=>{const b=button(label,i===0?"is-active":"",()=>{pickerStatus=v;pickerFilters.querySelectorAll("button").forEach(x=>x.classList.toggle("is-active",x===b));renderSiteOptions();});b.type="button";pickerFilters.append(b);});
  const pickerResults=$("div","msz-site-picker-results");pickerResults.dataset.siteOptions="1";
  function renderSiteOptions(){const q=pickerSearch.value.trim().toLowerCase();pickerResults.replaceChildren();const matches=sites.filter(s=>(pickerStatus==="all"||String(s.status||"active").toLowerCase()===pickerStatus)&&[s.name,s.address,s.team_name].join(" ").toLowerCase().includes(q));if(!matches.length){pickerResults.append($("p","msz-site-no-results","No locations match this filter."));return;}matches.forEach(site=>{const item=button("","msz-site-option"+(String(site.id)===String(selectedSite)?" is-selected":""),()=>{siteMenu.hidden=true;spatialPicker.setAttribute("aria-expanded","false");selectSite(site.id);});item.type="button";item.setAttribute("role","option");item.setAttribute("aria-selected",String(String(site.id)===String(selectedSite)));item.append($("span","msz-site-option-name",site.name||"Unnamed site"),$("span","msz-site-option-meta",(authorized(site)?"TEAM ACCESS":"DIRECTORY ONLY")+" · "+val(site.status,"active")));pickerResults.append(item);});}
  function syncSitePicker(){const current=sites.find(s=>String(s.id)===String(selectedSite));spatialPicker.replaceChildren($("span","msz-site-picker-copy",current?current.name:"Choose a site"),$("span","msz-site-picker-caret","▾"));spatialPicker.classList.toggle("has-selection",!!current);renderSiteOptions();}
  siteMenu.append(pickerSearch,pickerFilters,pickerResults);pickerWrap.append(spatialPicker,siteMenu);spatialControls.append(spatialLabel,pickerWrap);
  const viewSwitch=$("div","msz-view-switch"),planView=button("SITE PLAN","is-active",()=>{planView.classList.add("is-active");twinView.classList.remove("is-active");planPanel.hidden=false;twinPanel.hidden=true;});
  const twinView=button("3D TWIN","",()=>{twinView.classList.add("is-active");planView.classList.remove("is-active");planPanel.hidden=true;twinPanel.hidden=false;refresh3d();});
  viewSwitch.append(planView,twinView);commandTop.append(commandTitle,spatialControls,viewSwitch);
  const planPanel=$("div","msz-blueprint-layout");planPanel.dataset.blueprint="1";
  const twinPanel=$("div","msz3d-panel");twinPanel.dataset.facility3d="1";twinPanel.hidden=true;
  const twinHint=$("p","msz3d-footnote","Generated from this site's saved zones and operational records. Drag to orbit, scroll to zoom and select a zone to inspect it.");
  command.append(commandTop,planPanel,twinPanel,twinHint);page.append(command);
  const mapPanel=$("section","msz-map-panel"),mapHead=$("div","msz-map-head"),mapTitle=$("div");mapPanel.hidden=true;mapPanel.dataset.mapPanel="1";
 mapTitle.append($("strong","","Site map"),$("p","","Explore this site, its surrounding streets and nearby places."));
 mapHead.append(mapTitle,$("span","msz-map-chip","OpenStreetMap · interactive"),button("Close map ×","msz-btn msz-map-close",()=>{mapPanel.hidden=true;}));
 const mapSearch=$("form","msz-map-search"),mapInput=$("input","msz-input");mapInput.placeholder="Search a city, neighbourhood, landmark or address";mapInput.autocomplete="off";mapInput.dataset.mapSearch="1";
 const find=button("Search places","msz-btn msz-primary",null);find.type="submit";find.dataset.mapFind="1";mapSearch.append(mapInput,find);mapSearch.addEventListener("submit",e=>{e.preventDefault();searchPlaces(mapInput.value.trim());});
 searchResultsNode=$("div","msz-map-results");mapNoticeNode=$("div","msz-map-notice");mapNoticeNode.hidden=true;
 const mapNode=$("div","msz-map");mapNode.dataset.mapNode="1";mapNode.setAttribute("role","application");mapNode.setAttribute("aria-label","Interactive map showing organisation sites");
 const mapFooter=$("div","msz-map-footer");mapFooter.append($("p","","Hold Ctrl + drag to move the map, or hold Ctrl + scroll to zoom. Normal page scrolling works without Ctrl."),button("Show all organisation sites","msz-btn",fitAllSitePins));
 mapPanel.append(mapHead,mapSearch,searchResultsNode,mapNoticeNode,mapNode,mapFooter);
 page.append(mapPanel);host.append(page);
 spatialPicker.addEventListener("click",e=>e.stopPropagation());document.addEventListener("click",e=>{if(!pickerWrap.contains(e.target)){siteMenu.hidden=true;spatialPicker.setAttribute("aria-expanded","false");}},{signal:(()=>{const ac=new AbortController();host._mszPickerAbort=ac;return ac.signal;})()});
 (async()=>{try{
  await load();
  if(!selectedSite){const first=sites.find(site=>authorized(site)&&String(site.status||"active").toLowerCase()==="active");if(first)selectedSite=first.id;}
  draw();syncSitePicker();
  refresh3d();
 }catch(e){notify(e.message||"Sites & Zones could not load. Check your connection and refresh.","error");}})();
}
window.MechnarSupervisorSitesZones=Object.freeze({render});
})();
/* Modal-only legacy palette conversion: retain layout, replace blue/cyan accents with violet. */
.msz-modal-body .msz-btn{border:1px solid var(--border,#493853);background:transparent;color:inherit;border-radius:8px;padding:9px 12px;font-size:12px;cursor:pointer}
.msz-modal-body .msz-input,.msz-modal-body .msz-select,.msz-modal-body .msz-textarea{background:var(--surface,#1b151f);border:1px solid var(--border,#493853);border-radius:8px;color:inherit;padding:10px 11px;font:inherit;font-size:12px;min-width:0}
.msz-modal-body .msz-metrics{display:flex;gap:30px;flex-wrap:wrap;border-top:1px solid var(--border,#3f3048);border-bottom:1px solid var(--border,#3f3048);padding:13px 4px;margin:14px 0 22px}
.msz-modal-body .msz-map-panel{position:fixed;inset:4vh 4vw;z-index:10040;border:1px solid var(--border,#3f3048);border-radius:12px;margin:0;overflow:auto;background:var(--surface,#1b151f);box-shadow:0 24px 90px #000b}
.msz-modal-body .msz-map-panel .msz-map-head{position:sticky;top:0;z-index:5;background:var(--surface,#1b151f)}
.msz-modal-body .msz-map-chip{font-size:10px;color:var(--muted,#999);border:1px solid var(--border,#493853);border-radius:20px;padding:5px 9px;white-space:nowrap}
.msz-modal-body .msz-map{background:#0a080b}
.msz-modal-body .msz-map-result{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px;border:1px solid var(--border,#3f3048);border-radius:8px}
.msz-modal-body .msz-map-footer{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;border-top:1px solid var(--border,#3f3048)}
.msz-modal-body .msz-overview-main{padding:18px 20px;border:1px solid var(--border,#3f3048);border-radius:12px;background:linear-gradient(135deg,rgba(112,68,184,.13),rgba(112,68,184,.025) 62%,transparent)}
.msz-modal-body .msz-overview-aside{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:var(--border,#3f3048);border:1px solid var(--border,#3f3048);border-radius:12px;overflow:hidden}
.msz-modal-body .msz-overview-stat{background:var(--surface,#1b151f);padding:15px}
.msz-modal-body .msz-section{border:1px solid var(--border,#3f3048);border-radius:12px;padding:16px 18px;background:rgba(255,255,255,.012)}
.msz-modal-body .msz-section{border-top:1px solid var(--border,#3f3048);padding-top:13px;min-width:0;width:100%}
.msz-modal-body .msz-site{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 8px;border-bottom:1px solid var(--border,#372a3f);cursor:pointer}
.msz-modal-body .msz-status{display:inline-block;border:1px solid var(--border,#4d3a58);border-radius:20px;padding:3px 8px;font-size:10px}
.msz-modal-body .msz-zone-row{padding:13px 2px;border-bottom:1px solid var(--border,#372a3f)}
.msz-modal-body .msz-kv{display:grid;grid-template-columns:125px 1fr;gap:10px;padding:9px 0;border-bottom:1px solid var(--border,#372a3f)}
.msz-modal-body .msz-table th,.msz-modal-body .msz-table td{text-align:left;padding:9px 8px;border-bottom:1px solid var(--border,#3c2d44);vertical-align:top}
.msz-modal-body .msz-modal-bg{position:fixed;inset:0;z-index:10050;display:grid;place-items:center;padding:clamp(12px,3vw,34px);overflow:hidden;background:radial-gradient(ellipse at 50% 48%,rgba(99,48,172,.24),transparent 58%),#08060a;backdrop-filter:blur(11px) saturate(1.15);animation:mszHoloBackdrop .24s ease-out both}
.msz-modal-body .msz-modal{position:relative;isolation:isolate;display:flex;flex-direction:column;width:min(980px,94vw);max-height:min(88vh,920px);min-height:180px;overflow:hidden;border:1px solid rgba(180,139,255,.82);border-radius:7px;background:linear-gradient(145deg,rgba(31,20,61,.985),#17121a 48%,#120e15);box-shadow:0 0 0 1px rgba(130,78,230,.3),0 0 20px rgba(161,91,255,.55),0 0 58px rgba(126,54,220,.38),0 34px 110px rgba(0,0,0,.72);animation:mszHoloPanel .48s cubic-bezier(.16,.82,.2,1) both}
.msz-modal-body .msz-modal-head{position:relative;z-index:1;flex:none;display:flex;justify-content:space-between;align-items:center;gap:18px;min-height:66px;padding:17px 24px 15px 27px;border-bottom:1px solid rgba(171,132,239,.3);background:linear-gradient(90deg,rgba(92,51,151,.23),#2e1c39 45%,rgba(92,51,151,.18));}
.msz-modal-body .msz-modal-body{position:relative;isolation:isolate;min-height:0;overflow:auto;padding:clamp(19px,2.6vw,31px);color:#f0eaff;background:radial-gradient(ellipse at 50% 0%,rgba(112,65,184,.28),transparent 48%),linear-gradient(180deg,#23182a,#151018);scrollbar-color:rgba(169,123,239,.55) #161019;scrollbar-width:thin}
.msz-modal-body .msz-modal-body .msz-kv{border:1px solid rgba(173,132,239,.34);background:linear-gradient(110deg,rgba(89,57,139,.24),#231928);box-shadow:inset 0 0 22px rgba(150,99,224,.07),0 5px 18px rgba(0,0,0,.15)}
.msz-modal-body .msz-modal-body .msz-table{border-color:rgba(173,132,239,.3);background:#161019}
.msz-modal-body .msz-modal-body .msz-table tbody tr{background:#2b1d34;transition:background .18s}
.msz-modal-body .msz-modal-body input:not([type=checkbox]):not([type=radio]),.msz-modal-body .msz-modal-body select,.msz-modal-body .msz-modal-body textarea{background:linear-gradient(145deg,#34203f,#1b151f);border:1px solid rgba(165,126,231,.42);color:#f4edff;box-shadow:inset 0 0 16px rgba(131,82,194,.08)}
.msz-modal-body /* Unified site card: details and its zones live together in one directory entry. */
.msz-site-card{padding:17px 0 15px;border-bottom:1px solid var(--border,#372a3f);min-width:0}
.msz-modal-body .msz-site-zones{margin-top:4px;padding:12px 14px;border:1px solid var(--border,#3f3048);border-radius:9px;background:rgba(255,255,255,.018)}
.msz-modal-body /* Supervisor Sites & Zones: 3D-first command view */
.msz-command-head{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;margin-bottom:16px;padding:2px 0 14px;border-bottom:1px solid #a67ac0}
.msz-modal-body .msz-command-head .msz-intro{max-width:720px;margin:7px 0 0;color:#bfaacb;font-size:12px;line-height:1.55}
.msz-modal-body .msz-command-head .msz-kicker{color:#c195da;font-size:9px;font-weight:800;letter-spacing:.17em}
.msz-modal-body .msz-command-stat{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:11px 13px;border:1px solid #a06ebc;border-radius:10px;background:linear-gradient(145deg,#291e2f,#18121b)}
.msz-modal-body .msz-command-stat span{font-size:9px;color:#b397c4;letter-spacing:.06em;text-transform:uppercase;text-align:right}
.msz-modal-body .msz-management-drawer{margin:12px 0;border:1px solid #a06ebc;border-radius:11px;background:#1a141d;overflow:hidden}
.msz-modal-body .msz-management-drawer>summary:after{content:"＋";color:#cda9e2;font-size:16px}
.msz-modal-body .msz-management-drawer>summary small{margin-left:auto;color:#aa8abd;font-size:10px;font-weight:500}
.msz-modal-body .msz-management-content{padding:0 14px 14px;border-top:1px solid #a06ebc}
.msz-modal-body .msz-command-head .msz-kicker{color:#be9dd2}
.msz-modal-body .msz-command-head .msz-intro{color:#b38cca}
.msz-modal-body .msz-site-command{position:relative;margin:12px 0 18px;padding:15px 16px 12px;border:1px solid #a150d0;border-radius:13px;overflow:hidden;background-color:#1d1422;background-image:linear-gradient(#8430b4 1px,transparent 1px),linear-gradient(90deg,#8430b4 1px,transparent 1px),linear-gradient(#8430b4 1px,transparent 1px),linear-gradient(90deg,#8430b4 1px,transparent 1px);background-size:112px 112px,112px 112px,22px 22px,22px 22px;box-shadow:0 22px 65px rgba(0,0,0,.25)}
.msz-modal-body .msz-site-command:before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,#612385,transparent 60%)}
.msz-modal-body .msz-site-command-title .msz-eyebrow{font-size:9px;letter-spacing:.18em;color:#bb97d0}
.msz-modal-body .msz-view-switch{display:flex;gap:4px;padding:3px;border:1px solid #aa61d4;border-radius:7px;background:#1b131f}
.msz-modal-body .msz-view-switch button{padding:7px 11px;border:0;border-radius:5px;background:transparent;color:#b58ccd;font-size:9px;font-weight:800;letter-spacing:.12em;cursor:pointer}
.msz-modal-body .msz-view-switch button.is-active{background:#401c55;color:#b87adc;box-shadow:inset 0 0 0 1px #a75ad3}
.msz-modal-body .msz-eyebrow{font-size:9px;font-weight:800;letter-spacing:.16em;color:#bb97d0}
.msz-modal-body .msz-site-address{font-size:11px;line-height:1.65;color:#c0a3d1;margin:0;overflow-wrap:anywhere}
.msz-modal-body .msz-team-line{font-size:11px;color:#d0bedb}
.msz-modal-body .msz-state-chip.inactive,.msz-modal-body .msz-state-chip.archived{color:#c5b3cf;border-color:#71438c;background:#7a4797}
.msz-modal-body .msz-scope-line{font-size:10px;color:#c0a2d2;margin:0}
.msz-modal-body .msz-plan-link{padding:0;border:0;background:none;color:#b473da;font-size:10px;font-weight:750;cursor:pointer;text-align:left}
.msz-modal-body .msz-boundary-label{position:relative;text-align:center;margin:0 auto 9px;padding:0 12px;color:#c6abd6;font-size:10px;letter-spacing:.16em}
.msz-modal-body .msz-site-plan{position:relative;min-height:330px;padding:14px;border:1px solid #602881;border-radius:8px;background:#211628;box-shadow:0 0 0 1px #7c2daa,0 0 38px #6b2793;overflow:hidden}
.msz-modal-body .msz-site-plan:before{content:"";position:absolute;inset:7px;border:2px solid #a455d2;border-radius:7px;clip-path:polygon(0 0,8% 0,8% 1%,92% 1%,92% 0,100% 0,100% 12%,99.7% 12%,99.7% 88%,100% 88%,100% 100%,92% 100%,92% 99.5%,8% 99.5%,8% 100%,0 100%,0 88%,.3% 88%,.3% 12%,0 12%);pointer-events:none}
.msz-modal-body .msz-plan-count{font-size:9px;color:#b473da;letter-spacing:.12em}
.msz-modal-body .msz-zone-block{position:relative;min-height:132px;display:flex;flex-direction:column;align-items:stretch;gap:7px;padding:12px 13px;border:2px solid #9c45ce;border-radius:10px;background:linear-gradient(145deg,#4e1e69,#351b44);color:#e5f7ff;text-align:left;cursor:pointer;overflow:hidden;animation:mszZoneArrive .48s both;animation-delay:calc(var(--zone-index)*45ms);transition:transform .2s,border-color .2s,box-shadow .2s}
.msz-modal-body .msz-zone-block:before{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 20%,#b676db 48%,transparent 72%);transform:translateX(-120%);animation:mszZoneScan 6s ease-in-out infinite;animation-delay:calc(var(--zone-index)*.3s);pointer-events:none}
.msz-modal-body .msz-zone-block:hover,.msz-modal-body .msz-zone-block:focus-visible{transform:translateY(-3px);border-color:#8bfff0;box-shadow:0 0 22px #a04ed0;outline:none}
.msz-modal-body .msz-zone-block.is-muted{border-color:#7c3f9f;background:#3a2348}
.msz-modal-body .msz-zone-index,.msz-modal-body .msz-zone-state{font-size:8px;letter-spacing:.12em;color:#be9dd2;text-transform:uppercase}
.msz-modal-body .msz-zone-floor,.msz-modal-body .msz-zone-team{position:relative;font-size:9px;color:#cab5d6;overflow-wrap:anywhere}
.msz-modal-body .msz-zone-block-foot{margin-top:auto;padding-top:8px;border-top:1px solid #b879dc;color:#c3a5d4;font-size:8px;letter-spacing:.06em}
.msz-modal-body .msz-zone-add,.msz-modal-body .msz-zone-empty{min-height:132px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border:2px dashed #3dd7ca;border-radius:10px;background:#271531;color:#af6ad7;cursor:pointer}
.msz-modal-body .msz-zone-add small,.msz-modal-body .msz-zone-empty small{font-size:9px;color:#c2a6d3}
.msz-modal-body .msz-zone-empty{grid-column:1/-1;border-color:#78369e;color:#b384ce;cursor:default}
.msz-modal-body .msz-zone-locked{grid-column:1/-1;min-height:220px;display:grid;place-items:center;color:#b899ca;font-size:12px}
.msz-modal-body .msz-territory-right{gap:13px;padding-left:15px;border-left:1px solid #a251d1}
.msz-modal-body .msz-territory-stat span{font-size:9px;color:#bf9fd1;line-height:1.4}
.msz-modal-body .msz-ops-dots{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-height:36px;padding:9px 12px;border:1px dashed #9d47ce;border-radius:22px;background:#1b131f}
.msz-modal-body .msz-ops-none{font-size:10px;color:#bf9fd1}
.msz-modal-body .msz-territory-right{grid-column:1/-1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-left:0;border-top:1px solid #a251d1;padding:12px 4px}
.msz-modal-body .msz-site-command{padding:17px 18px 18px;border-radius:16px;background-color:#1b1220;background-image:linear-gradient(#9539ca 1px,transparent 1px),linear-gradient(90deg,#9539ca 1px,transparent 1px),radial-gradient(ellipse at 52% 48%,#68268e,transparent 58%);background-size:52px 52px,52px 52px,auto;border:1px solid #a454d2;box-shadow:0 24px 70px rgba(0,0,0,.34),inset 0 0 55px #67268d}
.msz-modal-body .msz-site-command-top{padding:3px 2px 14px;border-bottom:1px solid #a557d2;margin-bottom:14px}
.msz-modal-body .msz-site-select-label{font-size:9px;font-weight:800;letter-spacing:.15em;color:#b687d1}
.msz-modal-body .msz-site-picker-trigger{display:flex;align-items:center;justify-content:space-between;gap:20px;width:100%;min-height:40px;padding:0 13px;border:1px solid #a75ad3;border-radius:8px;background:linear-gradient(120deg,#361848,#24162c);color:#e7f7ff;font-size:12px;font-weight:750;text-align:left;cursor:pointer;box-shadow:0 0 20px #8731b9;transition:border-color .18s,box-shadow .18s}
.msz-modal-body .msz-site-picker-trigger:hover,.msz-modal-body .msz-site-picker-trigger[aria-expanded=true]{border-color:#ad67d6;box-shadow:0 0 0 2px #a250d1,0 0 26px #8731b9}
.msz-modal-body .msz-site-picker-caret{color:#b779db;font-size:15px}
.msz-modal-body .msz-site-picker-menu{position:absolute;top:calc(100% + 8px);left:0;z-index:80;width:min(340px,82vw);padding:10px;border:1px solid #a455d2;border-radius:11px;background:#16101a;box-shadow:0 22px 60px rgba(0,0,0,.55),0 0 30px #802faf;backdrop-filter:blur(16px)}
.msz-modal-body .msz-site-search{width:100%;height:36px;padding:0 10px;border:1px solid #52286b;border-radius:6px;background:#1f1426;color:#e6f3ff;font-size:11px;outline:none}
.msz-modal-body .msz-site-search:focus{border-color:#a85dd4}
.msz-modal-body .msz-site-filter-row button{flex:1;padding:6px 3px;border:1px solid transparent;border-radius:5px;background:transparent;color:#ab78c9;font-size:8px;font-weight:800;letter-spacing:.07em;cursor:pointer}
.msz-modal-body .msz-site-filter-row button.is-active{border-color:#a251d1;background:#6d2795;color:#b676db}
.msz-modal-body .msz-site-option{display:flex;flex-direction:column;align-items:flex-start;gap:4px;width:100%;padding:9px 10px;border:1px solid transparent;border-radius:6px;background:#311d3d;color:#e4efff;text-align:left;cursor:pointer}
.msz-modal-body .msz-site-option:hover,.msz-modal-body .msz-site-option.is-selected{border-color:#a454d2;background:#461960}
.msz-modal-body .msz-site-option-meta{font-size:8px;color:#b284cd;letter-spacing:.08em}
.msz-modal-body .msz-site-no-results{padding:12px;color:#b185ca;font-size:10px}
.msz-modal-body .msz-site-plan{min-height:390px;padding:17px;background:linear-gradient(145deg,#22152a,#1b1220);border-color:#973ccb;box-shadow:inset 0 0 50px #622386,0 15px 42px rgba(0,0,0,.2)}
.msz-modal-body .msz-zone-block{min-height:150px;border-radius:9px;background:linear-gradient(145deg,#3d1952,#281732);box-shadow:inset 0 0 25px #9539ca}
.msz-modal-body .msz-zone-add{min-height:150px;border-style:dashed;background:#24152c;transition:background .2s,box-shadow .2s}
.msz-modal-body .msz-zone-add:hover{background:#3c1851;box-shadow:0 0 24px #9e49cf}
.msz-modal-body .msz-territory-right{grid-column:1;grid-template-columns:repeat(4,minmax(0,1fr));display:grid;border:0;border-top:1px solid #a251d1}
.msz-modal-body [class*="msz-"]{border-color:rgba(177,137,239,.34)}
.msz-modal-body [class*="msz-"]::before,.msz-modal-body [class*="msz-"]::after{--msz-accent:#a96aff}
