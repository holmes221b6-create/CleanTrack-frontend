/* MECHNAR Employee pages.
   Staff home uses the same command-workspace structure and visual system as
   Supervisor My Workspace, with Staff-scoped records and honest load states. */
(function () {
  "use strict";

  const pages = {
    "my-desk": { title: "My Desk", eyebrow: "EMPLOYEE HOME" },
    "qr-scanner": { title: "QR Scanner", eyebrow: "WORK VERIFICATION", description: "Scan an authorized operation, location or zone code." },
    "my-team": { title: "My Team", eyebrow: "TEAM DIRECTORY", description: "Your assigned team, Supervisor and permitted team information." },
    "teams": { title: "Teams", eyebrow: "TEAM DIRECTORY", description: "Your assigned team, Supervisor and permitted team information." },
    "my-performance": { title: "My Performance", eyebrow: "PERSONAL PERFORMANCE", description: "Your own evidence-based work metrics and review history." }
  };
  const esc = value => String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
  const dateValue = value => { if (!value) return null; const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d; };
  const statusOf = task => String(task.status || "").trim().toLowerCase().replace(/[ _]+/g, "-");
  const done = s => ["completed","complete","approved","verified","done","closed"].includes(s);
  const terminal = s => done(s) || ["cancelled","canceled","archived"].includes(s);
  const submitted = s => ["submitted","pending-review","awaiting-review","awaiting-approval"].includes(s);
  const rejected = s => ["rejected","needs-correction","returned"].includes(s);
  const dueOf = t => dateValue(t.due_at || t.deadline || t.scheduled_at);
  const overdue = t => {
    const s=statusOf(t), d=dueOf(t);
    return ["missed","overdue"].includes(s) || (d && d.getTime()<Date.now() && !done(s) && !submitted(s));
  };
  const labelDate = value => { const d=dateValue(value); return d ? d.toLocaleString(undefined,{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"}) : "No due date recorded"; };
  const api = () => window.CleanTrackApi || window.api || null;

  function bindNavigation(root) {
    if (root.__staffWorkspaceNavigationBound) return;
    root.__staffWorkspaceNavigationBound = true;
    root.addEventListener("click", event => {
      const origin = event.target instanceof Element ? event.target : null;
      const trigger = origin && origin.closest("[data-staff-page]");
      if (!trigger || !root.contains(trigger)) return;
      const target = trigger.dataset.staffPage;
      const navigation = window.CleanTrackNavigation;
      if (navigation && typeof navigation.setActivePage === "function") {
        event.preventDefault();
        event.stopPropagation();
        const opened = navigation.setActivePage(target, { origin: "workspace" });
        if (!opened) console.error("MECHNAR could not open Staff workspace destination:", target);
      }
    }, true);
  }

  function stat(label, value, note, target, alert) {
    return '<button type="button" class="mw-stat ' + (alert ? 'mw-stat-alert' : '') + '" data-staff-filter="' + esc(target) + '"><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong><small>' + esc(note) + '</small></button>';
  }
  function openOperationsSummary(rows, trigger) {
    document.getElementById("staff-operations-summary-overlay")?.remove();
    if (!document.getElementById("staff-operations-summary-styles")) {
      const style=document.createElement("style");
      style.id="staff-operations-summary-styles";
      style.textContent=`
        #staff-operations-summary-overlay{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(4,3,8,.76);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-sizing:border-box}
        #staff-operations-summary-dialog{width:min(560px,100%);max-height:min(760px,calc(100dvh - 48px));overflow:auto;box-sizing:border-box;padding:26px;border:1px solid rgba(177,139,215,.34);border-radius:18px;background:linear-gradient(145deg,#17121f 0%,#0b0910 72%);color:#f4f0f8;box-shadow:0 24px 90px rgba(0,0,0,.62)}
        #staff-operations-summary-dialog .staff-summary-heading{display:flex;align-items:flex-start;gap:18px;margin-bottom:22px}
        #staff-operations-summary-dialog .staff-summary-heading>div{min-width:0}
        #staff-operations-summary-dialog .staff-summary-eyebrow{font-size:10px;letter-spacing:.18em;color:#b99bd6;font-weight:700}
        #staff-operations-summary-dialog h2{margin:7px 0 5px;font-size:23px;line-height:1.2}
        #staff-operations-summary-dialog .staff-summary-subtitle{margin:0;color:#aaa1b4;font-size:13px}
        #staff-operations-summary-dialog .staff-summary-close{margin-left:auto;flex:0 0 36px;width:36px;height:36px;border:1px solid rgba(255,255,255,.14);border-radius:10px;background:rgba(255,255,255,.05);color:#fff;font-size:22px;cursor:pointer}
        #staff-operations-summary-dialog .staff-summary-rows{display:flex;flex-direction:column;border-top:1px solid rgba(255,255,255,.10)}
        #staff-operations-summary-dialog .staff-summary-row{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:16px 2px;border-bottom:1px solid rgba(255,255,255,.09)}
        #staff-operations-summary-dialog .staff-summary-row span{color:#c6bdce;font-size:14px}
        #staff-operations-summary-dialog .staff-summary-row strong{color:#fff;font-size:19px;font-weight:650;font-variant-numeric:tabular-nums}
        #staff-operations-summary-dialog .staff-summary-note{margin:18px 0 0;color:#8f8798;font-size:11px;line-height:1.5}
        #staff-operations-summary-dialog .staff-summary-loading,#staff-operations-summary-dialog .staff-summary-error{padding:18px 2px;color:#bdb4c7;font-size:13px;line-height:1.5}#staff-operations-summary-dialog .staff-summary-error{color:#f0a2a2}
        @media(max-width:520px){#staff-operations-summary-overlay{padding:14px}#staff-operations-summary-dialog{padding:20px;border-radius:14px}#staff-operations-summary-dialog h2{font-size:20px}}
      `;
      document.head.appendChild(style);
    }
    const overlay=document.createElement("div");
    overlay.id="staff-operations-summary-overlay";
    const rowMarkup=Array.isArray(rows)?rows.map(row=>'<div class="staff-summary-row"><span>'+esc(row.label)+'</span><strong>'+esc(row.value)+'</strong></div>').join(""):'<div class="staff-summary-loading" role="status">Loading your operations summary…</div>';
    overlay.innerHTML='<section id="staff-operations-summary-dialog" role="dialog" aria-modal="true" aria-labelledby="staff-operations-summary-title" tabindex="-1"><header class="staff-summary-heading"><div><div class="staff-summary-eyebrow">STAFF WORKSPACE</div><h2 id="staff-operations-summary-title">Operations Summary</h2><p class="staff-summary-subtitle">A breakdown of your assigned operations.</p></div><button type="button" class="staff-summary-close" aria-label="Close Operations Summary">×</button></header><div class="staff-summary-rows">'+rowMarkup+'</div><p class="staff-summary-note">Figures reflect the operations currently assigned to your account.</p></section>';
    const close=()=>{overlay.remove();document.removeEventListener("keydown",onKeyDown);if(trigger?.isConnected)trigger.focus();};
    const onKeyDown=event=>{if(event.key==="Escape")close();};
    overlay.addEventListener("click",event=>{if(event.target===overlay)close();});
    overlay.querySelector(".staff-summary-close").addEventListener("click",close);
    document.addEventListener("keydown",onKeyDown);
    document.body.appendChild(overlay);
    overlay.querySelector("#staff-operations-summary-dialog").focus();
  }

  function empty(message) { return '<div class="mw-empty">' + esc(message) + '</div>'; }
  function recordRows(items, emptyText) {
    if (!items.length) return empty(emptyText);
    return '<div class="mw-record-list">' + items.map(t => {
      const title=t.title || t.task_name || t.name || "Assigned operation";
      const status=overdue(t)?"Overdue":(t.status || "Pending");
      const zone=[t.location_name,t.zone_name].filter(Boolean).join(" · ");
      return '<article class="mw-record"><div><strong>' + esc(title) + '</strong><small>' + esc(zone || "Location details not recorded") + '</small><time>' + esc(labelDate(t.due_at || t.deadline || t.scheduled_at)) + '</time></div><span class="mw-status ' + (overdue(t)||rejected(statusOf(t))?'danger':'muted') + '">' + esc(status) + '</span></article>';
    }).join("") + '</div>';
  }

  async function renderDesk(root, user) {
    const currentApi=api();
    const name=String(user?.name || user?.full_name || user?.email || "there").trim().split(/\s+/)[0];
    const today=new Date();
    root.setAttribute("data-staff-workspace-root", "true");
    root.innerHTML =
      '<div class="mw-shell mw-command-shell staff-command-shell">' +
        '<header class="mw-welcome mw-command-header"><div class="mw-welcome-copy"><div class="mw-eyebrow">MECHNAR · STAFF WORKSPACE</div><h1>Welcome back, ' + esc(name) + '.</h1><p>Your personal operations, schedule and work status.</p></div>' +
        '<div class="mw-header-actions"><div class="mw-updated">PERSONAL WORKSPACE<span>' + esc(today.toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"})) + '</span></div><button type="button" class="mw-link-button" data-staff-open-summary>Operations Summary</button></div></header>' +
        '<div class="mw-loading" data-staff-loading role="status">Loading your assigned operations…</div>' +
        '<div data-staff-dashboard hidden></div>' +
      '</div>';
    const loading=root.querySelector("[data-staff-loading]");
    const host=root.querySelector("[data-staff-dashboard]");
    root.__staffSummaryRows = null;
    const summaryButton = root.querySelector("[data-staff-open-summary]");
    if (summaryButton) {
      // Bind to the actual button created by this render. This avoids
      // delegation through window/document, which can be interrupted by the
      // app's route-level capture handlers while the workspace is mounted.
      summaryButton.onclick = function (event) {
        event.preventDefault();
        event.stopPropagation();
        openOperationsSummary(root.__staffSummaryRows, summaryButton);
      };
    }
    if (!currentApi?.get) { loading.textContent="MECHNAR data service is unavailable. Refresh and try again."; loading.className="mw-error"; return; }
    try {
      const [taskResponse, performanceResponse] = await Promise.all([
        currentApi.get("operations?assigned_to_id=" + encodeURIComponent(user?.id || "")),
        currentApi.get("analytics/staff").catch(error => ({__error:error}))
      ]);
      if (!root.isConnected || !host.isConnected) return;
      const tasks = taskResponse && Array.isArray(taskResponse.operations)
        ? taskResponse.operations
        : null;
      if (!tasks) {
        throw new Error("The operations API returned an unexpected response. No zero values have been substituted.");
      }
      const performanceError=performanceResponse && performanceResponse.__error;
      const performance=performanceResponse && !performanceResponse.__error && typeof performanceResponse==="object" ? performanceResponse : null;
      const counts={
        assigned:tasks.length,
        pending:tasks.filter(t=>["pending","assigned","not-started",""].includes(statusOf(t))).length,
        progress:tasks.filter(t=>["in-progress","started","active"].includes(statusOf(t))).length,
        submitted:tasks.filter(t=>submitted(statusOf(t))).length,
        overdue:tasks.filter(overdue).length,
        completed:tasks.filter(t=>done(statusOf(t))).length
      };
      const open=tasks.filter(t=>!terminal(statusOf(t)));
      const urgent=tasks.filter(t=>!terminal(statusOf(t)) && (overdue(t)||rejected(statusOf(t))||["urgent","critical"].includes(String(t.priority||"").toLowerCase())));
      const upcoming=tasks.filter(t=>{const d=dueOf(t);return d&&d>=new Date(new Date().setHours(0,0,0,0))&&d<=new Date(Date.now()+7*86400000)&&!terminal(statusOf(t));}).sort((a,b)=>(dueOf(a)?.getTime()||Infinity)-(dueOf(b)?.getTime()||Infinity));
      const recent=tasks.slice().sort((a,b)=>(dateValue(b.updated_at||b.completed_at||b.created_at||b.scheduled_at)?.getTime()||0)-(dateValue(a.updated_at||a.completed_at||a.created_at||a.scheduled_at)?.getTime()||0)).slice(0,4);
      const attention=recordRows(urgent.slice(0,4),"No overdue, returned or urgent operations need attention.");
      const upcomingRows=recordRows(upcoming.slice(0,4),"No upcoming deadlines are recorded for the next seven days.");
      const recentRows=recordRows(recent,"No assigned operation records were returned.");
      const perf=performance
        ? '<div class="mw-workload-rows"><div><span>Completion rate</span><strong>'+(performance.compliance_pct==null?"—":esc(performance.compliance_pct)+"%")+'</strong></div><div><span>Completed</span><strong>'+esc(performance.completed??"—")+'</strong></div><div><span>Missed</span><strong>'+esc(performance.missed??"—")+'</strong></div><div><span>Total in 30 days</span><strong>'+esc(performance.total_tasks??"—")+'</strong></div></div>'
        : empty(performanceError?"Personal performance data could not be loaded.":"No performance records are available in the current 30-day reporting window.");
      root.__staffSummaryRows=[
        {label:"Assigned operations",value:counts.assigned},
        {label:"Pending",value:counts.pending},
        {label:"In progress",value:counts.progress},
        {label:"Submitted",value:counts.submitted},
        {label:"Overdue",value:counts.overdue},
        {label:"Completed",value:counts.completed}
      ];
      const openSummary=document.querySelector("#staff-operations-summary-overlay");
      if(openSummary){
        const rowsHost=openSummary.querySelector(".staff-summary-rows");
        if(rowsHost) rowsHost.innerHTML=root.__staffSummaryRows.map(row=>'<div class="staff-summary-row"><span>'+esc(row.label)+'</span><strong>'+esc(row.value)+'</strong></div>').join("");
      }
      const workload='<div class="mw-workload-rows"><div><span>Open operations</span><strong>'+open.length+'</strong></div><div><span>Due in 7 days</span><strong>'+upcoming.length+'</strong></div><div><span>Awaiting review</span><strong>'+counts.submitted+'</strong></div><div><span>Returned for correction</span><strong>'+tasks.filter(t=>rejected(statusOf(t))).length+'</strong></div></div>';
      host.innerHTML=
        '<section class="mw-command-layout staff-command-layout">' +
          '<aside class="mw-command-rail mw-command-left">' +
            '<section class="mw-rail-section"><h2>PRIORITY ALERTS</h2>'+attention+'</section>' +
            '<section class="mw-rail-section"><h2>UPCOMING OPERATIONS</h2>'+upcomingRows+'</section>' +
          '</aside>' +
          '<section class="mw-hub-stage staff-hub-stage" aria-label="Staff workspace destinations">' +
            '<div class="mw-hub-stars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
            '<div class="mw-platform-shadow"></div><div class="mw-platform"><span></span></div>' +
            '<button type="button" class="mw-hub-node mw-node-operations" data-staff-page="operations"><span class="mw-node-mark">'+counts.assigned+'</span><strong>My Operations</strong><small>'+counts.pending+' pending · '+counts.overdue+' overdue</small></button>' +
            '<button type="button" class="mw-hub-node mw-node-review" data-staff-page="qr-scanner"><span class="mw-node-building"><b>⌗</b></span><strong>QR Scanner</strong><small>Verify assigned work</small></button>' +
            '<button type="button" class="mw-hub-node mw-node-personnel" data-staff-page="my-activity"><span class="mw-node-building"><b>◷</b></span><strong>My Activity</strong><small>'+counts.completed+' completed records</small></button>' +
            '<button type="button" class="mw-hub-node mw-node-channel" data-staff-page="team-channel"><span class="mw-node-building mw-node-channel-icon"><b>•••</b></span><strong>Team Channel</strong><small>Announcements & instructions</small></button>' +
          '</section>' +
          '<aside class="mw-command-rail mw-command-right">' +
            '<section class="mw-completion-widget"><div class="mw-completion-copy"><h2>My completion rate</h2><p>'+counts.completed+' of '+counts.assigned+' assigned operations completed</p></div><div class="mw-completion-ring" style="--mw-progress:'+(counts.assigned?Math.round(counts.completed/counts.assigned*100):0)+'"><strong>'+(counts.assigned?Math.round(counts.completed/counts.assigned*100)+"%":"—")+'</strong></div></section>' +
            '<section class="mw-rail-section mw-pipeline"><h2>MY WORKLOAD</h2>'+workload+'</section>' +
          '</aside>' +
        '</section>' +
        '<footer class="mw-command-footer">' +
          '<section class="mw-footer-section"><div class="mw-footer-heading"><h2>RECENT ACTIVITY</h2><button type="button" class="mw-link-button" data-staff-page="my-activity">View activity →</button></div>'+recentRows+'</section>' +
          '<section class="mw-footer-section"><h2>MY PERFORMANCE</h2>'+perf+'<button type="button" class="mw-link-button" data-staff-page="my-performance">Open performance →</button></section>' +
          '<section class="mw-footer-section"><h2>TEAM UPDATES</h2>'+empty("Open Team Channel to view official announcements and instructions.")+'<button type="button" class="mw-link-button" data-staff-page="team-channel">Open Team Channel →</button></section>' +
          '<section class="mw-footer-section"><h2>QUICK ACTIONS</h2><div class="mw-quick-actions"><button type="button" class="mw-calendar-launch" data-staff-page="operations">My Operations</button><button type="button" class="mw-calendar-launch" data-staff-page="qr-scanner">Scan QR</button><button type="button" class="mw-calendar-launch" data-staff-page="report-problem">Report a Problem</button></div></section>' +
        '</footer>' +
      '</div>';
      loading.remove();
      host.hidden=false;
      host.querySelectorAll("[data-staff-filter]").forEach(button=>button.addEventListener("click",()=>{
        const target=button.dataset.staffFilter;
        const nav=window.CleanTrackNavigation;
        if(nav?.setActivePage) nav.setActivePage("operations",{origin:"workspace",filters:{status:target==="all"?null:target}});
      }));
      bindNavigation(root);
    } catch(error) {
      const summaryOverlay=document.getElementById("staff-operations-summary-overlay");
      if(summaryOverlay && root.isConnected && summaryOverlay.isConnected){
        const rowsHost=summaryOverlay.querySelector(".staff-summary-rows");
        if(rowsHost) rowsHost.innerHTML='<div class="staff-summary-error" role="alert">The operations summary could not be loaded. '+esc(error?.message||"Check your connection and try again.")+'</div>';
      }
      if (!root.isConnected) return;
      loading.className="mw-error";
      loading.innerHTML='<h2>Your Staff workspace could not load</h2><p>'+esc(error?.message||"The server did not return your assigned operations.")+'</p><button type="button" class="button button-secondary" data-staff-retry>Retry</button>';
      loading.querySelector("[data-staff-retry]")?.addEventListener("click",()=>renderDesk(root,user));
    }
  }


  function renderMyTeam(root,user) {
    const shell=document.createElement("section");
    shell.className="ct-employee-page ct-staff-team-page ct-staff-team-workspace";
    shell.innerHTML=
      '<header class="ct-employee-page-header ct-staff-team-topbar"><h1>Teams</h1><span class="ct-employee-desk-identity">'+esc(user?.name||user?.full_name||"Staff member")+'</span></header>'+
      '<div class="ct-staff-team-layout"><nav class="ct-staff-team-nav" aria-label="Team pages"></nav><main class="ct-staff-team-main"><header class="ct-staff-team-pagehead"><div><p class="ct-employee-eyebrow">YOUR TEAM</p><h2 data-team-page-title>Overview</h2><p data-team-page-description>Your team at a glance.</p></div></header><div class="ct-staff-team-pagebody" data-team-pagebody><div class="ct-staff-team-state" role="status" aria-label="Loading team information"></div></div></main></div>';
    root.replaceChildren(shell);
    const nav=shell.querySelector(".ct-staff-team-nav"),body=shell.querySelector("[data-team-pagebody]");
    const title=shell.querySelector("[data-team-page-title]"),description=shell.querySelector("[data-team-page-description]");
    const api=window.CleanTrackApi;
    const pages=[
      ["overview","Overview","Your team at a glance."],
      ["members","Team members","The active people assigned to your team."],
      ["operations","Team operations","Shared operations assigned to your team. Personal assignee details are not shown."],
      ["activity","Team activity","Recorded team and operation events."],
      ["performance","Team performance","Aggregate team progress based on recorded operation history."],
      ["locations","Locations & zones","Work areas assigned to your team."],
      ["announcements","Announcements","Official team instructions and updates."]
    ];
    const views=new Map();let activePage="overview",teamData=null;
    const safeUrl=value=>{try{const u=new URL(value,window.location.origin);return ["https:","http:"].includes(u.protocol)?u.href:""}catch(_){return ""}};
    const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
    const section=(heading,sub)=>{const n=node("section","ct-staff-team-section");const h=node("div","ct-staff-team-section-head");h.append(node("h3","",heading));if(sub)h.append(node("p","",sub));n.append(h);return n;};
    const empty=(text)=>node("p","ct-staff-team-empty",text);
    const metric=(label,value,note)=>{const n=node("article","ct-staff-team-stat");n.append(node("strong","",value??"—"),node("span","",label));if(note)n.append(node("small","",note));return n;};
    const date=value=>{if(!value)return "—";const d=new Date(value);return Number.isNaN(d.getTime())?"—":d.toLocaleString();};
    const status=value=>String(value||"Unknown").replaceAll("_"," ").replace(/\b\w/g,x=>x.toUpperCase());
    const table=(headers,rows)=>{
      const wrap=node("div","ct-staff-team-table-wrap"),t=node("table","ct-staff-team-table"),thead=node("thead"),tr=node("tr");
      headers.forEach(x=>tr.append(node("th","",x)));thead.append(tr);t.append(thead);
      const tb=node("tbody");
      if(!rows.length){const r=node("tr"),td=node("td","ct-staff-team-muted","No records are available.");td.colSpan=headers.length;r.append(td);tb.append(r);}
      rows.forEach(values=>{const r=node("tr");values.forEach(value=>r.append(node("td","",value??"—")));tb.append(r);});
      t.append(tb);wrap.append(t);return wrap;
    };
    const setPage=id=>{
      const page=pages.find(x=>x[0]===id);if(!page)return;
      activePage=id;title.textContent=page[1];description.textContent=page[2];
      views.forEach((view,key)=>{view.hidden=key!==id;});
      const overviewMode=id==="overview";
      shell.classList.toggle("is-team-overview",overviewMode);
      nav.hidden=overviewMode;
      shell.querySelector(".ct-staff-team-pagehead").hidden=overviewMode;
      nav.querySelectorAll("button").forEach(b=>{const active=b.dataset.page===id;b.classList.toggle("is-active",active);b.setAttribute("aria-current",active?"page":"false");});
    };
    pages.forEach(([id,label])=>{
      const b=document.createElement("button");b.type="button";b.className="ct-staff-team-navitem";b.textContent=label;b.dataset.page=id;b.addEventListener("click",()=>setPage(id));nav.append(b);
      const view=node("section","ct-staff-team-view");view.hidden=id!=="overview";views.set(id,view);body.append(view);
    });
    const renderError=message=>{const overview=views.get("overview");overview.replaceChildren();const state=node("div","ct-staff-team-state is-error",message);state.setAttribute("role","alert");const retry=node("button","ct-staff-team-button","Retry");retry.type="button";retry.onclick=load;state.append(retry);overview.append(state);setPage("overview");};
    const openPersonnelProfile=member=>{
      if(!member?.id)return;
      window.__mechnarPendingPersonnelProfileId=member.id;
      window.CleanTrackNavigation?.setActivePage?.("personnel",{returnPage:"teams"});
    };
    const contactCard=member=>{
      const card=node("article","ct-staff-team-person"),face=node("div","ct-staff-team-avatar");
      const src=safeUrl(member.avatar_url);if(src){const img=document.createElement("img");img.src=src;img.alt="";face.append(img);}else face.textContent=String(member.name||"?").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase();
      const info=node("button","ct-staff-team-person-info is-profile-link");info.type="button";info.setAttribute("aria-label","Open "+(member.name||"team member")+" profile in Personnel");info.append(node("strong","",member.name||"Team member"),node("span","",member.role+(member.is_team_leader?" · Team Leader":"")));if(member.is_current_user)info.append(node("small","","You"));info.addEventListener("click",()=>openPersonnelProfile(member));
      const actions=node("div","ct-staff-team-contact-actions");
      if(member.email){const a=node("a","ct-staff-team-button","Email");a.href="mailto:"+member.email;actions.append(a);}
      if(member.phone){const a=node("a","ct-staff-team-button","Call");a.href="tel:"+member.phone;actions.append(a);}
      if(!member.is_current_user&&member.email){const b=node("button","ct-staff-team-button is-primary","Message");b.type="button";b.onclick=async()=>{b.disabled=true;try{const result=await api.post("supervisor/personnel/staff/contacts",{email:member.email});if(!result.contact?.id)throw Error("The contact could not be opened.");window.__mechnarPendingPersonnelChatId=result.contact.id;window.CleanTrackNavigation?.setActivePage?.("personnel",{returnPage:"teams"});}catch(e){window.alert(e.message||"Could not open this contact.");}finally{b.disabled=false;}};actions.append(b);}
      card.append(face,info,actions);return card;
    };
    function openTeamOperationsPanel(operations,data){
      const overlay=node("div","ct-staff-ops-panel-backdrop");overlay.id="ct-staff-team-operations-panel";
      const panel=node("section","ct-staff-ops-panel");panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.setAttribute("aria-labelledby","ct-staff-ops-panel-title");
      const head=node("header","ct-staff-ops-panel-head"),heading=node("div","ct-staff-ops-panel-heading");
      heading.append(node("span","","TEAM WORKSPACE / OPERATIONS"),node("h2","","Team operations"),node("p","",operations.length+" recorded operations · team-wide view"));
      const close=node("button","ct-staff-ops-panel-close","×");close.type="button";close.setAttribute("aria-label","Close team operations");head.append(heading,close);
      const metrics=node("div","ct-staff-ops-panel-metrics"),overdue=operations.filter(op=>op.overdue_calculated||op.overdue).length,done=operations.filter(op=>op.completed).length;
      [[operations.length,"TOTAL"],[operations.length-done,"OPEN"],[overdue,"OVERDUE"],[done,"COMPLETED"]].forEach(([v,l])=>{const x=node("div","ct-staff-ops-panel-metric");x.append(node("strong","",v),node("span","",l));metrics.append(x);});
      const controls=node("div","ct-staff-ops-panel-controls"),search=node("input","");search.type="search";search.placeholder="Search operations…";search.setAttribute("aria-label","Search team operations");
      const select=document.createElement("select");select.setAttribute("aria-label","Filter operations");
      [["All operations",""],["Open","open"],["Overdue","overdue"],["Completed","completed"]].forEach(([l,v])=>{const o=node("option","",l);o.value=v;select.append(o);});controls.append(search,select);
      const list=node("div","ct-staff-ops-panel-list"),loc=new Map((data.locations||[]).map(x=>[String(x.id),x.name])),zones=new Map((data.zones||[]).map(x=>[String(x.id),x.name]));
      const draw=()=>{list.replaceChildren();const q=search.value.trim().toLowerCase();const rows=operations.filter(op=>{const late=Boolean(op.overdue_calculated||op.overdue),complete=Boolean(op.completed),st=String(op.status||"").toLowerCase();if(select.value==="open"&&(complete||["cancelled","canceled"].includes(st)))return false;if(select.value==="overdue"&&!late)return false;if(select.value==="completed"&&!complete)return false;return !q||[op.title,op.description,op.task_type,loc.get(String(op.location_id)),zones.get(String(op.zone_id))].filter(Boolean).join(" ").toLowerCase().includes(q);});
        if(!rows.length){list.append(node("p","ct-staff-ops-panel-empty","No operations match this search or filter."));return;}
        rows.forEach((op,i)=>{const late=Boolean(op.overdue_calculated||op.overdue),card=node("article","ct-staff-ops-detail-card"),top=node("div","ct-staff-ops-detail-head"),title=node("div","ct-staff-ops-detail-title");title.append(node("span","","OPERATION "+String(i+1).padStart(2,"0")),node("h3","",op.title||"Untitled operation"));const badge=node("span","ct-staff-ops-detail-status",late?"OVERDUE":op.completed?"COMPLETED":status(op.status).toUpperCase());if(late)badge.classList.add("is-overdue");if(op.completed)badge.classList.add("is-complete");top.append(title,badge);card.append(top);if(op.description)card.append(node("p","ct-staff-ops-detail-description",op.description));
          const grid=node("div","ct-staff-ops-detail-grid");[["STATUS",status(op.status)],["TYPE",op.task_type?status(op.task_type):"Not recorded"],["PRIORITY",op.priority?status(op.priority):"Not recorded"],["DUE DATE",op.due_at?date(op.due_at):"Not set"],["LOCATION",loc.get(String(op.location_id))||"Not assigned"],["ZONE",zones.get(String(op.zone_id))||"Not assigned"],["CREATED",op.created_at?date(op.created_at):"Not recorded"],["LAST UPDATED",op.updated_at?date(op.updated_at):"Not recorded"]].forEach(([l,v])=>{const f=node("div","ct-staff-ops-detail-field");f.append(node("span","",l),node("strong","",v));grid.append(f);});card.append(grid);list.append(card);});
        list.append(node("p","ct-staff-ops-panel-count","Showing "+rows.length+" of "+operations.length+" operations"));};
      search.addEventListener("input",draw);select.addEventListener("change",draw);draw();panel.append(head,metrics,controls,list);overlay.append(panel);document.body.append(overlay);
      const closePanel=()=>{overlay.classList.remove("is-open");document.removeEventListener("keydown",keyHandler);setTimeout(()=>overlay.remove(),180);};const keyHandler=e=>{if(e.key==="Escape")closePanel();};
      close.addEventListener("click",closePanel);overlay.addEventListener("click",e=>{if(e.target===overlay)closePanel();});document.addEventListener("keydown",keyHandler);requestAnimationFrame(()=>{overlay.classList.add("is-open");close.focus();});
    }

    function openTeamPerformancePanel(team,weekly,trigger){
      document.getElementById("ct-staff-team-performance-panel")?.remove();
      const total=Number(team.total_operation_count)||0,done=Number(team.completed_operation_count)||0,late=Number(team.overdue_operation_count)||0,rate=team.completion_rate==null?null:Number(team.completion_rate);
      const overlay=node("div","ct-staff-ops-panel-backdrop ct-staff-performance-backdrop");overlay.id="ct-staff-team-performance-panel";
      const panel=node("section","ct-staff-ops-panel ct-staff-performance-panel");panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.setAttribute("aria-labelledby","ct-staff-performance-title");
      const head=node("header","ct-staff-ops-panel-head"),heading=node("div","ct-staff-ops-panel-heading");
      const eyebrow=node("span","","TEAM WORKSPACE / PERFORMANCE"),title=node("h2","","Team performance");title.id="ct-staff-performance-title";heading.append(eyebrow,title,node("p","","Aggregate results across recorded team operations"));
      const close=node("button","ct-staff-ops-panel-close","×");close.type="button";close.setAttribute("aria-label","Close team performance");head.append(heading,close);
      const metrics=node("div","ct-staff-ops-panel-metrics");[[total,"TOTAL OPERATIONS"],[done,"COMPLETED"],[Math.max(0,total-done),"NOT COMPLETED"],[late,"OVERDUE"]].forEach(([v,l])=>{const m=node("div","ct-staff-ops-panel-metric");m.append(node("strong","",v),node("span","",l));metrics.append(m);});
      const rateBox=node("section","ct-staff-performance-rate"),rateCopy=node("div","");rateCopy.append(node("span","","OVERALL TEAM COMPLETION RATE"),node("strong","",rate==null?"—":rate+"%"),node("small","",rate==null?"No completion rate has been recorded.":done+" of "+total+" operations completed"));
      const track=node("div","ct-staff-performance-track"),fill=node("span","");fill.style.width=(rate==null?0:Math.max(0,Math.min(100,rate)))+"%";track.append(fill);rateBox.append(rateCopy,track);
      const history=node("section","ct-staff-performance-history"),historyHead=node("div","ct-staff-performance-history-head");historyHead.append(node("h3","","Weekly performance"),node("span","","TEAM TOTALS"));
      const wrap=node("div","ct-staff-performance-table"),tableEl=document.createElement("table"),thead=document.createElement("thead"),hr=document.createElement("tr");["Week","Created","Completed","On-time"].forEach(v=>{const th=document.createElement("th");th.textContent=v;hr.append(th);});thead.append(hr);tableEl.append(thead);
      const tbody=document.createElement("tbody"),rows=Array.isArray(weekly)?weekly:[];rows.forEach(item=>{const tr=document.createElement("tr"),onTime=item.compliance_rate??item.on_time_rate;[item.week_start,item.tasks_created??item.operations_created??"—",item.tasks_completed??item.operations_completed??"—",onTime==null?"—":onTime+"%"].forEach(v=>{const td=document.createElement("td");td.textContent=v??"—";tr.append(td);});tbody.append(tr);});
      if(!rows.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=4;td.textContent="No weekly performance history is available for this reporting period.";tr.append(td);tbody.append(tr);}tableEl.append(tbody);wrap.append(tableEl);history.append(historyHead,wrap);
      panel.append(head,metrics,rateBox,history);overlay.append(panel);document.body.append(overlay);
      const closePanel=()=>{overlay.classList.remove("is-open");document.removeEventListener("keydown",onKey);setTimeout(()=>overlay.remove(),180);if(trigger?.isConnected)trigger.focus();};
      const onKey=e=>{if(e.key==="Escape")closePanel();};close.addEventListener("click",closePanel);overlay.addEventListener("click",e=>{if(e.target===overlay)closePanel();});document.addEventListener("keydown",onKey);requestAnimationFrame(()=>{overlay.classList.add("is-open");close.focus();});
    }
    function renderAll(data){
      teamData=data;const t=data.team||{},operations=Array.isArray(data.operations)?data.operations:[],activity=Array.isArray(data.activity)?data.activity:[],performance=Array.isArray(data.performance)?data.performance:[];
      const overview=views.get("overview");overview.replaceChildren();
      const total=t.total_operation_count||0,completed=t.completed_operation_count||0;
      const completion=t.completion_rate==null?0:Number(t.completion_rate)||0;
      const identity=node("section","ct-staff-team-identity");
      const emblem=node("div","ct-staff-team-emblem",(String(t.name||"T").trim()[0]||"T").toUpperCase());
      const copy=node("div","ct-staff-team-identity-copy");
      copy.append(node("span","","ASSIGNED TEAM"),node("h2","",t.name||"Your team"),node("p","",t.description||""));
      const progress=node("div","ct-staff-team-progress");
      const progressHead=node("div","ct-staff-team-progress-head");progressHead.append(node("span","","TEAM COMPLETION"),node("strong","",t.completion_rate==null?"—":completion+"%"));
      const progressTrack=node("div","ct-staff-team-progress-track");
      for(let i=0;i<16;i++){const seg=node("span","");seg.classList.toggle("is-filled",t.completion_rate!=null&&i<Math.round(completion/100*16));progressTrack.append(seg);}
      progress.append(progressHead,progressTrack);
      identity.append(emblem,copy,progress,node("span","ct-staff-team-status",status(t.status)));overview.append(identity);

      const moduleGrid=node("div","ct-staff-team-dashboard");
      const openModule=id=>setPage(id);
      // Dashboard modules are display panels, not navigation controls.
      // Only the individual people inside the Team Members module are links.
      const module=(id,label,sub,visual,extraClass="")=>{
        const b=node("section","ct-staff-team-module "+extraClass);
        const head=node("span","ct-staff-team-module-head");
        const heading=node("span","ct-staff-team-module-title",label);
        head.append(heading);
        b.append(head,node("span","ct-staff-team-module-sub",sub),visual);
        return b;
      };
      const memberVisual=node("div","ct-staff-team-member-preview");
      (data.members||[]).slice(0,4).forEach(m=>{
        const person=node("button","ct-staff-team-mini-person is-profile-link");
        person.type="button";person.setAttribute("aria-label","Open "+(m.name||"team member")+" profile in Personnel");
        const avatar=node("span","ct-staff-team-mini-avatar",(String(m.name||"?").trim()[0]||"?").toUpperCase());
        person.append(avatar,node("span","",m.name||"Team member"));
        person.addEventListener("click",()=>openPersonnelProfile(m));memberVisual.append(person);
      });
      if(!memberVisual.childElementCount)memberVisual.append(empty("No active team members"));
      moduleGrid.append(module("members","Team members",(data.members||[]).length+" active people",memberVisual));

      const opsVisual=node("div","ct-staff-team-ops-preview");
      const dotCount=Math.min(33,Math.max(1,operations.length));
      for(let i=0;i<dotCount;i++){const dot=node("span","ct-staff-team-ops-dot");const op=operations[i];dot.classList.toggle("is-overdue",!!op?.overdue);dot.classList.toggle("is-complete",!!op?.completed);opsVisual.append(dot);}
      const opsMeta=node("span","ct-staff-team-module-foot",total+" recorded · "+(t.overdue_operation_count||0)+" overdue");
      const opsBlock=node("div","ct-staff-team-visual-stack");opsBlock.append(opsVisual,opsMeta);
      const opsModule=module("operations","Team operations",total+" recorded operations",opsBlock,"has-ops-tooltip");
      const tooltip=node("div","ct-staff-team-ops-tooltip");
      tooltip.setAttribute("role","tooltip");
      const tooltipHead=node("div","ct-staff-team-ops-tooltip-head");
      tooltipHead.append(node("strong","","TEAM OPERATIONS"),node("span","",total+" total"));
      tooltip.append(tooltipHead);
      const tooltipRows=node("div","ct-staff-team-ops-tooltip-list");
      const previewOperations=operations.slice(0,4);
      if(previewOperations.length){
        previewOperations.forEach(op=>{
          const row=node("div","ct-staff-team-ops-tooltip-row");
          const copy=node("div","ct-staff-team-ops-tooltip-copy");
          copy.append(node("strong","",op.title||op.task_name||"Untitled operation"));
          const meta=[status(op.status),op.priority?status(op.priority)+" priority":"",op.due_at?"Due "+date(op.due_at):""].filter(Boolean).join(" · ");
          copy.append(node("small","",meta||"No further details recorded"));
          const state=node("span","ct-staff-team-ops-tooltip-state",op.overdue?"OVERDUE":op.completed?"COMPLETED":status(op.status).toUpperCase());
          if(op.overdue)state.classList.add("is-overdue");
          if(op.completed)state.classList.add("is-complete");
          row.append(copy,state);tooltipRows.append(row);
        });
      }else{
        tooltipRows.append(node("p","ct-staff-team-ops-tooltip-empty","No team operations are currently recorded."));
      }
      tooltip.append(tooltipRows);
      if(operations.length>previewOperations.length){
        const more=node("button","ct-staff-team-ops-tooltip-more","+"+(operations.length-previewOperations.length)+" more operations");
        more.type="button";
        more.setAttribute("aria-label","Open all "+operations.length+" team operations");
        more.addEventListener("click",event=>{event.stopPropagation();openTeamOperationsPanel(operations,data);});
        tooltip.append(more);
      }
      opsModule.append(tooltip);
      tooltip.id="staff-team-operations-tooltip";
      opsModule.setAttribute("aria-describedby",tooltip.id);
      opsModule.classList.add("is-ops-openable");
      opsModule.setAttribute("role","button");
      opsModule.setAttribute("tabindex","0");
      opsModule.setAttribute("aria-label","Open all team operations");
      opsModule.addEventListener("click",event=>{if(!event.target.closest("button,a,input,select"))openTeamOperationsPanel(operations,data);});
      opsModule.addEventListener("keydown",event=>{if(event.target===opsModule&&(event.key==="Enter"||event.key===" ")){event.preventDefault();openTeamOperationsPanel(operations,data);}});
      moduleGrid.append(opsModule);

      const activityVisual=node("div","ct-staff-team-activity-preview");
      const recent=activity.slice(0,9);
      recent.forEach((entry,index)=>{
        const mark=node("span","ct-staff-team-activity-bar");
        const action=String(entry.action||"").toLowerCase();
        const height=18+((index*17+recent.length*9)%42);
        mark.style.height=height+"px";
        mark.classList.toggle("is-operation",/^(operation|task)\./.test(action));
        mark.title=(entry.actor_name||"System")+" · "+String(entry.action||"Team event").replace(/[._-]+/g," ");
        activityVisual.append(mark);
      });
      if(!recent.length)activityVisual.append(empty("No recorded team events"));
      const activityModule=module("activity","Team activity",activity.length+" recorded events · latest first",activityVisual);
      activityModule.classList.add("is-activity-openable");
      activityModule.setAttribute("role","button");
      activityModule.setAttribute("tabindex","0");
      activityModule.setAttribute("aria-label","Open team activity timeline");
      activityModule.setAttribute("aria-controls","staff-team-activity-view");
      activityModule.addEventListener("click",event=>{if(!event.target.closest("button,a,input,select"))openTeamActivityPanel(activitySection);});
      activityModule.addEventListener("keydown",event=>{if(event.target===activityModule&&(event.key==="Enter"||event.key===" ")){event.preventDefault();openTeamActivityPanel(activitySection);}});
      moduleGrid.append(activityModule);

      const perfVisual=node("div","ct-staff-team-performance-preview");
      const perfNumber=node("strong","",t.completion_rate==null?"—":completion+"%");
      const perfCaption=node("span","","team completion rate");
      const perfBars=node("div","ct-staff-team-performance-bars");
      performance.slice(-6).forEach(p=>{const bar=node("span","");const amount=Number(p.operations_completed)||0;bar.style.height=Math.max(5,Math.min(100,amount*12))+"%";perfBars.append(bar);});
      perfVisual.append(perfBars,perfNumber,perfCaption);
      const performanceModule=module("performance","Team performance","Overall team completion rate",perfVisual);
      performanceModule.classList.add("is-performance-openable");performanceModule.setAttribute("role","button");performanceModule.setAttribute("tabindex","0");performanceModule.setAttribute("aria-label","Open total team performance");
      performanceModule.addEventListener("click",event=>{if(!event.target.closest("button,a,input,select"))openTeamPerformancePanel(t,performance,performanceModule);});
      performanceModule.addEventListener("keydown",event=>{if(event.target===performanceModule&&(event.key==="Enter"||event.key===" ")){event.preventDefault();openTeamPerformancePanel(t,performance,performanceModule);}});
      moduleGrid.append(performanceModule);

      const placeVisual=node("div","ct-staff-team-location-preview");
      const hub=node("span","ct-staff-team-location-hub","⌂");placeVisual.append(hub);
      const branches=node("span","ct-staff-team-location-branches");
      for(let i=0;i<Math.min(3,(data.zones||[]).length);i++)branches.append(node("i",""));
      placeVisual.append(branches,node("span","ct-staff-team-location-caption",(data.locations||[]).length+" locations · "+(data.zones||[]).length+" zones"));
      moduleGrid.append(module("locations","Locations & zones",(data.locations||[]).length+" locations, "+(data.zones||[]).length+" zones",placeVisual));

      const announcementVisual=node("div","ct-staff-team-announcement-preview");
      const notice=node("span","ct-staff-team-notice-lines");for(let i=0;i<3;i++)notice.append(node("i",""));
      announcementVisual.append(notice,node("span","ct-staff-team-megaphone","◀"));
      moduleGrid.append(module("announcements","Announcements","Official team updates",announcementVisual));
      overview.append(moduleGrid);

      const summary=node("section","ct-staff-team-summary");
      summary.append(node("p","ct-staff-team-summary-label","OVERVIEW · YOU ARE HERE"));
      const metricGroups=node("div","ct-staff-team-summary-groups");
      const group=(label,items)=>{const g=node("div","ct-staff-team-summary-group");g.append(node("span","ct-staff-team-summary-group-label",label));const row=node("div","ct-staff-team-summary-items");items.forEach(([name,value,highlight])=>{const item=node("div","ct-staff-team-summary-item");item.append(node("strong",highlight?"is-highlight":"",value==null?"—":value),node("span","",name));row.append(item);});g.append(row);metricGroups.append(g);};
      group("CREW",[["Members",t.member_count],["Staff",t.staff_count],["Supervisors",t.supervisor_count]]);
      group("MISSIONS",[["Operations",total],["Active",t.active_operation_count],["Pending",t.pending_operation_count],["Overdue",t.overdue_operation_count,true],["Completed",completed],["Completion rate",t.completion_rate==null?"—":completion+"%"]]);
      group("TERRITORY",[["Locations",t.location_count],["Zones",t.zone_count]]);
      summary.append(metricGroups);overview.append(summary);

      const supervisorSection=section("Your Supervisor","Contact the person responsible for your team.");
      (data.supervisors||[]).forEach(member=>supervisorSection.append(contactCard(member)));
      if(!(data.supervisors||[]).length)supervisorSection.append(empty("No active Supervisor is currently listed."));
      overview.append(supervisorSection);
      const members=views.get("members");members.replaceChildren();const roster=section("Team directory",(data.members||[]).length+" active people assigned to this team.");
      const grid=node("div","ct-staff-team-roster");(data.members||[]).forEach(m=>grid.append(contactCard(m)));if(!grid.childElementCount)grid.append(empty("No active team members are listed."));roster.append(grid);members.append(roster);

      const opsView=views.get("operations");opsView.replaceChildren();const opsSection=section("Team operations",operations.length+" recorded operations · read-only");
      const filter=node("input","ct-staff-team-filter");filter.type="search";filter.placeholder="Search operations…";filter.setAttribute("aria-label","Search team operations");
      const statusFilter=document.createElement("select");statusFilter.className="ct-staff-team-filter";["All statuses","Pending","In progress","Submitted","Completed","Overdue","Cancelled"].forEach((label,i)=>{const o=node("option","",label);o.value=i?label.toLowerCase().replaceAll(" ","_"):"";statusFilter.append(o);});
      const opTableHost=node("div","");
      const drawOps=()=>{
        const q=filter.value.trim().toLowerCase();
        const selectedStatus=statusFilter.value;
        const rows=operations.filter(op=>{
          const text=String(op.title||"").toLowerCase()+" "+String(op.description||"").toLowerCase();
          if(q&&!text.includes(q))return false;
          if(!selectedStatus)return true;
          const current=String(op.status||"").toLowerCase().replaceAll(" ","_");
          if(selectedStatus==="overdue")return Boolean(op.overdue);
          if(selectedStatus==="in_progress")return ["in_progress","started","active"].includes(current);
          if(selectedStatus==="pending")return ["pending","created","assigned"].includes(current);
          if(selectedStatus==="submitted")return current==="submitted";
          if(selectedStatus==="completed")return Boolean(op.completed);
          if(selectedStatus==="cancelled")return ["cancelled","canceled"].includes(current);
          return true;
        });
        return rows.map(op=>[
          op.title||"Untitled operation",
          status(op.status)+(op.overdue?" · Overdue":""),
          status(op.priority),
          date(op.due_at)
        ]);
      };
      const repaintOps=()=>opTableHost.replaceChildren(table(["Operation","Status","Priority","Due"],drawOps()));
      filter.addEventListener("input",repaintOps);
      statusFilter.addEventListener("change",repaintOps);
      const controls=node("div","ct-staff-team-filters");
      controls.append(filter,statusFilter);
      opsSection.append(controls,opTableHost);
      repaintOps();
      opsView.append(opsSection);

      const activityView=views.get("activity");activityView.id="staff-team-activity-view";activityView.replaceChildren();
      const activitySection=section("Team activity","A chronological record of recorded events across your assigned team.");
      const activityToolbar=node("div","ct-staff-team-activity-toolbar");
      const activitySearch=node("input","ct-staff-team-filter");
      activitySearch.type="search";activitySearch.placeholder="Search people, operations or events…";activitySearch.setAttribute("aria-label","Search team activity");
      const activityFilters=node("div","ct-staff-team-activity-filters");
      const filterOptions=[["all","All activity"],["operations","Operations"],["team","Team changes"]];
      let selectedActivityFilter="all";
      const filterButtons=filterOptions.map(([key,label])=>{const button=node("button","ct-staff-team-activity-filter",label);button.type="button";button.dataset.activityFilter=key;button.setAttribute("aria-pressed",key==="all"?"true":"false");button.addEventListener("click",()=>{selectedActivityFilter=key;filterButtons.forEach(item=>{const active=item.dataset.activityFilter===key;item.classList.toggle("is-active",active);item.setAttribute("aria-pressed",active?"true":"false");});paintActivity();});activityFilters.append(button);return button;});
      activityToolbar.append(activitySearch,activityFilters);
      const activityResults=node("div","ct-staff-team-activity-results");
      const activityCount=node("p","ct-staff-team-activity-count");
      const actionText=value=>{const raw=String(value||"Team activity").replace(/^operation\./i,"").replace(/^task\./i,"").replace(/^team\./i,"").replace(/[._-]+/g," ").trim();const labels={"created":"Created","assigned":"Assigned","updated":"Updated","status changed":"Status changed","submitted":"Submitted","approved":"Approved","completed":"Completed","deleted":"Deleted","member added":"Member added","member removed":"Member removed"};return labels[raw.toLowerCase()]||status(raw||"Team activity");};
      const activityCategory=entry=>/^(operation|task)\./i.test(String(entry.action||""))?"operations":"team";
      const eventIcon=entry=>{const action=String(entry.action||"").toLowerCase();if(/complete|approve/.test(action))return "✓";if(/delete|remove|cancel/.test(action))return "−";if(/create|add|assign/.test(action))return "+";if(/submit/.test(action))return "↗";return activityCategory(entry)==="operations"?"↻":"◇";};
      const eventDetail=entry=>{const d=entry.details||{};const parts=[];const target=d.task_title||d.operation_title||d.name;if(target)parts.push(String(target));if(d.previous_status||d.new_status)parts.push((d.previous_status?status(d.previous_status):"—")+" → "+(d.new_status?status(d.new_status):"—"));if(d.message)parts.push(String(d.message));if(!parts.length&&d.description)parts.push(String(d.description));return parts.join(" · ")||"No additional details were recorded.";};
      const dayLabel=value=>{if(!value)return "Date not recorded";const parsed=new Date(value);if(Number.isNaN(parsed.getTime()))return "Date not recorded";const today=new Date();const start=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();const delta=Math.round((start(today)-start(parsed))/86400000);if(delta===0)return "Today";if(delta===1)return "Yesterday";return parsed.toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"short",year:parsed.getFullYear()===today.getFullYear()?undefined:"numeric"});};
      const paintActivity=()=>{
        const query=activitySearch.value.trim().toLowerCase();
        const filtered=activity.filter(entry=>{
          if(selectedActivityFilter!=="all"&&activityCategory(entry)!==selectedActivityFilter)return false;
          if(!query)return true;
          const details=entry.details||{};
          return [entry.actor_name,entry.action,details.task_title,details.operation_title,details.message,details.name,details.description,details.previous_status,details.new_status].some(value=>String(value||"").toLowerCase().includes(query));
        }).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
        activityResults.replaceChildren();
        activityCount.textContent=filtered.length+" of "+activity.length+" recorded events";
        if(!filtered.length){activityResults.append(empty(activity.length?"No events match your search or selected filter.":"No team activity has been recorded yet."));return;}
        const groups=new Map();
        filtered.forEach(entry=>{const label=dayLabel(entry.created_at);if(!groups.has(label))groups.set(label,[]);groups.get(label).push(entry);});
        groups.forEach((entries,label)=>{
          const group=node("section","ct-staff-team-activity-day");
          group.append(node("h4","ct-staff-team-activity-day-label",label));
          const timeline=node("div","ct-staff-team-activity-timeline");
          entries.forEach(entry=>{
            const category=activityCategory(entry),item=node("article","ct-staff-team-activity-item is-"+category);
            const marker=node("span","ct-staff-team-activity-marker",eventIcon(entry));marker.setAttribute("aria-hidden","true");
            const content=node("div","ct-staff-team-activity-content");
            const top=node("div","ct-staff-team-activity-top");
            const who=node("strong","ct-staff-team-activity-person",entry.actor_name||"System");
            const when=node("time","ct-staff-team-activity-time",entry.created_at?new Date(entry.created_at).toLocaleString():"Time not recorded");
            if(entry.created_at&&!Number.isNaN(new Date(entry.created_at).getTime()))when.dateTime=new Date(entry.created_at).toISOString();
            top.append(who,when);
            const headline=node("div","ct-staff-team-activity-headline");
            headline.append(node("span","ct-staff-team-activity-category",category==="operations"?"OPERATION":"TEAM"),node("strong","ct-staff-team-activity-action",actionText(entry.action)));
            content.append(top,headline,node("p","ct-staff-team-activity-detail",eventDetail(entry)));
            item.append(marker,content);timeline.append(item);
          });
          group.append(timeline);activityResults.append(group);
        });
      };
      activitySearch.addEventListener("input",paintActivity);
      activitySection.append(activityToolbar,activityCount,activityResults);paintActivity();
      const openTeamActivityPanel=content=>{
        if(document.getElementById("ct-staff-team-activity-panel"))return;
        const overlay=node("div","ct-staff-ops-panel-backdrop");overlay.id="ct-staff-team-activity-panel";
        const panel=node("section","ct-staff-ops-panel ct-staff-activity-panel");panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.setAttribute("aria-labelledby","ct-staff-activity-panel-title");
        const head=node("header","ct-staff-ops-panel-head"),heading=node("div","ct-staff-ops-panel-heading");
        heading.append(node("span","","TEAM WORKSPACE / ACTIVITY"),node("h2","","Team activity"),node("p","",activity.length+" recorded events · newest first"));
        const close=node("button","ct-staff-ops-panel-close","×");close.type="button";close.setAttribute("aria-label","Close team activity");heading.querySelector("h2").id="ct-staff-activity-panel-title";head.append(heading,close);
        const contentWrap=node("div","ct-staff-activity-panel-content");contentWrap.append(content);
        panel.append(head,contentWrap);overlay.append(panel);document.body.append(overlay);
        const closePanel=()=>{overlay.classList.remove("is-open");document.removeEventListener("keydown",keyHandler);setTimeout(()=>overlay.remove(),180);};
        const keyHandler=e=>{if(e.key==="Escape")closePanel();};
        close.addEventListener("click",closePanel);overlay.addEventListener("click",e=>{if(e.target===overlay)closePanel();});document.addEventListener("keydown",keyHandler);
        requestAnimationFrame(()=>{overlay.classList.add("is-open");close.focus();});
      };

      const perfView=views.get("performance");perfView.replaceChildren();const perfSection=section("Team performance","Aggregate team metrics only. Individual performance and member rankings are not available here.");
      const pstats=node("div","ct-staff-team-stats");pstats.append(metric("Total operations",t.total_operation_count),metric("Completed",t.completed_operation_count),metric("Overdue",t.overdue_operation_count),metric("Completion rate",t.completion_rate==null?"—":t.completion_rate+"%"));perfSection.append(pstats);
      perfSection.append(table(["Week","Created","Completed","On-time"],performance.map(p=>[p.week_start,p.operations_created,p.operations_completed,p.on_time_rate==null?"—":p.on_time_rate+"%"])));
      if(!performance.some(p=>p.operations_created||p.operations_completed))perfSection.append(empty("No operation history is available for the reporting period; no sample statistics are shown."));perfView.append(perfSection);

      const locations=views.get("locations");locations.replaceChildren();const placeSection=section("Locations & zones","Only locations and zones assigned to your team are shown.");
      const placeGrid=node("div","ct-staff-team-place-grid");(data.locations||[]).forEach(location=>{const card=node("article","ct-staff-team-place");card.append(node("h4","",location.name),node("p","",location.address||"Address not provided"));const related=(data.zones||[]).filter(z=>String(z.location_id)===String(location.id));card.append(node("small","",related.length?related.map(z=>z.name+(z.floor_label?" · "+z.floor_label:"")).join(" · "):"No zones recorded"));placeGrid.append(card);});
      const unassigned=(data.zones||[]).filter(z=>!(data.locations||[]).some(l=>String(l.id)===String(z.location_id)));if(unassigned.length){const card=node("article","ct-staff-team-place");card.append(node("h4","","Other assigned zones"),node("p","",unassigned.map(z=>z.name).join(" · ")));placeGrid.append(card);}
      if(!placeGrid.childElementCount)placeGrid.append(empty("No locations or zones are currently assigned."));placeSection.append(placeGrid);locations.append(placeSection);
      const ann=views.get("announcements");ann.replaceChildren();const annSection=section("Team announcements","Official notices, pinned instructions, voice announcements and acknowledgements are managed in Team Channel.");
      const openChannel=node("button","ct-staff-team-button is-primary","Open Team Channel →");openChannel.type="button";openChannel.dataset.openTeamChannel="true";openChannel.onclick=()=>window.CleanTrackNavigation?.setActivePage?.("team-channel");annSection.append(empty("Open Team Channel to read published team announcements and instructions."),openChannel);ann.append(annSection);
      const whatsapp=safeUrl(t.whatsapp_group_url);if(whatsapp){const channel=node("a","ct-staff-team-button","Open team WhatsApp");channel.href=whatsapp;channel.target="_blank";channel.rel="noopener noreferrer";overview.append(channel);}
    }
    async function load(){
      // Keep the page-view elements mounted. Replacing the pagebody here
      // detached every view from the DOM, so navigation changed hidden states
      // on detached nodes and the internal pages appeared not to open.
      const overview=views.get("overview");
      overview.replaceChildren(node("div","ct-staff-team-state","Loading your team information…"));
      try{
        if(!api?.get)throw Error("MECHNAR data service is unavailable.");
        const data=await api.get("teams/staff/mine");
        if(!shell.isConnected)return;
        if(!data.team){
          overview.replaceChildren(empty("You are not currently assigned to an active team. Contact your organisation's Admin or Supervisor."));
          setPage("overview");
          return;
        }
        renderAll(data);
        setPage(activePage);
      }catch(error){
        const state=node("div","ct-staff-team-state is-error",error?.message||"Your team information could not be loaded.");
        state.setAttribute("role","alert");
        const retry=node("button","ct-staff-team-button","Retry");
        retry.type="button";
        retry.onclick=load;
        state.append(retry);
        overview.replaceChildren(state);
        setPage("overview");
      }
    }
    setPage("overview");load();
  }

  function render(root,pageId,user) {
    if (!root) return false;
    const config=pages[pageId];
    if (!config) return false;
    if (pageId==="my-desk") { renderDesk(root,user||{}); return true; }
    if (pageId==="teams" || pageId==="my-team") { renderMyTeam(root,user||{}); return true; }
    const page=document.createElement("section");
    page.className="mw-shell";
    page.innerHTML='<header class="mw-welcome"><div class="mw-welcome-copy"><div class="mw-eyebrow">'+esc(config.eyebrow)+'</div><h1>'+esc(config.title)+'</h1><p>'+esc(config.description||"")+'</p></div></header><section class="mw-card">'+empty("This Staff workspace section is not connected yet.")+'</section>';
    root.replaceChildren(page);
    return true;
  }
  window.MechnarEmployeePages=Object.freeze({render});
})();
