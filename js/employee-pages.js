/* MECHNAR Employee pages.
   My Desk is the Employee home dashboard mounted in the central animated
   launcher workspace. Dashboard values are sourced from the authenticated
   Employee task and analytics endpoints; unavailable sources are never
   replaced with invented data. */
(function () {
  "use strict";

  const pages = {
    "my-desk": { title: "My Desk", eyebrow: "EMPLOYEE HOME" },
    "qr-scanner": { title: "QR Scanner", eyebrow: "WORK VERIFICATION", description: "Scan an authorized operation, location or zone code." },
    "my-team": { title: "My Team", eyebrow: "TEAM DIRECTORY", description: "Your assigned team, Supervisor and permitted team information." },
    "my-performance": { title: "My Performance", eyebrow: "PERSONAL PERFORMANCE", description: "Your own evidence-based work metrics and review history." }
  };

  const styleId = "ct-employee-desk-dashboard-style";
  function addStyles() {
    if (document.getElementById(styleId)) return;
    const style = document.createElement("style");
    style.id = styleId;
    style.textContent = `
      .ct-employee-page{width:100%;max-width:none;min-width:0;min-height:100%;margin:0 auto;padding:clamp(10px,1.35vw,22px);color:var(--text,#eeeaf5);box-sizing:border-box}
      .ct-employee-page *{box-sizing:border-box}
      .ct-employee-desk{display:grid;gap:clamp(12px,1.15vw,18px);width:100%;min-width:0}
      .ct-employee-desk-head{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:0 0 12px;border-bottom:1px solid rgba(183,140,255,.2)}
      .ct-employee-desk-kicker{margin:0 0 5px;color:#b78cff;font-size:.66rem;font-weight:800;letter-spacing:.17em}
      .ct-employee-desk-title{margin:0;color:#f4effb;font-size:clamp(1.45rem,2.2vw,2rem);line-height:1.1;letter-spacing:-.035em}
      .ct-employee-desk-subtitle{margin:6px 0 0;color:#aaa1b7;font-size:.8rem;line-height:1.45}
      .ct-employee-desk-date{padding:8px 11px;border:1px solid rgba(183,140,255,.22);background:rgba(20,14,29,.7);color:#c9bdd9;font-size:.75rem}
      .ct-employee-desk-filterbar{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
      .ct-employee-desk-filterbar label{color:#9e95aa;font-size:.72rem}
      .ct-employee-desk-select{min-height:32px;max-width:170px;padding:5px 9px;border:1px solid #393044;border-radius:3px;background:#100d16;color:#e9e1f2;font:inherit;font-size:.72rem}
      .ct-employee-desk-stats{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:9px}
      .ct-employee-desk-stat{position:relative;display:grid;gap:7px;min-width:0;min-height:83px;padding:12px;border:1px solid rgba(155,125,190,.22);background:linear-gradient(145deg,rgba(28,21,38,.92),rgba(10,9,14,.96));text-align:left;color:inherit;cursor:pointer;transition:border-color .16s,transform .16s}
      .ct-employee-desk-stat:hover{border-color:rgba(183,140,255,.7);transform:translateY(-2px)}
      .ct-employee-desk-stat span{color:#aaa0b8;font-size:.69rem}
      .ct-employee-desk-stat strong{font-size:clamp(1.35rem,2vw,1.8rem);font-weight:750;line-height:1;font-variant-numeric:tabular-nums;color:#f2eafa}
      .ct-employee-desk-stat small{color:#82788d;font-size:.62rem}
      .ct-employee-desk-grid{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(280px,.85fr);gap:12px;align-items:stretch}
      .ct-employee-desk-card{min-width:0;padding:clamp(12px,1.15vw,17px);border:1px solid rgba(155,125,190,.2);background:linear-gradient(145deg,rgba(18,14,24,.9),rgba(8,7,11,.94));box-shadow:inset 0 1px rgba(255,255,255,.02)}
      .ct-employee-desk-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:11px}
      .ct-employee-desk-card h2{margin:0;color:#eee7f6;font-size:.91rem;font-weight:750}
      .ct-employee-desk-card p{margin:4px 0 0;color:#8f859b;font-size:.68rem;line-height:1.45}
      .ct-employee-desk-link{border:0;background:none;color:#bd9bfa;font:inherit;font-size:.69rem;cursor:pointer}
      .ct-employee-calendar-toolbar{display:flex;align-items:center;gap:7px}
      .ct-employee-calendar-toolbar button{width:27px;height:25px;border:1px solid #382d45;background:#14101b;color:#d9c9e8;cursor:pointer}
      .ct-employee-calendar-month{min-width:112px;color:#d8cce5;font-size:.73rem;text-align:center}
      .ct-employee-calendar{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}
      .ct-employee-calendar-weekday{padding:4px 0;color:#81778e;font-size:.61rem;text-align:center}
      .ct-employee-calendar-day{position:relative;display:grid;place-items:center;min-height:35px;border:1px solid transparent;background:rgba(255,255,255,.018);color:#c7bdcf;font-size:.68rem}
      .ct-employee-calendar-day.is-outside{opacity:.28}
      .ct-employee-calendar-day.is-today{border-color:#a77be4;color:#eadbff}
      .ct-employee-calendar-day.has-work:after{content:"";position:absolute;bottom:4px;width:4px;height:4px;border-radius:50%;background:#b78cff}
      .ct-employee-calendar-day.has-overdue:after{background:#f18b9b}
      .ct-employee-desk-list{display:grid;gap:7px}
      .ct-employee-desk-row{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid rgba(155,125,190,.12);min-width:0}
      .ct-employee-desk-row:last-child{border-bottom:0}
      .ct-employee-desk-row-main{min-width:0}
      .ct-employee-desk-row strong{display:block;overflow:hidden;color:#ded5e8;font-size:.72rem;font-weight:700;text-overflow:ellipsis;white-space:nowrap}
      .ct-employee-desk-row small{display:block;margin-top:3px;color:#8d8498;font-size:.63rem;line-height:1.4}
      .ct-employee-desk-badge{flex:0 0 auto;padding:3px 6px;border:1px solid #4b3b5b;color:#c6a8ee;font-size:.58rem;text-transform:capitalize}
      .ct-employee-desk-badge.is-alert{border-color:rgba(238,126,145,.45);color:#f09aa8}
      .ct-employee-desk-actions{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
      .ct-employee-desk-action{display:grid;place-items:center;gap:7px;min-height:65px;padding:9px 5px;border:1px solid rgba(155,125,190,.2);background:rgba(18,14,25,.82);color:#d9cde5;font:inherit;font-size:.66rem;text-align:center;cursor:pointer}
      .ct-employee-desk-action:hover{border-color:#9874c2;background:rgba(40,28,54,.8)}
      .ct-employee-desk-action b{font-size:1.1rem;color:#c7a4f5;font-weight:600}
      .ct-employee-desk-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
      .ct-employee-desk-metric{padding:9px;border:1px solid rgba(155,125,190,.14);background:rgba(255,255,255,.018)}
      .ct-employee-desk-metric span{display:block;color:#91879d;font-size:.61rem}
      .ct-employee-desk-metric strong{display:block;margin-top:5px;color:#eee5f8;font-size:1.05rem}
      .ct-employee-desk-empty{padding:13px;border:1px dashed rgba(155,125,190,.22);color:#8f859b;font-size:.7rem;line-height:1.5;text-align:center}
      .ct-employee-desk-loading{color:#9d91ab;font-size:.75rem}
      .ct-employee-desk-error{color:#e89aa7}
      .ct-employee-desk-coverage{display:flex;align-items:center;gap:9px;padding:9px;border:1px solid rgba(155,125,190,.12);color:#9990a5;font-size:.68rem}
      @media(max-width:1050px){.ct-employee-desk-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.ct-employee-desk-grid{grid-template-columns:1fr 1fr}}
      @media(max-width:700px){.ct-employee-desk-grid{grid-template-columns:1fr}.ct-employee-desk-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.ct-employee-desk-actions{grid-template-columns:repeat(3,minmax(0,1fr))}.ct-employee-desk-head{align-items:flex-start}}
      @media(max-width:420px){.ct-employee-desk-actions{grid-template-columns:repeat(2,minmax(0,1fr))}}
    `;
    document.head.appendChild(style);
  }

  const esc = value => String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
  const dateValue = value => { if (!value) return null; const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d; };
  const statusOf = task => String(task.status || "").toLowerCase().replace(/_/g, "-");
  const isDone = s => ["completed","approved","done"].includes(s);
  const isSubmitted = s => ["submitted","awaiting-review","pending-review"].includes(s);
  const isRejected = s => ["rejected","needs-correction"].includes(s);
  const isOverdue = task => {
    const s = statusOf(task);
    if (["missed","overdue"].includes(s) || Number(task.is_overdue) === 1) return true;
    const due = dateValue(task.due_at || task.deadline || task.scheduled_at);
    return !!due && due.getTime() < Date.now() && !isDone(s) && !isSubmitted(s);
  };
  const fmtDate = value => { const d = dateValue(value); return d ? d.toLocaleDateString(undefined,{day:"numeric",month:"short"}) : "Date not set"; };
  const fmtTime = value => { const d = dateValue(value); return d ? d.toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"}) : ""; };
  const apiClient = () => window.CleanTrackApi || window.api || null;

  function openPage(ids) {
    for (const id of ids) {
      const item = document.querySelector('.ct-page-launcher-item[data-page="' + id + '"]');
      if (item) { item.click(); return true; }
      const nav = document.querySelector('[data-page="' + id + '"], [data-nav="' + id + '"]');
      if (nav) { nav.click(); return true; }
    }
    return false;
  }

  function card(title, subtitle, body, action) {
    return '<section class="ct-employee-desk-card"><div class="ct-employee-desk-card-head"><div><h2>' + esc(title) + '</h2>' +
      (subtitle ? '<p>' + esc(subtitle) + '</p>' : '') + '</div>' +
      (action ? '<button class="ct-employee-desk-link" type="button" data-desk-action="' + esc(action) + '">View all</button>' : '') +
      '</div>' + body + '</section>';
  }

  function renderDesk(root, user) {
    const api = apiClient();
    const name = String(user?.name || user?.full_name || user?.email || "there").trim().split(/\s+/)[0];
    const now = new Date();
    root.innerHTML = '<section class="ct-employee-page"><div class="ct-employee-desk">' +
      '<header class="ct-employee-desk-head"><div><p class="ct-employee-desk-kicker">MECHNAR / EMPLOYEE CONSOLE</p><h1 class="ct-employee-desk-title">Good day, ' + esc(name) + '</h1><p class="ct-employee-desk-subtitle">Your workday at a glance. Review your assignments and what needs your attention.</p></div><div class="ct-employee-desk-date">' + esc(now.toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"})) + '</div></header>' +
      '<div class="ct-employee-desk-filterbar"><label for="ct-desk-date-filter">View</label><select id="ct-desk-date-filter" class="ct-employee-desk-select"><option value="all">All assigned work</option><option value="today">Today</option><option value="week">Next 7 days</option><option value="overdue">Overdue</option></select><label for="ct-desk-priority-filter">Priority</label><select id="ct-desk-priority-filter" class="ct-employee-desk-select"><option value="all">All priorities</option><option value="urgent">Urgent</option><option value="high">High</option><option value="normal">Normal / low</option></select></div>' +
      '<div class="ct-employee-desk-loading" role="status">Loading your assigned work and personal performance…</div><div data-desk-content></div></div></section>';

    const host = root.querySelector("[data-desk-content]");
    const loading = root.querySelector(".ct-employee-desk-loading");
    if (!api?.get) {
      loading.textContent = "Your dashboard data service is not available. Refresh the page to try again.";
      loading.classList.add("ct-employee-desk-error");
      return;
    }

    Promise.all([
      api.get("tasks").then(data => Array.isArray(data) ? data : []).then(tasks => ({tasks})).catch(error => ({tasks:null,taskError:error})),
      api.get("analytics/staff").then(data => Array.isArray(data) ? data : []).then(rows => ({performance:rows[0] || null})).catch(error => ({performance:null,performanceError:error}))
    ]).then(([taskResult, performanceResult]) => {
      if (!root.isConnected || !host.isConnected) return;
      loading.remove();
      const tasks = taskResult.tasks || [];
      const performance = performanceResult.performance;
      const filterDate = root.querySelector("#ct-desk-date-filter");
      const filterPriority = root.querySelector("#ct-desk-priority-filter");
      const renderData = () => {
        const dateFilter = filterDate.value;
        const priorityFilter = filterPriority.value;
        const visible = tasks.filter(task => {
          const s = statusOf(task);
          const d = dateValue(task.due_at || task.deadline || task.scheduled_at);
          if (dateFilter === "overdue" && !isOverdue(task)) return false;
          if (dateFilter === "today" && (!d || d.toDateString() !== new Date().toDateString())) return false;
          if (dateFilter === "week" && (!d || d < new Date(new Date().setHours(0,0,0,0)) || d > new Date(Date.now()+7*86400000))) return false;
          const p = String(task.priority || "normal").toLowerCase();
          if (priorityFilter === "urgent" && !["urgent","critical"].includes(p)) return false;
          if (priorityFilter === "high" && p !== "high") return false;
          if (priorityFilter === "normal" && ["urgent","critical","high"].includes(p)) return false;
          return true;
        });
        const counts = {
          assigned: tasks.length,
          pending: tasks.filter(t => ["pending","assigned","not-started",""].includes(statusOf(t))).length,
          progress: tasks.filter(t => ["in-progress","in progress","started"].includes(statusOf(t))).length,
          submitted: tasks.filter(t => isSubmitted(statusOf(t))).length,
          overdue: tasks.filter(isOverdue).length,
          completed: tasks.filter(t => isDone(statusOf(t))).length
        };
        const stat = (label,value,key,note) => '<button class="ct-employee-desk-stat" type="button" data-desk-status="' + key + '"><span>' + label + '</span><strong>' + (value == null ? "—" : value) + '</strong><small>' + note + '</small></button>';
        const stats = '<div class="ct-employee-desk-stats">' +
          stat("Assigned",counts.assigned,"all","Your current records") +
          stat("Pending",counts.pending,"pending","Not yet started") +
          stat("In progress",counts.progress,"in-progress","Currently active") +
          stat("Submitted",counts.submitted,"submitted","Awaiting review") +
          stat("Overdue",counts.overdue,"overdue","Needs attention") +
          stat("Completed",counts.completed,"completed","Recorded as complete") + '</div>';

        const dueTasks = visible.filter(t => !isDone(statusOf(t))).sort((a,b) => {
          const da = dateValue(a.due_at || a.deadline || a.scheduled_at)?.getTime() || Infinity;
          const db = dateValue(b.due_at || b.deadline || b.scheduled_at)?.getTime() || Infinity;
          return da-db;
        }).slice(0,6);
        const alerts = tasks.filter(t => isOverdue(t) || isRejected(statusOf(t)) || ["urgent","critical"].includes(String(t.priority||"").toLowerCase())).slice(0,5);
        const taskRows = list => list.length ? '<div class="ct-employee-desk-list">' + list.map(t => {
          const title = t.title || t.task_name || t.name || "Assigned operation";
          const meta = [t.location_name,t.zone_name,fmtDate(t.due_at || t.deadline || t.scheduled_at)].filter(Boolean).join(" · ");
          const badge = isOverdue(t) ? "Overdue" : (statusOf(t) || "Assigned");
          return '<div class="ct-employee-desk-row"><div class="ct-employee-desk-row-main"><strong>' + esc(title) + '</strong><small>' + esc(meta) + '</small></div><span class="ct-employee-desk-badge ' + (isOverdue(t)||isRejected(statusOf(t)) ? "is-alert" : "") + '">' + esc(badge) + '</span></div>';
        }).join("") + '</div>' : '<div class="ct-employee-desk-empty">No matching assignments in this view.</div>';

        const monthStart = new Date(now.getFullYear(),now.getMonth(),1);
        const startOffset = monthStart.getDay();
        const daysInMonth = new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
        const calendarCells = [];
        const workDates = new Set(tasks.map(t => dateValue(t.due_at || t.deadline || t.scheduled_at)).filter(Boolean).map(d => d.toDateString()));
        for(let i=0;i<42;i++){
          const day=i-startOffset+1, valid=day>0&&day<=daysInMonth;
          const d=valid?new Date(now.getFullYear(),now.getMonth(),day):null;
          const match=!!d&&workDates.has(d.toDateString());
          const overdue=!!d&&tasks.some(t=>isOverdue(t)&&dateValue(t.due_at||t.deadline||t.scheduled_at)?.toDateString()===d.toDateString());
          calendarCells.push('<div class="ct-employee-calendar-day ' + (!valid?"is-outside ":"") + (valid&&d.toDateString()===now.toDateString()?"is-today ":"") + (match?"has-work ":"") + (overdue?"has-overdue":"") + '">' + (valid?day:"") + '</div>');
        }
        const calendar='<div class="ct-employee-calendar">' + ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>'<div class="ct-employee-calendar-weekday">'+d+'</div>').join("") + calendarCells.join("") + '</div>';
        const perfBody = performance ? '<div class="ct-employee-desk-metrics"><div class="ct-employee-desk-metric"><span>Completion</span><strong>' + (performance.compliance_pct == null ? "—" : esc(performance.compliance_pct)+"%") + '</strong></div><div class="ct-employee-desk-metric"><span>Completed</span><strong>' + (performance.completed == null ? "—" : esc(performance.completed)) + '</strong></div><div class="ct-employee-desk-metric"><span>Missed</span><strong>' + (performance.missed == null ? "—" : esc(performance.missed)) + '</strong></div></div><p>Based on recorded task data for the current 30-day reporting window.</p>' : '<div class="ct-employee-desk-empty">' + (performanceResult.performanceError ? "Personal performance data is currently unavailable." : "No performance records are available for this reporting period.") + '</div>';
        const recent = [...tasks].sort((a,b)=>(dateValue(b.updated_at||b.completed_at||b.created_at||b.scheduled_at)?.getTime()||0)-(dateValue(a.updated_at||a.completed_at||a.created_at||a.scheduled_at)?.getTime()||0)).slice(0,5);
        const recentBody = taskRows(recent);
        const alertBody = taskRows(alerts);
        const announcementBody = '<div class="ct-employee-desk-empty">Announcements are available through Team Channel. Open it to view official updates and acknowledgements.</div>';
        const workloadBody = '<div class="ct-employee-desk-metrics"><div class="ct-employee-desk-metric"><span>Open assignments</span><strong>' + (counts.pending+counts.progress+counts.submitted) + '</strong></div><div class="ct-employee-desk-metric"><span>Upcoming due dates</span><strong>' + tasks.filter(t=>{const d=dateValue(t.due_at||t.deadline||t.scheduled_at);return d&&d>=new Date()&&d<=new Date(Date.now()+7*86400000)&&!isDone(statusOf(t));}).length + '</strong></div><div class="ct-employee-desk-metric"><span>Temporary coverage</span><strong>—</strong></div></div><p>Coverage details will appear when an authorized coverage record is available.</p>';
        const actions='<div class="ct-employee-desk-actions"><button class="ct-employee-desk-action" data-desk-go="operations"><b>▤</b>My Operations</button><button class="ct-employee-desk-action" data-desk-go="qr"><b>⌗</b>Scan QR</button><button class="ct-employee-desk-action" data-desk-go="activity"><b>◷</b>My Activity</button><button class="ct-employee-desk-action" data-desk-go="problem"><b>⚑</b>Report a Problem</button><button class="ct-employee-desk-action" data-desk-go="channel"><b>◉</b>Team Channel</button></div>';
        host.innerHTML = stats +
          '<div class="ct-employee-desk-grid">' +
          card("Upcoming schedule","Your assigned work dates this month.",calendar,null) +
          card("Priority alerts","Overdue, urgent or returned work.",alertBody,null) +
          '</div>' +
          card("Quick actions","Go directly to your Staff tools.",actions,null) +
          '<div class="ct-employee-desk-grid">' +
          card("Recent activity","Recent assignment records and their current statuses.",recentBody,"activity") +
          card("My performance","Personal metrics from recorded task data.",perfBody,"performance") +
          '</div>' +
          '<div class="ct-employee-desk-grid">' +
          card("Team announcements","Official updates and instructions.",announcementBody,"channel") +
          card("Workload & coverage","Your open workload and upcoming commitments.",workloadBody,null) +
          '</div>';
        host.querySelectorAll("[data-desk-status]").forEach(button=>button.addEventListener("click",()=>{const key=button.dataset.deskStatus;openPage(["my-tasks","operations","my-operations"]);}));
        host.querySelectorAll("[data-desk-action]").forEach(button=>button.addEventListener("click",()=>{const key=button.dataset.deskAction;openPage(key==="performance"?["my-performance","analytics"]:key==="channel"?["team-channel"]:["my-history","my-activity"])}));
        host.querySelectorAll("[data-desk-go]").forEach(button=>button.addEventListener("click",()=>{
          const map={operations:["my-tasks","operations","my-operations"],qr:["qr-scanner","qr"],activity:["my-history","my-activity","activity"],problem:["report-problem","problems"],channel:["team-channel","announcements"]};
          openPage(map[button.dataset.deskGo]||[]);
        }));
      };
      filterDate.addEventListener("change",renderData);
      filterPriority.addEventListener("change",renderData);
      renderData();
    }).catch(error => {
      if (!root.isConnected) return;
      loading.textContent = error?.message || "Your dashboard could not be loaded.";
      loading.classList.add("ct-employee-desk-error");
    });
  }

  function render(root, pageId, user) {
    if (!root) return false;
    const config = pages[pageId];
    if (!config) return false;
    addStyles();
    if (pageId === "my-desk") { renderDesk(root,user||{}); return true; }
    const page = document.createElement("section");
    page.className = "ct-employee-page";
    const header = document.createElement("header");
    header.className = "ct-employee-page-header";
    const copy = document.createElement("div");
    copy.className = "ct-employee-page-copy";
    const eyebrow = document.createElement("p");
    eyebrow.className = "ct-employee-eyebrow";
    eyebrow.textContent = config.eyebrow;
    const title = document.createElement("h1");
    title.textContent = config.title;
    const description = document.createElement("p");
    description.className = "ct-employee-page-description";
    description.textContent = config.description || "";
    copy.append(eyebrow,title,description);
    header.appendChild(copy);
    const canvas = document.createElement("div");
    canvas.className = "ct-employee-page-canvas";
    canvas.textContent = "Page structure is in place. Its sections, data and actions will be defined next.";
    page.append(header,canvas);
    root.replaceChildren(page);
    return true;
  }

  window.MechnarEmployeePages = Object.freeze({ render });
})();
