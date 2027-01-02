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
    shell.className="ct-employee-page ct-staff-team-page";
    shell.innerHTML=
      '<header class="ct-employee-page-header"><div class="ct-employee-page-copy"><p class="ct-employee-eyebrow">YOUR TEAM</p><h1>My Team</h1><p class="ct-employee-page-description">Your assigned team, Supervisor and the people you work with.</p></div><span class="ct-employee-desk-identity">'+esc(user?.name||user?.full_name||"Staff member")+'</span></header>'+
      '<div class="ct-staff-team-content"><div class="ct-staff-team-state" role="status">Loading your team information…</div></div>';
    root.replaceChildren(shell);
    const content=shell.querySelector(".ct-staff-team-content");
    const api=window.CleanTrackApi;
    const safeUrl=value=>{try{const u=new URL(value,window.location.origin);return ["https:","http:"].includes(u.protocol)?u.href:""}catch(_){return ""}};
    const avatar=(member)=>{
      const src=safeUrl(member.avatar_url);
      return src?'<img src="'+esc(src)+'" alt="">':'<span>'+esc((member.name||"?").trim().split(/\\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase())+'</span>';
    };
    const connectAndMessage=async member=>{
      if(!member.email){window.alert("This team member does not have a work email recorded.");return;}
      try{
        const result=await api.post("supervisor/personnel/staff/contacts",{email:member.email});
        const contact=result.contact;
        if(!contact?.id)throw new Error("The contact connection could not be opened.");
        window.__mechnarPendingPersonnelChatId=contact.id;
        window.CleanTrackNavigation?.setActivePage?.("personnel");
      }catch(error){window.alert(error?.message||"Could not open this contact. Try again.");}
    };
    const renderState=(message,error=false)=>{
      content.replaceChildren();
      const state=document.createElement("div");
      state.className="ct-staff-team-state"+(error?" is-error":"");
      state.setAttribute("role",error?"alert":"status");
      state.textContent=message;
      if(error){const retry=document.createElement("button");retry.type="button";retry.className="ct-staff-team-button";retry.textContent="Retry";retry.addEventListener("click",load);state.append(retry);}
      content.append(state);
    };
    const section=(title,sub)=>{
      const node=document.createElement("section");node.className="ct-staff-team-section";
      const head=document.createElement("div");head.className="ct-staff-team-section-head";
      const h=document.createElement("h2");h.textContent=title;head.append(h);
      if(sub){const p=document.createElement("p");p.textContent=sub;head.append(p);}
      node.append(head);return node;
    };
    const contactCard=(member,isSupervisor)=>{
      const card=document.createElement("article");card.className="ct-staff-team-person"+(isSupervisor?" is-supervisor":"");
      const face=document.createElement("div");face.className="ct-staff-team-avatar";face.innerHTML=avatar(member);
      const info=document.createElement("div");info.className="ct-staff-team-person-info";
      const name=document.createElement("strong");name.textContent=member.name||"Team member";
      const role=document.createElement("span");role.textContent=isSupervisor?(member.is_team_leader?"Team Supervisor · Team Leader":"Team Supervisor"):(member.is_team_leader?"Team Leader":"Team Member");
      info.append(name,role);
      if(member.is_current_user){const you=document.createElement("small");you.textContent="You";info.append(you);}
      const actions=document.createElement("div");actions.className="ct-staff-team-contact-actions";
      if(member.email){const email=document.createElement("a");email.className="ct-staff-team-button";email.href="mailto:"+member.email;email.textContent="Email";actions.append(email);}
      if(member.phone){const phone=document.createElement("a");phone.className="ct-staff-team-button";phone.href="tel:"+member.phone;phone.textContent="Call";actions.append(phone);}
      if(!member.is_current_user){const message=document.createElement("button");message.type="button";message.className="ct-staff-team-button is-primary";message.textContent="Message";message.addEventListener("click",()=>connectAndMessage(member));actions.append(message);}
      if(!actions.childElementCount){const muted=document.createElement("span");muted.className="ct-staff-team-muted";muted.textContent="No contact details available";actions.append(muted);}
      card.append(face,info,actions);return card;
    };
    async function load(){
      renderState("Loading your team information…");
      try{
        const data=await api.get("teams/staff/mine");
        content.replaceChildren();
        if(!data.team){
          const empty=section("Team assignment","Your team will appear here once an Admin or Supervisor assigns you.");
          const note=document.createElement("p");note.className="ct-staff-team-empty";note.textContent="You are not currently assigned to an active team. Contact your organisation's Admin or Supervisor for assistance.";
          empty.append(note);content.append(empty);return;
        }
        const team=data.team;
        const overview=section("Team overview","Your assigned team and its shared work areas.");
        const identity=document.createElement("div");identity.className="ct-staff-team-identity";
        const title=document.createElement("div");title.className="ct-staff-team-identity-copy";
        const eyebrow=document.createElement("span");eyebrow.textContent="ASSIGNED TEAM";
        const name=document.createElement("h2");name.textContent=team.name||"Your team";
        const description=document.createElement("p");description.textContent=team.description||"No team description has been provided.";
        title.append(eyebrow,name,description);
        const badge=document.createElement("span");badge.className="ct-staff-team-status";badge.textContent=team.status==="active"?"Active":"Inactive";
        identity.append(title,badge);overview.append(identity);
        const stats=document.createElement("div");stats.className="ct-staff-team-stats";
        [[ "Team members",team.member_count ],["Staff",team.staff_count],["Supervisors",team.supervisor_count],["Locations",team.location_count],["Zones",team.zone_count]].forEach(([label,value])=>{
          const item=document.createElement("div");item.className="ct-staff-team-stat";
          const val=document.createElement("strong");val.textContent=String(value??0);
          const cap=document.createElement("span");cap.textContent=label;item.append(val,cap);stats.append(item);
        });
        overview.append(stats);content.append(overview);

        const supervisors=Array.isArray(data.supervisors)?data.supervisors:[];
        const supervisorSection=section("Your Supervisor","Contact the person responsible for your team.");
        if(supervisors.length)supervisors.forEach(member=>supervisorSection.append(contactCard(member,true)));
        else {const note=document.createElement("p");note.className="ct-staff-team-empty";note.textContent="No active Supervisor is currently listed in this team's membership.";supervisorSection.append(note);}
        content.append(supervisorSection);

        const members=Array.isArray(data.members)?data.members:[];
        const roster=section("Team members",members.length+" active people assigned to this team.");
        const rosterGrid=document.createElement("div");rosterGrid.className="ct-staff-team-roster";
        members.filter(member=>String(member.role||"").toLowerCase()==="staff").forEach(member=>rosterGrid.append(contactCard(member,false)));
        if(!rosterGrid.childElementCount){const note=document.createElement("p");note.className="ct-staff-team-empty";note.textContent="No other active Staff members are currently listed.";rosterGrid.append(note);}
        roster.append(rosterGrid);content.append(roster);

        const locations=Array.isArray(data.locations)?data.locations:[];
        const zones=Array.isArray(data.zones)?data.zones:[];
        const places=section("Assigned work areas","Locations and zones associated with your team.");
        const placeGrid=document.createElement("div");placeGrid.className="ct-staff-team-place-grid";
        locations.forEach(location=>{
          const card=document.createElement("article");card.className="ct-staff-team-place";
          const h=document.createElement("h3");h.textContent=location.name;
          const address=document.createElement("p");address.textContent=location.address||"Address not provided";
          const related=zones.filter(zone=>String(zone.location_id)===String(location.id));
          const zoneLine=document.createElement("small");zoneLine.textContent=related.length?related.map(zone=>zone.name+(zone.floor_label?" · "+zone.floor_label:"")).join("  •  "):"No zones recorded";
          card.append(h,address,zoneLine);placeGrid.append(card);
        });
        const unassigned=zones.filter(zone=>!locations.some(location=>String(location.id)===String(zone.location_id)));
        if(unassigned.length){
          const card=document.createElement("article");card.className="ct-staff-team-place";
          const h=document.createElement("h3");h.textContent="Other assigned zones";const p=document.createElement("p");p.textContent=unassigned.map(zone=>zone.name).join(" · ");card.append(h,p);placeGrid.append(card);
        }
        if(!placeGrid.childElementCount){const note=document.createElement("p");note.className="ct-staff-team-empty";note.textContent="No locations or zones have been assigned to this team yet.";placeGrid.append(note);}
        places.append(placeGrid);content.append(places);

        const whatsapp=safeUrl(team.whatsapp_group_url);
        if(whatsapp){
          const channel=section("Team communication","Use your organisation's configured WhatsApp group for quick team coordination.");
          const link=document.createElement("a");link.className="ct-staff-team-button is-primary";link.href=whatsapp;link.target="_blank";link.rel="noopener noreferrer";link.textContent="Open Team WhatsApp";
          channel.append(link);content.append(channel);
        }
      }catch(error){renderState(error?.message||"Your team information could not be loaded.",true);}
    }
    load();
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
