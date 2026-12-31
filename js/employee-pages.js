/* MECHNAR Employee pages.
   Staff home uses the same command-workspace structure and visual system as
   Supervisor My Workspace, with Staff-scoped records and honest load states. */
(function () {
  "use strict";

  const pages = {
    "my-desk": { title: "My Desk", eyebrow: "EMPLOYEE HOME" },
    "qr-scanner": { title: "QR Scanner", eyebrow: "WORK VERIFICATION", description: "Scan an authorized operation, location or zone code." },
    "my-team": { title: "My Team", eyebrow: "TEAM DIRECTORY", description: "Your assigned team, Supervisor and permitted team information." },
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
    root.innerHTML =
      '<div class="mw-shell mw-command-shell staff-command-shell">' +
        '<header class="mw-welcome mw-command-header"><div class="mw-welcome-copy"><div class="mw-eyebrow">MECHNAR · STAFF WORKSPACE</div><h1>Welcome back, ' + esc(name) + '.</h1><p>Your personal operations, schedule and work status.</p></div>' +
        '<div class="mw-header-actions"><div class="mw-updated">PERSONAL WORKSPACE<span>' + esc(today.toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"})) + '</span></div></div></header>' +
        '<div class="mw-loading" data-staff-loading role="status">Loading your assigned operations…</div>' +
        '<div data-staff-dashboard hidden></div>' +
      '</div>';
    const loading=root.querySelector("[data-staff-loading]");
    const host=root.querySelector("[data-staff-dashboard]");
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
      const statGrid='<section class="mw-stat-grid">' +
        stat("Assigned operations",counts.assigned,"All assigned records","all") +
        stat("Pending",counts.pending,"Not yet started","pending") +
        stat("In progress",counts.progress,"Currently active","in-progress") +
        stat("Submitted",counts.submitted,"Waiting for review","submitted") +
        stat("Overdue",counts.overdue,"Requires attention","overdue",counts.overdue>0) +
        stat("Completed",counts.completed,"Recorded as complete","completed") +
      '</section>';
      const attention=recordRows(urgent.slice(0,4),"No overdue, returned or urgent operations need attention.");
      const upcomingRows=recordRows(upcoming.slice(0,4),"No upcoming deadlines are recorded for the next seven days.");
      const recentRows=recordRows(recent,"No assigned operation records were returned.");
      const perf=performance
        ? '<div class="mw-workload-rows"><div><span>Completion rate</span><strong>'+(performance.compliance_pct==null?"—":esc(performance.compliance_pct)+"%")+'</strong></div><div><span>Completed</span><strong>'+esc(performance.completed??"—")+'</strong></div><div><span>Missed</span><strong>'+esc(performance.missed??"—")+'</strong></div><div><span>Total in 30 days</span><strong>'+esc(performance.total_tasks??"—")+'</strong></div></div>'
        : empty(performanceError?"Personal performance data could not be loaded.":"No performance records are available in the current 30-day reporting window.");
      const workload='<div class="mw-workload-rows"><div><span>Open operations</span><strong>'+open.length+'</strong></div><div><span>Due in 7 days</span><strong>'+upcoming.length+'</strong></div><div><span>Awaiting review</span><strong>'+counts.submitted+'</strong></div><div><span>Returned for correction</span><strong>'+tasks.filter(t=>rejected(statusOf(t))).length+'</strong></div></div>';
      host.innerHTML=statGrid+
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
      if (!root.isConnected) return;
      loading.className="mw-error";
      loading.innerHTML='<h2>Your Staff workspace could not load</h2><p>'+esc(error?.message||"The server did not return your assigned operations.")+'</p><button type="button" class="button button-secondary" data-staff-retry>Retry</button>';
      loading.querySelector("[data-staff-retry]")?.addEventListener("click",()=>renderDesk(root,user));
    }
  }

  function render(root,pageId,user) {
    if (!root) return false;
    const config=pages[pageId];
    if (!config) return false;
    if (pageId==="my-desk") { renderDesk(root,user||{}); return true; }
    const page=document.createElement("section");
    page.className="mw-shell";
    page.innerHTML='<header class="mw-welcome"><div class="mw-welcome-copy"><div class="mw-eyebrow">'+esc(config.eyebrow)+'</div><h1>'+esc(config.title)+'</h1><p>'+esc(config.description||"")+'</p></div></header><section class="mw-card">'+empty("This Staff workspace section is not connected yet.")+'</section>';
    root.replaceChildren(page);
    return true;
  }
  window.MechnarEmployeePages=Object.freeze({render});
})();
