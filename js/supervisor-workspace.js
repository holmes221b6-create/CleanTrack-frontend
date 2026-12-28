(function () {
  "use strict";

  const api = window.CleanTrackApi;
  const nav = window.CleanTrackNavigation;
  if (!api) return;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));

  const dateValue = (value) => {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const dateLabel = (value, options) => {
    const d = dateValue(value);
    return d ? new Intl.DateTimeFormat(undefined, options || { month: "short", day: "numeric", year: "numeric" }).format(d) : "No deadline";
  };
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

  function card(title, content, cls) {
    return '<section class="mw-card ' + (cls || "") + '"><div class="mw-card-head"><h2>' + esc(title) + '</h2></div>' + content + '</section>';
  }
  function empty(text) { return '<div class="mw-empty">' + esc(text) + '</div>'; }

  async function render(root) {
    root.innerHTML = '<div class="mw-loading" role="status">Loading your workspace from MECHNAR…</div>';
    try {
      // Prevent a stalled primary endpoint from leaving the workspace loading forever.
      let timeoutId;
      const workspaceRequest = Promise.race([
        api.get("supervisor/workspace"),
        new Promise((_, reject) => {
          timeoutId = window.setTimeout(() => reject(new Error("The workspace server is taking too long to respond. Check your connection and retry.")), 20000);
        })
      ]);
      const results = await Promise.all([
        workspaceRequest,
        api.get("announcements").catch(() => ({ announcements: [], unavailable: true }))
      ]).finally(() => window.clearTimeout(timeoutId));
      const data = results[0];
      const announcementResponse = results[1];
      if (!data || !data.team || !data.metrics) throw new Error("The workspace response was incomplete.");
      data.announcements = Array.isArray(announcementResponse.announcements) ? announcementResponse.announcements : [];
      data.announcementsUnavailable = Boolean(announcementResponse.unavailable);
      paint(root, data);
    } catch (error) {
      root.innerHTML = '<section class="mw-error"><h2>Workspace data unavailable</h2><p>' +
        esc(error.message || "The server could not load your team's records.") +
        '</p><button type="button" class="button button-secondary" data-mw-retry>Retry</button></section>';
      root.querySelector("[data-mw-retry]")?.addEventListener("click", () => render(root));
    }
  }

  function paint(root, data) {
    const user = window.CleanTrackAuth?.getCurrentUser?.() || {};
    const name = user.name || data.supervisor?.name || "there";
    const greetingIdentity = String(user?.id || user?.email || "current").toLowerCase();
    const pendingGreetingKey = "mechnar.workspace-greeting-pending." + greetingIdentity;
    const greetingKey = "mechnar.workspace-greeting-shown." + greetingIdentity;
    let showWorkspaceGreeting = false;
    try {
      showWorkspaceGreeting = sessionStorage.getItem(pendingGreetingKey) === "1" &&
        sessionStorage.getItem(greetingKey) !== "1";
      if (showWorkspaceGreeting) {
        sessionStorage.setItem(greetingKey, "1");
        sessionStorage.removeItem(pendingGreetingKey);
      }
    } catch (_) { showWorkspaceGreeting = false; }
    const greeting = "Welcome back";
    const metrics = data.metrics;
    const operations = Array.isArray(data.operations) ? data.operations : [];
    const members = Array.isArray(data.members) ? data.members : [];
    const activity = Array.isArray(data.activity) ? data.activity : [];
    const announcements = (Array.isArray(data.announcements) ? data.announcements : []).filter(a => a.status === "published");
    const norm = value => String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    const newestFirst = (a,b) => (dateValue(b.updated_at || b.created_at || b.published_at || b.due_at)?.getTime() || 0) - (dateValue(a.updated_at || a.created_at || a.published_at || a.due_at)?.getTime() || 0);
    announcements.sort(newestFirst);
    const recentActivity = activity.slice().sort(newestFirst).slice(0,3);
    const closed = new Set(["completed","approved","verified","cancelled","canceled"]);
    const now = new Date();
    const todayStart = startOfDay(now);
    const tomorrow = addDays(todayStart, 1);
    const weekEnd = addDays(todayStart, 7);
    const due = op => dateValue(op.due_at);
    const isOverdue = op => Boolean(op.overdue) && !closed.has(norm(op.status));
    const isToday = op => { const d=due(op); return d && d>=todayStart && d<tomorrow; };
    const reviewItems = operations.filter(o => ["submitted","pending_review","awaiting_review"].includes(norm(o.status))).sort(newestFirst);
    const attention = operations.filter(o => isOverdue(o) || ["blocked","rejected"].includes(norm(o.status))).sort(newestFirst);
    const isBlocked = op => ["blocked","rejected"].includes(norm(op.status));
    const priorityRank = op => {
      if (isOverdue(op)) return 0;
      if (isBlocked(op)) return 1;
      const rank = {urgent:2,high:3,normal:4,low:5};
      return rank[norm(op.priority)] ?? 6;
    };
    // Include urgent/high work due within seven days, not only work due today.
    const priorities = operations.filter(o => {
      const d = due(o);
      return !closed.has(norm(o.status)) && (
        isOverdue(o) || isBlocked(o) ||
        (d && d >= todayStart && d < weekEnd && ["urgent","high"].includes(norm(o.priority)))
      );
    }).sort((a,b) => {
      const rankDiff = priorityRank(a) - priorityRank(b);
      return rankDiff || ((due(a)?.getTime() || Infinity) - (due(b)?.getTime() || Infinity));
    });
    const upcoming = operations.filter(o => {
      const d=due(o); return d && d>=tomorrow && d<weekEnd && !closed.has(norm(o.status));
    }).sort((a,b)=>due(a)-due(b));
    const assignedWork = operations.filter(o => o.assigned_to_id || o.assigned_to_name);
    const completion = metrics.completion_rate == null ? "—" : metrics.completion_rate + "%";
    const workloadItems = [
      { label: "Pending", value: Number(metrics.pending || 0), key: "pending" },
      { label: "In progress", value: Number(metrics.in_progress || 0), key: "progress" },
      { label: "Submitted", value: Number(metrics.submitted || 0), key: "submitted" },
      { label: "Completed", value: Number(metrics.completed || 0), key: "completed" }
    ];
    const workloadTotal = workloadItems.reduce((sum, item) => sum + Math.max(0, item.value), 0);
    const workloadSegments = workloadItems.map(item => {
      const share = workloadTotal > 0 ? Math.max(0, item.value) / workloadTotal * 100 : 0;
      return '<span class="mw-workload-segment is-' + item.key + '" style="width:' + share.toFixed(2) + '%" title="' +
        esc(item.label + ': ' + item.value) + '"></span>';
    }).join("");
    const workloadLegend = workloadItems.map(item =>
      '<div class="mw-workload-item"><span class="mw-workload-label"><i class="mw-workload-dot is-' + item.key + '"></i>' +
      esc(item.label) + '</span><strong>' + item.value + '</strong></div>'
    ).join("");
    const overdueCount = Number(metrics.overdue || 0);
    const completionWidth = metrics.completion_rate == null ? 0 : Math.max(0, Math.min(100, Number(metrics.completion_rate) || 0));
    const priorityLabel = value => {
      const p=String(value||"Normal").toLowerCase();
      return p.charAt(0).toUpperCase()+p.slice(1);
    };
    const shortRow = (o, badge) => {
      const d=due(o);
      return '<article class="mw-focus-row"><div class="mw-focus-main"><strong>'+esc(o.title||"Untitled operation")+'</strong><small>'+
        esc(o.assigned_to_name ? "Assigned to "+o.assigned_to_name : o.assigned_supervisor_name ? "With Supervisor "+o.assigned_supervisor_name : "Awaiting assignment")+' · '+
        esc(o.location_name||"Location not assigned")+' · '+esc(d?dateLabel(d,{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"}):"No deadline")+
        '</small></div><span class="mw-focus-badge '+esc(badge.toLowerCase().replace(/\s+/g,"-"))+'">'+esc(badge)+'</span></article>';
    };
    const announcementContent = data.announcementsUnavailable
      ? empty("Announcements could not be loaded.")
      : announcements.length
        ? announcements.slice(0, 3).map(a =>
          '<article class="mw-announcement"><div class="mw-announcement-top"><span class="mw-announcement-severity '+esc(a.severity||"info")+'">'+esc(a.severity||"info")+'</span><small>'+
          esc(a.audience_scope==="organization"?"Organization":a.audience_scope==="supervisors"?"Supervisors":"Team")+
          '</small></div><strong>'+esc(a.title)+'</strong><p>'+esc(a.message)+'</p><small>'+
          esc(dateLabel(a.created_at,{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"}))+'</small></article>').join("")
        : empty("No published announcements.");

    const memberRows = members.length ? [...members].sort((a,b)=>Number(b.workload||0)-Number(a.workload||0)).slice(0,3).map(m => {
      const load = Number(m.workload||0);
      const maxLoad = Math.max(1,...members.map(x=>Number(x.workload||0)));
      const width = Math.round((load/maxLoad)*100);
      return '<div class="mw-member"><div class="mw-avatar">'+esc((m.name||"?").trim().charAt(0).toUpperCase())+'</div>'+
        '<div class="mw-member-name"><strong>'+esc(m.name)+'</strong><small>'+load+' open operation'+(load===1?"":"s")+'</small>'+
        '<span class="mw-member-load"><i style="width:'+width+'%"></i></span></div>'+
        '<span class="mw-status muted">'+(m.availability==="not_recorded"?"Availability not recorded":esc(m.availability))+'</span></div>';
    }).join("") : empty("No active staff members are assigned to this team.");

    const priorityContent = priorities.length
      ? '<div class="mw-focus-list">'+priorities.slice(0,4).map(o=>shortRow(o,isOverdue(o)?"Overdue":priorityLabel(o.priority))).join("")+'</div><button class="mw-link-button" data-mw-page="operations">Open Operations →</button>'
      : empty("No overdue, blocked or high-priority work due within seven days.");
    const attentionContent = attention.length
      ? '<div class="mw-attention-list">'+attention.slice(0,4).map(o=>'<div class="mw-attention-item"><i></i><span>'+esc(o.title||"Untitled operation")+'</span><small>'+esc(isOverdue(o)?"Overdue":o.status||"Needs attention")+'</small></div>').join("")+'</div>'
      : empty("No items need attention.");
    const reviewContent = reviewItems.length
      ? '<div class="mw-hub-sub">'+reviewItems.length+' awaiting review</div>'
      : '<div class="mw-hub-sub">Queue clear</div>';
    const openCount = Number(metrics.total_operations||operations.length) - Number(metrics.completed||0);
    const member = members[0];
    const memberLabel = member ? esc(member.name) : "No active staff";
    const memberLoad = member ? Number(member.workload||0)+" open operations" : "Team roster is empty";
    const workloadContent = workloadLegend;
    const completionRing = completionWidth;
    root.innerHTML =
      '<div class="mw-shell mw-command-shell">'+
        '<header class="mw-welcome mw-command-header"><div class="mw-welcome-copy"><div class="mw-eyebrow">MECHNAR · SUPERVISOR WORKSPACE</div>'+
          '<h1>'+esc(greeting)+', '+esc(name)+'.</h1><p>'+esc(data.team.name)+' <span class="mw-header-separator">/</span> Team overview</p></div>'+
          '<div class="mw-header-actions"><button type="button" class="mw-calendar-trigger" data-mw-calendar-trigger aria-expanded="false">▦ Scheduled Operations</button><button type="button" class="mw-summary-trigger" data-mw-summary-trigger aria-haspopup="dialog" aria-expanded="false">Operations Summary</button><div class="mw-updated">LIVE RECORDS <span>Updated '+esc(dateLabel(metrics.data_as_of,{hour:"2-digit",minute:"2-digit"}))+'</span></div></div></header>'+
        '<section class="mw-command-layout" aria-label="Supervisor command workspace">'+
          '<aside class="mw-command-rail mw-command-left">'+
            '<section class="mw-rail-section"><h2>TODAY’S PRIORITIES</h2>'+priorityContent+'</section>'+
            '<section class="mw-rail-section"><h2>ATTENTION REQUIRED</h2>'+attentionContent+'</section>'+
            '<section class="mw-rail-section"><h2>UPCOMING OPERATIONS</h2>'+(upcoming.length?upcoming.slice(0,3).map(o=>'<div class="mw-attention-item"><i></i><span>'+esc(o.title||"Untitled operation")+'</span><small>'+esc(dateLabel(o.due_at,{month:"short",day:"numeric"}))+'</small></div>').join(""):empty("Nothing scheduled in the next 7 days."))+'</section>'+
          '</aside>'+
          '<section class="mw-hub-stage" aria-label="Workspace destinations">'+
            '<div class="mw-hub-stars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>'+
            '<svg class="mw-hub-connectors" viewBox="0 0 700 500" preserveAspectRatio="none" aria-hidden="true"><path d="M350 210 L175 295 L350 390 L525 295 Z"/><path d="M350 210 L350 390"/><path d="M175 295 L525 295"/></svg>'+
            '<div class="mw-platform-shadow"></div><div class="mw-platform"><span></span></div>'+
            '<button type="button" class="mw-hub-node mw-node-operations" data-mw-page="operations"><span class="mw-node-mark">'+Number(metrics.total_operations||operations.length)+'</span><strong>Operations</strong><small>'+Number(metrics.pending||0)+' pending · '+overdueCount+' overdue</small></button>'+
            '<button type="button" class="mw-hub-node mw-node-review" data-mw-page="reviews"><span class="mw-node-building"><b>✓</b></span><strong>Review Queue</strong><small>'+reviewItems.length+' waiting, '+(reviewItems.length?"needs review":"all clear")+'</small></button>'+
            '<button type="button" class="mw-hub-node mw-node-personnel" data-mw-page="personnel"><span class="mw-node-building"><b>'+(member?esc((member.name||"?").trim().charAt(0).toUpperCase()):"P")+'</b></span><strong>Personnel</strong><small>'+members.length+' team member'+(members.length===1?"":"s")+' · '+memberLoad+'</small></button>'+
            '<button type="button" class="mw-hub-node mw-node-channel" data-mw-page="team-channel"><span class="mw-node-building mw-node-channel-icon"><b>•••</b></span><strong>Team Channel</strong><small>'+esc(data.team.name)+'</small></button>'+
          '</section>'+
          '<aside class="mw-command-rail mw-command-right">'+
            '<section class="mw-completion-widget"><div class="mw-completion-copy"><h2>Completion rate</h2><p>'+Number(metrics.completed||0)+' of '+Number(metrics.total_operations||0)+' completed</p></div><div class="mw-completion-ring" style="--mw-progress:'+completionRing+'"><strong>'+completion+'</strong></div></section>'+
            '<section class="mw-rail-section mw-pipeline"><h2>WORKLOAD PIPELINE</h2>'+workloadContent+'<div class="mw-pipeline-overdue"><span>Overdue</span><strong>'+overdueCount+'</strong></div></section>'+
          '</aside>'+
        '</section>'+
        '<footer class="mw-command-footer">'+
          '<section class="mw-footer-section"><div class="mw-footer-heading"><h2>RECENT ACTIVITY</h2><button type="button" class="mw-link-button mw-activity-history-trigger" data-mw-activity-history>View history →</button></div>'+(activity.length?'<div class="mw-activity-list">'+recentActivity.map(renderActivityItem).join("")+'</div>':empty("No operation activity has been recorded."))+'</section>'+
          '<section class="mw-footer-section"><h2>NOTICE BOARD</h2>'+announcementContent+(announcements.length?'<button class="mw-link-button" data-mw-page="team-channel">Open Team Channel →</button>':"")+'<p class="mw-notice-schedule">'+upcoming.length+' operation'+(upcoming.length===1?"":"s")+' scheduled in the next 7 days</p></section>'+
          '<section class="mw-footer-section"><h2>TEAM PULSE · '+members.length+' MEMBERS</h2><div class="mw-member-list">'+memberRows+'</div><p class="mw-notice-schedule">Open Personnel to manage the full team roster.</p><button class="mw-link-button" data-mw-page="personnel">Open Personnel →</button></section>'+
          '<section class="mw-footer-section"><h2>REVIEW QUEUE · '+reviewItems.length+' WAITING</h2>'+(reviewItems.length?'<div class="mw-record-list">'+reviewItems.slice(0,3).map(o=>recordRow(o,"Awaiting review")).join("")+'</div>':empty("No submissions are awaiting review."))+'<button class="mw-link-button" data-mw-page="reviews">Open Review Queue →</button></section>'+
        '</footer>'+
        '<nav class="mw-workspace-utility-footer" aria-label="Help, support and legal links">'+
          '<div class="mw-workspace-help-links"><a href="#" data-mw-footer-action="center">Help Center</a><span>·</span><a href="#" data-mw-footer-action="guide">Supervisor Guide</a><span>·</span><a href="#" data-mw-footer-action="contact">Contact Support</a></div>'+
          '<div class="mw-workspace-legal-links"><a href="legal/privacy.html">Privacy</a><span>·</span><a href="legal/terms.html">Terms</a></div>'+
        '</nav>'+
      '</div>';
    root.querySelectorAll("[data-mw-footer-action]").forEach(link=>link.addEventListener("click",event=>{event.preventDefault();const action=link.dataset.mwFooterAction;const original=document.querySelector('#app-footer [data-help-action="'+action+'"]');if(original)original.click();}));
    if(!root.__mwWorkspacePageNavigationBound){
      root.__mwWorkspacePageNavigationBound=true;
      root.addEventListener("click",event=>{
        const origin=event.target instanceof Element?event.target:null;
        const trigger=origin&&origin.closest("[data-mw-page]");
        if(!trigger||!root.contains(trigger))return;
        const target=String(trigger.dataset.mwPage||"").trim();
        if(!target)return;
        event.preventDefault();
        event.stopPropagation();
        const navigation=window.CleanTrackNavigation||nav;
        if(!navigation||typeof navigation.setActivePage!=="function"){
          console.error("MECHNAR workspace navigation is unavailable.");
          return;
        }
        const opened=navigation.setActivePage(target,{origin:"workspace"});
        if(!opened)console.error("MECHNAR could not open workspace destination:",target);
      },true);
    }
    setupOperationsSummary(root, metrics);
    setupScheduledOperations(root, operations);
    setupActivityHistory(root, activity);

  }
  function renderActivityItem(a) {
    return '<div class="mw-activity"><span class="mw-activity-dot"></span><div><strong>'+esc(a.actor_name||"Member")+'</strong> <span>'+esc(activityVerb(a.action))+'</span><b>'+esc(a.operation_title||"Operation")+'</b><small>'+
      esc(a.actor_role||"Member")+' · '+esc(dateLabel(a.created_at,{month:"short",day:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit"}))+'</small>'+(a.message?'<p class="mw-activity-message">'+esc(a.message)+'</p>':'')+'</div></div>';
  }
  function setupOperationsSummary(root, metrics) {
    const trigger = root.querySelector("[data-mw-summary-trigger]");
    if (!trigger) return;
    document.querySelectorAll(".mw-summary-overlay").forEach(node => node.remove());
    const items = [["Total operations", Number(metrics.total_operations || 0), ""], ["In progress", Number(metrics.in_progress || 0), ""], ["Awaiting review", Number(metrics.submitted || 0), ""], ["Due in 24 hours", Number(metrics.due_soon || 0), ""], ["Overdue", Number(metrics.overdue || 0), "is-alert"]];
    const overlay = document.createElement("div"); overlay.className = "mw-summary-overlay"; overlay.hidden = true;
    overlay.innerHTML = '<section class="mw-summary-dialog" role="dialog" aria-modal="true" aria-labelledby="mw-summary-title"><header class="mw-summary-head"><div><span class="mw-eyebrow">LIVE TEAM METRICS</span><h2 id="mw-summary-title">Operations Summary</h2><p>Current status across your assigned team.</p></div><button type="button" data-summary-close aria-label="Close operations summary">×</button></header><div class="mw-summary-grid">' + items.map(item => '<article class="mw-summary-card ' + item[2] + '"><span>' + esc(item[0]) + '</span><strong>' + item[1] + '</strong></article>').join("") + '</div></section>';
    document.documentElement.appendChild(overlay);
    overlay.style.cssText = "position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;z-index:2147483647!important;pointer-events:auto!important;";
    const close = () => { overlay.hidden = true; overlay.style.display = "none"; trigger.setAttribute("aria-expanded", "false"); trigger.focus(); };
    trigger.addEventListener("click", event => { event.preventDefault(); event.stopPropagation(); overlay.hidden = false; overlay.style.display = "flex"; overlay.style.visibility = "visible"; overlay.style.pointerEvents = "auto"; trigger.setAttribute("aria-expanded", "true"); overlay.querySelector("[data-summary-close]")?.focus(); }, true);
    overlay.querySelector("[data-summary-close]").addEventListener("click", close);
    overlay.addEventListener("click", event => { if (event.target === overlay) close(); });
    overlay.querySelector(".mw-summary-dialog").addEventListener("keydown", event => { if (event.key === "Escape") { event.stopPropagation(); close(); } });
  }
  function setupActivityHistory(root, activity) {
    const trigger=root.querySelector("[data-mw-activity-history]");
    if(!trigger)return;
    const overlay=document.createElement("div");
    overlay.className="mw-activity-overlay";
    overlay.hidden=true;
    overlay.innerHTML='<section class="mw-activity-dialog" role="dialog" aria-modal="true" aria-labelledby="mw-activity-dialog-title"><header class="mw-activity-dialog-head"><div><span class="mw-eyebrow">TEAM TIMELINE</span><h2 id="mw-activity-dialog-title">Activity History</h2><p>Recorded activity across your team operations.</p></div><button type="button" class="mw-activity-close" data-mw-activity-close aria-label="Close activity history">×</button></header><div class="mw-activity-dialog-body">'+(activity.length?'<div class="mw-activity-list">'+activity.map(renderActivityItem).join("")+'</div>':empty("No operation activity has been recorded."))+'</div></section>';
    document.body.appendChild(overlay);
    const close=()=>{overlay.hidden=true;overlay.style.display="none";trigger.focus();};
    trigger.addEventListener("click",event=>{event.preventDefault();overlay.hidden=false;overlay.style.display="flex";overlay.style.visibility="visible";overlay.style.pointerEvents="auto";overlay.querySelector("[data-mw-activity-close]")?.focus();});
    overlay.querySelector("[data-mw-activity-close]").addEventListener("click",close);
    overlay.addEventListener("click",event=>{if(event.target===overlay)close();});
    overlay.querySelector(".mw-activity-dialog").addEventListener("keydown",event=>{if(event.key==="Escape"){event.stopPropagation();close();}});
  }
  function recordRow(o, label) {
    const lineage = o.original_assigned_to_name && o.assigned_to_name && o.original_assigned_to_name !== o.assigned_to_name
      ? "Original assignment: " + o.original_assigned_to_name + " · Current staff: " + o.assigned_to_name
      : o.assigned_to_name ? "Assigned to " + o.assigned_to_name
      : o.assigned_supervisor_name ? "Assigned supervisor: " + o.assigned_supervisor_name
      : "Awaiting staff assignment";
    const source = o.created_by_role === "Admin" ? "Admin-originated" : o.created_by_role === "Supervisor" ? "Supervisor-originated" : "Organization operation";
    return `<div class="mw-record"><div><strong>${esc(o.title)}</strong><small>${esc(source)} · ${esc(lineage)} · ${esc(o.location_name || "Location not assigned")} · ${esc(o.zone_name || "Zone not assigned")}</small></div><span class="mw-status ${o.overdue ? "danger" : ""}">${esc(label)}</span><time>${esc(dateLabel(o.due_at))}</time></div>`;
  }
  function activityVerb(action) {
    return String(action || "updated").replace(/[._]/g, " ").replace(/\b\w/g, x => x.toUpperCase());
  }

  function setupScheduledOperations(root, operations) {
    const trigger=root.querySelector("[data-mw-calendar-trigger]");if(!trigger)return;
    let scheduled=operations.filter(o=>dateValue(o.due_at)).sort((a,b)=>dateValue(a.due_at)-dateValue(b.due_at));
    // Mount the calendar at document level so transformed/overflowing
    // workspace containers cannot clip its fixed viewport-sized backdrop.
    document.querySelectorAll(".mw-scheduled-overlay").forEach(node=>node.remove());
    const overlay=document.createElement("div");overlay.className="mw-scheduled-overlay";overlay.hidden=true;
    overlay.innerHTML='<section class="mw-scheduled-dialog" role="dialog" aria-modal="true"><header class="mw-scheduled-head"><div><span class="mw-eyebrow">TEAM SCHEDULE</span><h2>Scheduled Operations</h2><p data-summary></p></div><button type="button" data-close aria-label="Close">×</button></header><div class="mw-scheduled-toolbar"><label class="mw-scheduled-search">Search operations<input type="search" data-search placeholder="Search title, location, staff…"></label><button type="button" class="mw-scheduled-create" data-create>+ Create operation</button></div><div class="mw-scheduled-list" data-list></div></section>';
    document.documentElement.appendChild(overlay);
    overlay.style.cssText = "position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;z-index:2147483647!important;pointer-events:auto!important;";
    const list=overlay.querySelector("[data-list]"),search=overlay.querySelector("[data-search]");
    function render(){
      const q=search.value.toLowerCase().trim(),rows=scheduled.filter(o=>!q||[o.title,o.location_name,o.zone_name,o.assigned_to_name,o.status,o.priority].join(" ").toLowerCase().includes(q));
      overlay.querySelector("[data-summary]").textContent=Math.min(rows.length,3)+" of "+rows.length+" matching scheduled operation"+(rows.length===1?"":"s")+" shown · Team scope";list.replaceChildren();
      if(!rows.length){const empty=document.createElement("p");empty.className="mw-calendar-empty";empty.textContent=scheduled.length?"No matching scheduled operations.":"No operations have a scheduled date yet.";list.appendChild(empty);return;}
      rows.slice(0,3).forEach(o=>{const item=document.createElement("article");item.className="mw-calendar-event";const title=document.createElement("strong");title.textContent=o.title||"Untitled operation";const meta=document.createElement("small"),dt=dateValue(o.due_at);const assigned=o.assigned_to_name?"Assigned to "+o.assigned_to_name:o.assigned_supervisor_name?"Supervisor: "+o.assigned_supervisor_name:"Unassigned";meta.textContent=[dt?dateLabel(dt,{dateStyle:"medium",timeStyle:"short"}):"Schedule not recorded",String(o.status||"Pending").replace(/_/g," "),o.priority||"Normal",assigned,o.location_name||"Location not assigned",o.zone_name||"Zone not assigned"].join(" · ");item.append(title,meta);list.appendChild(item);});
    }
    async function openCreate(){
      let options;const formOverlay=document.createElement("div");formOverlay.className="mw-scheduled-create-overlay";formOverlay.hidden=true;
      formOverlay.innerHTML='<section class="mw-scheduled-create-dialog" role="dialog" aria-modal="true"><header><div><span class="mw-eyebrow">NEW SCHEDULE</span><h2>Create operation</h2></div><button type="button" data-form-close aria-label="Close">×</button></header><form data-create-form><div class="mw-scheduled-form-grid"><label>Operation name<input name="title" required maxlength="200"></label><label>Operation type<select name="category"><option>Cleaning Operations</option><option>Maintenance & Repairs</option><option>Delivery & Logistics</option><option>Assignments & Documentation</option><option>Employee Operations</option><option>General Operations</option><option>Other Operations</option></select></label><label>Priority<select name="priority"><option>Low</option><option selected>Normal</option><option>High</option><option>Urgent</option></select></label><label>Team<select name="team_id"><option value="">No specific team</option></select></label><label>Location<select name="location_id"><option value="">No specific location</option></select></label><label>Zone<select name="zone_id"><option value="">No specific zone</option></select></label><label>Assigned staff<select name="assigned_to_id"><option value="">Unassigned</option></select></label><label class="mw-scheduled-date-field">When to schedule<input name="due_at" type="datetime-local" required><span class="mw-scheduled-date-icon" aria-hidden="true">▦</span></label><label>Schedule type<select name="schedule_type"><option value="one_time">One-time</option><option value="recurring">Recurring</option></select></label><label>Estimated minutes<input name="estimated_minutes" type="number" min="1" max="10080"></label><label class="mw-scheduled-wide">Description<textarea name="description" rows="2"></textarea></label><label class="mw-scheduled-wide">Instructions<textarea name="instructions" rows="3"></textarea></label><label class="mw-scheduled-wide">Checklist (one item per line)<textarea name="checklist" rows="3"></textarea></label><div class="mw-scheduled-wide mw-scheduled-recurrence" data-recurrence hidden><label>Frequency<select name="frequency"><option value="daily">Daily</option><option value="weekly" selected>Weekly</option><option value="monthly">Monthly</option></select></label><label>Every<input name="interval" type="number" min="1" max="365" value="1"></label></div></div><p data-form-notice hidden></p><footer><button type="button" data-form-cancel>Cancel</button><button type="submit" class="mw-scheduled-save">Create scheduled operation</button></footer></form></section>';
      overlay.appendChild(formOverlay);
      const form=formOverlay.querySelector("form"),notice=formOverlay.querySelector("[data-form-notice]"),team=form.elements.team_id,location=form.elements.location_id,zone=form.elements.zone_id,assignee=form.elements.assigned_to_id,recurrence=formOverlay.querySelector("[data-recurrence]");
      const closeForm=()=>formOverlay.remove();
      formOverlay.querySelector("[data-form-close]").onclick=closeForm;formOverlay.querySelector("[data-form-cancel]").onclick=closeForm;formOverlay.addEventListener("click",e=>{if(e.target===formOverlay)closeForm();});formOverlay.querySelector(".mw-scheduled-create-dialog").addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();closeForm();}});
      form.elements.schedule_type.addEventListener("change",()=>{recurrence.hidden=form.elements.schedule_type.value!=="recurring";});
      try{options=await window.CleanTrackApi.get("operations/options");}catch(error){notice.textContent=error.message||"Could not load operation options.";notice.hidden=false;return;}
      (options.teams||[]).forEach(x=>team.add(new Option(x.name,x.id)));
      (options.locations||[]).forEach(x=>location.add(new Option(x.name,x.id)));
      (options.zones||[]).forEach(x=>zone.add(new Option(x.name,x.id)));
      (options.members||[]).filter(x=>String(x.role||"").toLowerCase()==="staff").forEach(x=>assignee.add(new Option(x.name+" · "+x.role,x.id)));
      team.addEventListener("change",()=>{const t=team.value;location.replaceChildren(new Option("No specific location",""),...(options.locations||[]).filter(x=>!t||String(x.team_id)===t).map(x=>new Option(x.name,x.id)));zone.replaceChildren(new Option("No specific zone",""),...(options.zones||[]).filter(x=>!t||String(x.team_id)===t).map(x=>new Option(x.name,x.id)));});
      location.addEventListener("change",()=>{const l=location.value;zone.replaceChildren(new Option("No specific zone",""),...(options.zones||[]).filter(x=>!l||String(x.location_id)===l).map(x=>new Option(x.name,x.id)));});
      formOverlay.hidden=false;form.elements.title.focus();
      form.addEventListener("submit",async e=>{e.preventDefault();const submit=form.querySelector('[type="submit"]');submit.disabled=true;submit.textContent="Creating…";notice.hidden=true;
        const data={title:form.elements.title.value.trim(),description:form.elements.description.value.trim(),category:form.elements.category.value,priority:form.elements.priority.value,instructions:form.elements.instructions.value.trim(),checklist:form.elements.checklist.value.split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean),required_evidence:[],estimated_minutes:form.elements.estimated_minutes.value?Number(form.elements.estimated_minutes.value):null,requires_verification:false,team_id:team.value?Number(team.value):null,location_id:location.value?Number(location.value):null,zone_id:zone.value?Number(zone.value):null,assigned_to_id:assignee.value?Number(assignee.value):null,due_at:form.elements.due_at.value?new Date(form.elements.due_at.value).toISOString():null,schedule_type:form.elements.schedule_type.value,schedule_timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC",reminder_before_minutes:60,escalate_after_minutes:120,escalate_to_admin:true,recurrence_rule:form.elements.schedule_type.value==="recurring"?{frequency:form.elements.frequency.value,interval:Number(form.elements.interval.value)||1,catch_up_policy:"latest_only",catch_up_window_days:7}:null};
        if(!data.title||!data.due_at){notice.textContent="Operation name and schedule date/time are required.";notice.hidden=false;submit.disabled=false;submit.textContent="Create scheduled operation";return;}
        try{const result=await window.CleanTrackApi.post("operations",data);notice.textContent=result.message||"Scheduled operation created successfully.";notice.hidden=false;await refreshScheduled();search.value="";render();closeForm();}catch(error){notice.textContent=error.message||"Could not create scheduled operation.";notice.hidden=false;submit.disabled=false;submit.textContent="Create scheduled operation";}
      });
    }
    async function refreshScheduled(){try{const fresh=await window.CleanTrackApi.get("operations");operations=fresh.operations||fresh;scheduled=operations.filter(o=>dateValue(o.due_at)).sort((a,b)=>dateValue(a.due_at)-dateValue(b.due_at));}catch(error){throw error;}}
    const close=function(){overlay.hidden=true;overlay.style.display="none";trigger.setAttribute("aria-expanded","false");trigger.focus();};
    trigger.addEventListener("click",function(event){event.preventDefault();event.stopPropagation();overlay.hidden=false;overlay.style.display="flex";overlay.style.visibility="visible";overlay.style.pointerEvents="auto";trigger.setAttribute("aria-expanded","true");render();overlay.querySelector("[data-close]").focus();},true);
    search.addEventListener("input",render);overlay.querySelector("[data-close]").addEventListener("click",close);overlay.addEventListener("click",e=>{if(e.target===overlay)close();});
    overlay.querySelector(".mw-scheduled-dialog").addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();close();}});
    overlay.querySelector("[data-create]").addEventListener("click",openCreate);render();
  }
  window.MechnarSupervisorWorkspace = Object.freeze({ render });
})();