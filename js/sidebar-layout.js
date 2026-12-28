(function () {
  "use strict";

  function installSidebar() {
    const workspace = document.getElementById("workspace-view");
    const navigation = document.getElementById("workspace-navigation");
    if (!workspace || !navigation || workspace.dataset.ctSidebarReady === "true") return;
    if (!workspace.contains(navigation)) return;

    workspace.dataset.ctSidebarReady = "true";

    const shell = document.createElement("div");
    shell.className = "ct-workspace-shell";

    const sidebar = document.createElement("aside");
    sidebar.className = "ct-sidebar";
    sidebar.setAttribute("aria-label", "Main navigation");

    const brand = document.createElement("div");
    brand.className = "ct-sidebar-brand";
    brand.innerHTML = "<span>MECHNAR</span>";

    const navLabel = document.createElement("div");
    navLabel.className = "ct-sidebar-label";
    navLabel.textContent = "WORKSPACE";

// Preserve the existing role and organization display.
// The original #sidebar is replaced below, so move this element
// before replacing the workspace contents.
const identity = workspace.querySelector(".workspace-identity");

if (identity) {
  sidebar.append(brand, identity, navLabel, navigation);
} else {
  sidebar.append(brand, navLabel, navigation);
}
    const main = document.createElement("div");
    main.className = "ct-workspace-main";

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "ct-sidebar-toggle";
    toggle.setAttribute("aria-label", "Collapse sidebar");
    toggle.setAttribute("aria-expanded", "true");
    toggle.title = "Collapse or expand navigation";
    toggle.innerHTML = '<span class="ct-hamburger" aria-hidden="true"><span></span><span></span><span></span></span>';

    const toolbar = document.createElement("header");
    toolbar.className = "ct-workspace-toolbar";
    toolbar.setAttribute("aria-label", "Workspace tools");

    const backButton = document.createElement("button");
    backButton.type = "button";
    backButton.className = "ct-workspace-back";
    backButton.setAttribute("aria-label", "Go back one page");
    backButton.title = "Back to previous page (Escape)";
    backButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg><span>Back</span>';
    backButton.disabled = true;

    // A dedicated inline group guarantees Back and the page-close control
    // share the same horizontal layout, independent of the rest of the toolbar.
    const backCloseGroup = document.createElement("div");
    backCloseGroup.className = "ct-back-close-group";
    backCloseGroup.appendChild(backButton);
    backButton.addEventListener("click", function () {
      const navApi = window.CleanTrackNavigation;
      if (navApi && navApi.goBack) navApi.goBack();
      updateBackButton();
    });

    function updateBackButton() {
      const navApi = window.CleanTrackNavigation;
      backButton.disabled = !(navApi && navApi.canGoBack && navApi.canGoBack());
    }
    window.addEventListener("cleantrack:navigate", updateBackButton);
    window.addEventListener("cleantrack:session-restored", updateBackButton);
    window.addEventListener("cleantrack:logout", updateBackButton);

    const searchWrap = document.createElement("div");
    searchWrap.className = "ct-global-search";
    searchWrap.innerHTML = `
      <span class="ct-global-search-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.2 4.2"></path></svg>
      </span>
      <input id="ct-global-search-input" type="search" placeholder="Search pages, tasks, people…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ct-global-search-results" aria-label="Search across CleanTrack">
      <div id="ct-global-search-results" class="ct-global-search-results" role="listbox" hidden></div>
    `;

    const actions = document.createElement("div");
    actions.className = "ct-toolbar-actions";

    // Reuse the real notification control from index.html. Creating a second
    // toolbar bell here disconnected the visible button from app.js polling,
    // unread state, badge, and animation logic.
    const notificationsButton = document.getElementById("notifications-button");
    if (!notificationsButton) {
      throw new Error("The primary notifications button is missing from the workspace.");
    }
    notificationsButton.classList.add("ct-toolbar-icon-button");

    const feedbackButton = document.createElement("button");
    feedbackButton.type = "button";
    feedbackButton.className = "ct-toolbar-icon-button";
    feedbackButton.classList.add("ct-feedback-trigger");
    feedbackButton.setAttribute("aria-label", "Report a bug or suggest an improvement");
    feedbackButton.title = "Feedback";
    feedbackButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.7A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8 11h8M8 15h5"/></svg>';

    const assistantButton = document.createElement("button");
    assistantButton.type = "button";
    assistantButton.className = "ct-toolbar-icon-button";
    assistantButton.setAttribute("aria-label", "Open Shadow Assistance");
    assistantButton.title = "Shadow Assistance";
    assistantButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 14.2 9.8 21.2 12l-7 2.2-2.2 7-2.2-7L2.8 12l7-2.2z"/><path d="m19 2 .8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8z"/></svg>';

    const profileButton = document.createElement("button");
    profileButton.type = "button";
    profileButton.className = "ct-profile-trigger";
    profileButton.setAttribute("aria-label", "Open profile and account data");
    profileButton.title = "Profile and account";
    profileButton.innerHTML = '<span class="ct-profile-avatar" aria-hidden="true"></span><span class="ct-profile-trigger-name">Account</span>';

    const launcherButton = document.createElement("button");
    launcherButton.type = "button";
    launcherButton.id = "ct-page-launcher-button";
    launcherButton.className = "ct-page-launcher-trigger";
    launcherButton.setAttribute("aria-label", "Show all pages");
    launcherButton.title = "All pages";
    launcherButton.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg><span>Pages</span>';
    launcherButton.addEventListener("click", function () {
      window.dispatchEvent(new CustomEvent("mechnar:show-page-launcher"));
    });

    toolbar.append(backCloseGroup, launcherButton, searchWrap, actions);
    actions.append(toggle, notificationsButton, feedbackButton, assistantButton, profileButton);

    function getUser() {
      return window.CleanTrackAuth && window.CleanTrackAuth.getCurrentUser
        ? window.CleanTrackAuth.getCurrentUser()
        : null;
    }

    function readAccountAvatar(id) { try { return (id != null ? localStorage.getItem("cleantrack.avatar." + id) : "") || localStorage.getItem("cleantrack.avatar.current") || ""; } catch (_) { return ""; } }
    function updateProfileTrigger() {
      const user = getUser();
      const avatar = profileButton.querySelector(".ct-profile-avatar");
      const name = profileButton.querySelector(".ct-profile-trigger-name");
      const savedAvatar = user && user.id != null ? readAccountAvatar(user.id) : "";
      if (avatar) {
        avatar.textContent = "";
        avatar.style.backgroundImage = savedAvatar ? "url('" + savedAvatar + "')" : "none";
        avatar.style.backgroundSize = "cover";
        avatar.style.backgroundPosition = "center";
        avatar.style.backgroundRepeat = "no-repeat";
        avatar.style.color = savedAvatar ? "transparent" : "";
        let image = avatar.querySelector("img");
        if (savedAvatar) {
          if (!image) { image = document.createElement("img"); image.alt = ""; image.draggable = false; avatar.appendChild(image); }
          image.src = savedAvatar;
        } else if (image) image.remove();
      }
      if (name) name.textContent = user && (user.name || user.email) || "Account";
      profileButton.title = user ? (user.name || user.email || "Profile and account") : "Profile and account";
    }

    function styleAvatarNode(avatar, savedAvatar) {
      const isLarge = avatar.classList.contains("ct-profile-avatar-large") || avatar.classList.contains("ct-profile-hero-avatar");
      avatar.style.setProperty("position", "relative", "important");
      avatar.style.setProperty("display", "inline-flex", "important");
      avatar.style.setProperty("flex", isLarge ? "0 0 96px" : "0 0 28px", "important");
      avatar.style.setProperty("width", isLarge ? "96px" : "28px", "important");
      avatar.style.setProperty("height", isLarge ? "96px" : "28px", "important");
      avatar.style.setProperty("min-width", isLarge ? "96px" : "28px", "important");
      avatar.style.setProperty("min-height", isLarge ? "96px" : "28px", "important");
      avatar.style.setProperty("max-width", isLarge ? "96px" : "28px", "important");
      avatar.style.setProperty("max-height", isLarge ? "96px" : "28px", "important");
      avatar.style.setProperty("aspect-ratio", "1 / 1", "important");
      avatar.style.setProperty("box-sizing", "border-box", "important");
      avatar.style.setProperty("overflow", "hidden", "important");
      avatar.style.setProperty("border-radius", "50%", "important");
      avatar.style.setProperty("background-image", savedAvatar ? "url('" + savedAvatar + "')" : "none", "important");
      avatar.style.setProperty("background-size", "cover", "important");
      avatar.style.setProperty("background-position", "center", "important");
      avatar.style.setProperty("background-repeat", "no-repeat", "important");
      avatar.style.color = savedAvatar ? "transparent" : "";
      let image = avatar.querySelector("img.ct-avatar-image");
      if (savedAvatar) {
        if (!image) { image = document.createElement("img"); image.className = "ct-avatar-image"; image.alt = ""; image.draggable = false; avatar.appendChild(image); }
        image.src = savedAvatar;
        Object.assign(image.style, {position:"absolute",inset:"0",display:"block",width:"100%",height:"100%",minWidth:"100%",minHeight:"100%",maxWidth:"none",maxHeight:"none",objectFit:"cover",borderRadius:"50%",zIndex:"1",pointerEvents:"none"});
      } else if (image) image.remove();
    }
    function syncAccountAvatar(detail) {
      const currentUser = getUser();
      if (!currentUser || currentUser.id == null) return;
      const incoming = detail && typeof detail.avatar === "string" ? detail.avatar : "";
      if (incoming) {
        try { localStorage.setItem("cleantrack.avatar." + currentUser.id, incoming); localStorage.setItem("cleantrack.avatar.current", incoming); } catch (_) {}
      }
      const savedAvatar = incoming || readAccountAvatar(currentUser.id);
      updateProfileTrigger();
      document.querySelectorAll(".ct-profile-avatar, .ct-profile-hero-avatar, .ct-profile-avatar-large").forEach(avatar => styleAvatarNode(avatar, savedAvatar));
    }
    window.CleanTrackSyncAccountAvatar = syncAccountAvatar;
    window.addEventListener("cleantrack:avatar-updated", event => {
      syncAccountAvatar(event.detail || {});
    });;

    function closeSearch() {
      searchWrap.querySelector("#ct-global-search-results").hidden = true;
      searchWrap.querySelector("#ct-global-search-input").setAttribute("aria-expanded", "false");
    }

    function normalized(value) {
      return String(value || "").toLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").trim();
    }

    const pageKeywords = {
      dashboard: "overview today organization-wide metrics compliance progress overdue summary",
      home: "home workspace landing welcome shortcuts",
      workspace: "my workspace supervisor desk daily work",
      "my-desk": "my desk employee assigned work tasks today",
      staff: "staff people employees personnel users workforce",
      personnel: "personnel team members employees people staffing",
      invitations: "invite join registration members access",
      teams: "teams group members workforce",
      locations: "locations sites buildings facilities places",
      sites: "sites locations buildings zones facilities",
      zones: "zones areas rooms sections locations",
      operations: "tasks task assignments work orders schedules checklist due dates execution",
      "my-tasks": "my tasks assigned work checklist due date",
      reviews: "reviews approvals verification evidence submissions logs",
      "my-history": "history previous completed tasks activity records",
      analytics: "analytics performance trends metrics charts insights",
      performance: "performance service levels quality rates scores",
      reports: "reports export csv summaries data",
      announcements: "announcements alerts notices notifications updates",
      "team-channel": "team channel messages collaboration discussion",
      skills: "skills eligibility training qualification",
      coverage: "delegation coverage shifts handover responsibilities",
      audit: "audit trail access changes accountability events",
      settings: "settings preferences personal account profile",
      "org-settings": "organization settings company profile organization code membership policies archive audit trail permissions",
      billing: "billing plan subscription invoice payment",
      profile: "profile account personal information email role organization"
    };

    function buildSearchResults(query) {
      const user = getUser();
      const menu = window.CleanTrackNavigation && window.CleanTrackNavigation.getMenu
        ? window.CleanTrackNavigation.getMenu(user && user.role)
        : [];
      const q = normalized(query);
      if (!q) return [];

      const terms = q.split(/\\s+/).filter(Boolean);
      function scoreLabel(label, searchable) {
        const labelNorm = normalized(label);
        const words = labelNorm.split(/\\s+/);
        if (labelNorm.startsWith(q)) return 500;
        if (words.some(word => word.startsWith(q))) return 400;
        if (labelNorm.includes(q)) return 300;
        if (terms.length > 1 && terms.every(term => labelNorm.includes(term))) return 280;
        if (searchable.startsWith(q)) return 200;
        if (terms.every(term => searchable.includes(term))) return 100 + terms.filter(term => searchable.includes(term)).length;
        return -1;
      }

      const pages = menu.map(item => {
        const searchable = normalized(item.label + " " + item.id + " " + (pageKeywords[item.id] || ""));
        const score = scoreLabel(item.label, searchable);
        if (score < 0) return null;
        return { kind: "page", id: item.id, label: item.label, detail: "Open page", icon: item.icon || "•", score };
      }).filter(Boolean);

      const visibleMatches = [];
      const pageContent = document.getElementById("page-content");
      if (pageContent) {
        const candidates = Array.from(pageContent.querySelectorAll("h1,h2,h3,h4,p,label,button,a,th,td,[data-searchable]"))
          .filter(el => !el.closest("[hidden]") && el.offsetParent !== null && el.textContent.trim());
        candidates.forEach(el => {
          const text = el.textContent.trim().replace(/\\s+/g, " ");
          const searchable = normalized(text + " " + (el.getAttribute("aria-label") || "") + " " + (el.getAttribute("title") || ""));
          const score = scoreLabel(text, searchable);
          if (score < 0) return;
          if (visibleMatches.some(match => match.element === el || match.element.contains(el) || el.contains(match.element))) return;
          visibleMatches.push({ kind: "content", id: "", label: text.slice(0, 90), detail: "Match on this page", element: el, icon: "↳", score: score - 5 });
        });
      }

      return pages.concat(visibleMatches)
        .sort((a,b) => b.score-a.score || a.label.localeCompare(b.label))
        .slice(0, 10);
    }

    function navigateToResult(result) {
      closeSearch();
      const input = searchWrap.querySelector("#ct-global-search-input");
      input.blur();
      if (result.kind === "page") {
        window.CleanTrackNavigation.setActivePage(result.id);
      } else if (result.element && result.element.isConnected) {
        result.element.scrollIntoView({ behavior: "smooth", block: "center" });
        result.element.classList.add("ct-search-highlight");
        window.setTimeout(() => result.element && result.element.classList.remove("ct-search-highlight"), 1800);
      }
    }

    function renderSearchResults() {
      const input = searchWrap.querySelector("#ct-global-search-input");
      const results = searchWrap.querySelector("#ct-global-search-results");
      const query = input.value.trim();
      results.replaceChildren();
      if (normalized(query).length < 1) {
        results.hidden = true;
        input.setAttribute("aria-expanded", "false");
        return;
      }

      const matches = buildSearchResults(query);
      const heading = document.createElement("div");
      heading.className = "ct-search-results-heading";
      heading.textContent = "SEARCH RESULTS";
      results.appendChild(heading);

      if (!matches.length) {
        const empty = document.createElement("div");
        empty.className = "ct-search-empty";
        empty.textContent = "No matching pages or visible content. Try another keyword.";
        results.appendChild(empty);
      } else {
        matches.forEach((result, index) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "ct-search-result";
          button.setAttribute("role", "option");
          button.setAttribute("aria-selected", "false");
          button.dataset.resultIndex = String(index);
          const icon = document.createElement("span");
          icon.className = "ct-search-result-icon";
          icon.textContent = result.icon;
          const copy = document.createElement("span");
          copy.className = "ct-search-result-copy";
          const label = document.createElement("strong");
          label.textContent = result.label;
          const detail = document.createElement("small");
          detail.textContent = result.detail;
          copy.append(label, detail);
          const enter = document.createElement("span");
          enter.className = "ct-search-result-enter";
          enter.textContent = "↵";
          button.append(icon, copy, enter);
          button.addEventListener("click", () => navigateToResult(result));
          results.appendChild(button);
        });
      }
      results.hidden = false;
      input.setAttribute("aria-expanded", "true");
    }

    const searchInput = searchWrap.querySelector("#ct-global-search-input");
    searchInput.addEventListener("input", renderSearchResults);
    searchInput.addEventListener("focus", renderSearchResults);
    searchInput.addEventListener("keydown", function (event) {
      const results = searchWrap.querySelector("#ct-global-search-results");
      const items = Array.from(results.querySelectorAll(".ct-search-result"));
      const active = items.findIndex(item => item.getAttribute("aria-selected") === "true");
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (!items.length) return;
        event.preventDefault();
        const next = event.key === "ArrowDown"
          ? (active + 1) % items.length
          : (active <= 0 ? items.length - 1 : active - 1);
        items.forEach((item, index) => {
          item.setAttribute("aria-selected", String(index === next));
        });
        items[next].scrollIntoView({ block: "nearest" });
      } else if (event.key === "Enter") {
        event.preventDefault();
        const selected = items.find(item => item.getAttribute("aria-selected") === "true") || items[0];
        if (selected) selected.click();
      } else if (event.key === "Escape") {
        closeSearch();
      }
    });
    document.addEventListener("click", function (event) {
      if (!searchWrap.contains(event.target)) closeSearch();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        const dialog = document.getElementById("app-modal");
        const active = document.activeElement;
        const isEditing = active && (
          active.matches("input, textarea, select, [contenteditable='true']") ||
          active.isContentEditable
        );
        const results = searchWrap.querySelector("#ct-global-search-results");
        const searchIsOpen = results && !results.hidden;
        if (searchIsOpen) {
          closeSearch();
          return;
        }
        if (isEditing || (dialog && (dialog.open || dialog.hasAttribute("open")))) return;
        const navApi = window.CleanTrackNavigation;
        if (navApi && navApi.canGoBack && navApi.canGoBack()) {
          event.preventDefault();
          navApi.goBack();
          updateBackButton();
        }
      }
    });

    document.addEventListener("keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === "k") {
        event.preventDefault();
        searchInput.focus();
        searchInput.select();
      }
    });

    function openWorkspaceDialog(title, buildContent) {
      const dialog = document.getElementById("app-modal");
      const titleElement = document.getElementById("modal-title");
      const content = document.getElementById("modal-content");
      if (!dialog || !titleElement || !content) return;
      titleElement.textContent = title;
      content.replaceChildren();
      buildContent(content);
      if (typeof dialog.showModal === "function") {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    }

    function appendText(parent, tag, value, className) {
      const el = document.createElement(tag);
      if (className) el.className = className;
      el.textContent = value;
      parent.appendChild(el);
      return el;
    }

    function addDialogButton(parent, label, handler, className) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = className || "ct-help-secondary-button";
      button.textContent = label;
      button.addEventListener("click", handler);
      parent.appendChild(button);
      return button;
    }

    function appendDialogActions(parent, buttons) {
      const row = document.createElement("div");
      row.className = "ct-help-dialog-actions";
      buttons.forEach(button => addDialogButton(row, button.label, button.action, button.className));
      parent.appendChild(row);
    }

    function openNotifications() {
      const user = getUser();
      openWorkspaceDialog("Organization activity", content => {
        const wrap = appendText(content, "div", "", "ct-notification-feed");
        appendText(wrap, "p", "Recent organization activity", "ct-help-lead");
        appendText(wrap, "p", "Activities from the last 7 days only. Announcements and targeted alerts are managed separately.", "ct-help-note");
        const status = appendText(wrap, "p", "Loading recent activity…", "ct-notification-status");
        const list = document.createElement("div");
        list.className = "ct-notification-list";
        wrap.appendChild(list);
        const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const now = new Date();
        const params = new URLSearchParams({
          from: cutoff.getFullYear()+"-"+String(cutoff.getMonth()+1).padStart(2,"0")+"-"+String(cutoff.getDate()).padStart(2,"0"),
          to: now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0"),
          limit: "100",
          offset: "0"
        });
        const api = window.CleanTrackApi;
        if (!api || typeof api.get !== "function") {
          status.textContent = "The activity service is unavailable. No sample notifications are shown.";
          return;
        }
        api.get("audit-trail?" + params.toString()).then(result => {
          const entries = Array.isArray(result && result.entries) ? result.entries : [];
          const recent = entries.filter(entry => {
            const raw = entry.created_at || entry.timestamp || entry.occurred_at;
            const date = raw ? new Date(raw) : null;
            return date && !Number.isNaN(date.getTime()) && date >= cutoff && date <= now;
          }).sort((a,b) => new Date(b.created_at || b.timestamp || b.occurred_at) - new Date(a.created_at || a.timestamp || a.occurred_at));
          list.replaceChildren();
          if (!recent.length) {
            status.textContent = "No activity records were returned for the last 7 days.";
            return;
          }
          status.textContent = "Showing " + recent.length + " activity records from the last 7 days.";
          recent.forEach(entry => {
            const item = document.createElement("article");
            item.className = "ct-notification-item";
            const top = document.createElement("div");
            top.className = "ct-notification-item-top";
            const title = document.createElement("strong");
            title.textContent = String(entry.action_label || entry.action || entry.event_type || entry.event || "Organization activity").replace(/[._-]+/g," ").replace(/\b\w/g,letter=>letter.toUpperCase());
            const time = document.createElement("time");
            const dateValue = entry.created_at || entry.timestamp || entry.occurred_at;
            time.dateTime = dateValue;
            time.textContent = new Date(dateValue).toLocaleString();
            top.append(title,time);
            item.appendChild(top);
            const detail = document.createElement("p");
            const actor = entry.actor_name || entry.user_name || entry.actor || "An organization member";
            const details = entry.details && typeof entry.details === "object" ? entry.details : {};
            const record = entry.affected_record || entry.record_name || entry.target_name || entry.resource_name || entry.entity_name || details.title || details.name || details.label || "";
            const action = String(entry.action_label || entry.action || entry.event_type || entry.event || "performed an activity").replace(/[._-]+/g," ");
            detail.textContent = actor + " — " + action + (record ? ": " + record : "");
            item.appendChild(detail);
            if (entry.outcome) {
              const outcome = document.createElement("span");
              outcome.className = "ct-notification-outcome";
              outcome.textContent = String(entry.outcome).replace(/[._-]+/g," ");
              item.appendChild(outcome);
            }
            list.appendChild(item);
          });
        }).catch(error => {
          status.textContent = "Could not load organization activity. " + String(error && error.message || "Please try again later.");
        });
      });
    }

    function openAssistant() {
      const user = getUser();
      const menu = window.CleanTrackNavigation && window.CleanTrackNavigation.getMenu
        ? window.CleanTrackNavigation.getMenu(user && user.role)
        : [];
      const pageAliases = [
        { keys: ["dashboard", "overview", "home", "today", "summary"], page: "dashboard" },
        { keys: ["task", "tasks", "operation", "operations", "work order", "assignment", "checklist", "overdue"], page: "operations" },
        { keys: ["my work", "my desk", "my task", "assigned to me"], page: "my-desk" },
        { keys: ["staff", "employee", "employees", "people", "member", "personnel"], page: "staff" },
        { keys: ["team", "teams", "group"], page: "teams" },
        { keys: ["location", "locations", "site", "sites", "building", "facility"], page: "locations" },
        { keys: ["zone", "zones", "room", "area", "floor"], page: "zones" },
        { keys: ["review", "reviews", "approve", "approval", "reject", "evidence"], page: "reviews" },
        { keys: ["log", "logs", "audit", "history", "activity"], page: "audit" },
        { keys: ["report", "reports", "export", "csv", "pdf"], page: "reports" },
        { keys: ["analytics", "performance", "ranking", "trend", "metrics"], page: "analytics" },
        { keys: ["announcement", "announcements", "alert", "alerts", "notice"], page: "announcements" },
        { keys: ["message", "messages", "channel", "chat"], page: "team-channel" },
        { keys: ["setting", "settings", "preference"], page: "settings" },
        { keys: ["profile", "account", "avatar", "password", "email"], page: "profile" },
        { keys: ["invite", "invitation", "join request"], page: "invitations" },
        { keys: ["skill", "skills", "training", "qualification"], page: "skills" },
        { keys: ["coverage", "delegation", "handover", "shift"], page: "coverage" }
      ];

      function findPage(id) {
        return menu.find(item => item.id === id);
      }
      function matchPages(question) {
        const q = normalized(question);
        const matchedIds = [];
        pageAliases.forEach(entry => {
          if (entry.keys.some(key => q.includes(normalized(key))) && findPage(entry.page) && !matchedIds.includes(entry.page)) {
            matchedIds.push(entry.page);
          }
        });
        if (!matchedIds.length) {
          buildSearchResults(question).filter(item => item.kind === "page").slice(0, 3).forEach(item => {
            if (!matchedIds.includes(item.id)) matchedIds.push(item.id);
          });
        }
        return matchedIds.slice(0, 4).map(findPage).filter(Boolean);
      }

      function answerQuestion(question) {
        const q = normalized(question);
        const has = (...terms) => terms.some(term => q.includes(normalized(term)));
        if (/^(hi|hello|hey|good morning|good afternoon)\b/.test(q)) {
          return { text: "Hi! I can help you use CleanTrack, understand its workflows, and find the right workspace pages. What are you trying to do?", pages: [] };
        }
        if (has("what can you do", "help me", "help", "capabilities")) {
          return { text: "I can explain CleanTrack workflows, help you find tasks and operations, guide you through locations and zones, explain reviews and logs, and point you to reports, staff, teams, and settings. I only answer about CleanTrack and won't invent live figures or claim an action was completed.", pages: [] };
        }
        if (has("what features", "features does cleantrack", "features of cleantrack", "feature list", "what does cleantrack do", "what can cleantrack do", "product features")) {
          return { text: "CleanTrack is an organisation-focused cleaning and operations workspace. Its implemented areas include: organisation and member access; staff and team management; locations and linked zones; task/operation scheduling and assignment; staff work completion and cleaning logs; supervisor/Admin review and approval; announcements and alerts; analytics and report exports; profile and app settings. Available actions depend on your role, and a feature's presence in the navigation doesn't mean every integration or billing capability is enabled. Ask about any one feature and I can explain its workflow.", pages: matchPages(question) };
        }
        if (has("billing", "bill", "subscription", "subscriptions", "pricing", "upgrade", "plan", "payment", "invoice", "renewal")) {
          return { text: "Billing and plan upgrades: I can't confirm an active self-service billing or subscription workflow from the CleanTrack features wired into this assistant. I won't invent prices, plan limits, payment steps, or claim an upgrade is available. Check whether your Admin navigation has an Organisation/Plan or Billing option. If no such option exists, billing isn't currently exposed in this app version and an organisation owner will need the intended plan-management process from the CleanTrack provider.", pages: matchPages(question) };
        }
        if (has("how does cleantrack work", "how does this app work", "how does the app work", "getting started", "start using cleantrack", "cleantrack workflow", "main workflow")) {
          return { text: "CleanTrack's core workflow is: an Admin sets up the organisation and people; locations represent real sites; zones define working areas within locations; operations/tasks are assigned to staff; staff carry out the work and submit cleaning logs; submitted work can await supervisor/Admin review; reports and analytics summarise available records. Logs are evidence of work/events, while tasks describe planned work. Exact options depend on role and deployment.", pages: matchPages(question) };
        }
        if (has("location", "locations", "site", "building", "facility", "zone", "zones", "floor plan", "map")) {
          return { text: "Locations represent the real-world sites or buildings your organisation works in. Zones are operational areas inside a location, such as a floor, lobby, room, or department. Start with Locations to add or review a site; then use Zones to manage the areas linked to that site. Zones should be based on the location's actual information, not randomly generated.", pages: matchPages(question) };
        }
        if (has("live data", "how many", "count", "status right now", "current number", "show me data")) {
          return { text: "I won't guess live counts or statuses. This version of the assistant doesn't yet query operational records for conversational answers. Open the relevant CleanTrack page to see its current data; live, permission-checked data answers can be added through the backend without introducing a paid AI API.", pages: matchPages(question) };
        }
        if (has("create operation", "create task", "assign task", "assign work", "schedule", "overdue", "task", "tasks", "operation", "operations", "checklist", "work order")) {
          return { text: "For operational work, open Operations to review or manage work items and assignments. Check the task's status, assignee, due date, and required checklist or evidence. A planned operation is not the same as a completion log: the work should be marked complete through the available work flow before it is treated as finished.", pages: matchPages(question) };
        }
        if (has("approve", "approval", "reject", "review", "reviews", "before photo", "after photo", "evidence")) {
          return { text: "Use Reviews to inspect submitted work and its evidence. Check the operation, completion details, and any before/after photos available. Approve only when the submission meets your organisation's requirements; reject it when it needs correction and provide a clear reason if the page supports one.", pages: matchPages(question) };
        }
        if (has("log", "logs", "audit", "history", "who changed", "activity")) {
          return { text: "Logs and audit history are for what actually happened: actions, status changes, and completed or reviewed work. Operations describe intended work; logs record events and outcomes. Open the relevant logs/history page to inspect the records your role is allowed to see.", pages: matchPages(question) };
        }
        if (has("report", "reports", "export", "download", "csv", "pdf", "excel", "xlsx")) {
          return { text: "Open Reports to prepare an export. A useful flow is select the data, apply filters, preview the result, generate it, then download or share it if those options are available. Use Analytics for comparisons and performance trends rather than as a replacement for a report export.", pages: matchPages(question) };
        }
        if (has("staff", "employee", "employees", "people", "member", "personnel", "team", "teams", "invite")) {
          return { text: "Use Staff or Personnel to manage people and Teams to organise members into working groups. Invitations and join requests may need Admin approval. The options shown depend on your CleanTrack role, so I will only suggest pages available in your current navigation.", pages: matchPages(question) };
        }
        if (has("announcement", "announcements", "alert", "alerts", "notification", "notifications")) {
          return { text: "Announcements and Alerts is the place to review or manage organisation notices. Before publishing, confirm the audience and message so the right people receive the update.", pages: matchPages(question) };
        }
        if (has("setting", "settings", "profile", "account", "avatar", "appearance", "theme")) {
          return { text: "Use Profile for account details and Settings for preferences that are available to your role. Organisation-wide settings may be restricted to Admins. If a setting is not visible, I won't assume your account has permission to change it.", pages: matchPages(question) };
        }
        if (has("cleantrack", "how does this app work", "how does the app work", "workflow", "work flow", "getting started", "start using")) {
          return { text: "CleanTrack connects organisation setup, locations, operational zones, teams and assigned tasks. Staff carry out assigned work and submit a cleaning log with the required details/evidence. Submitted work can move to pending approval for a supervisor or admin to review. Reports summarise records for export; audit logs record actions that happened. What you can see and do depends on your role and assigned location. I can check live records when you ask for current tasks, logs, locations or zones.", pages: matchPages(question) };
        }
        if (has("status", "pending", "in progress", "pending approval", "approved", "rejected", "overdue", "completed", "complete")) {
          return { text: "In CleanTrack, task status tells you where planned work is in its workflow. A task generally needs to be assigned and started before a cleaning log can be submitted; submitted work can then await review. A status label alone doesn't prove that a log exists, so for a current case I should check the live task and Logs records instead of guessing. Ask me to check your current tasks or logs.", pages: matchPages(question) };
        }
        if (has("password", "sign in", "login", "log in", "session", "permission", "access denied", "forbidden")) {
          return { text: "For a sign-in or access problem, refresh the app and sign in again. If a page still fails, note which page and action failed; an empty result and an access/API error are different problems. CleanTrack limits records by role and assigned location, so ask an Admin to check your role or assignment if access still looks wrong.", pages: matchPages(question) };
        }
        const pages = matchPages(question);
        if (pages.length) {
          return { text: "I found these related CleanTrack pages. Tell me the outcome you want and I can guide you through the workflow.", pages };
        }
        return { text: "I can explain CleanTrack's workflows and check live records exposed to your signed-in role. I couldn't confidently match that wording to a specific feature, so I won't invent an answer. Try asking in terms of the outcome you want—for example, 'show my current tasks', 'check why Logs is empty', 'how do I submit work for review?', or 'how do I import a location and create zones?'.", pages: matchPages(question) };
      }

      openWorkspaceDialog("Shadow Assistance", content => {
        const modalTitle = document.getElementById("modal-title");
        if (modalTitle) {
          modalTitle.replaceChildren();
          const shadowTapTarget = document.createElement("button");
          shadowTapTarget.type = "button";
          shadowTapTarget.className = "ct-shadow-panel-tap-target";
          shadowTapTarget.setAttribute("aria-label", "Awaken Shadow's crimson eyes");
          const shadowMark = document.createElement("img");
          shadowMark.className = "ct-shadow-panel-mark";
          const normalShadowSrc = "assets/shadow-character-imu.svg?v=3";
          const awakenedShadowSrc = "assets/shadow-character-red-eyes.svg?v=1";
          shadowMark.src = normalShadowSrc;
          shadowMark.alt = "";
          shadowMark.setAttribute("aria-hidden", "true");
          shadowMark.draggable = false;
          shadowTapTarget.append(shadowMark);
          let redEyesTimer;
          const awakenShadow = () => {
            window.clearTimeout(redEyesTimer);
            shadowMark.src = awakenedShadowSrc;
            shadowTapTarget.classList.remove("is-tongue-out");
            void shadowTapTarget.offsetWidth;
            shadowTapTarget.classList.add("is-tongue-out");
            redEyesTimer = window.setTimeout(() => {
              shadowTapTarget.classList.remove("is-tongue-out");
              shadowMark.src = normalShadowSrc;
            }, 900);
          };
          shadowTapTarget.addEventListener("pointerdown", event => {
            event.stopPropagation();
            awakenShadow();
          });
          shadowTapTarget.addEventListener("click", event => {
            event.stopPropagation();
            if (event.detail === 0) awakenShadow();
          });
          const titleText = document.createElement("span");
          titleText.textContent = "Shadow Assistance";
          modalTitle.append(titleText, shadowTapTarget);
          modalTitle.classList.add("ct-shadow-panel-title");
        }
        const wrap = appendText(content, "div", "", "ct-help-dialog ct-assistant-chat");
        appendText(wrap, "p", "Your MECHNAR workspace companion", "ct-help-lead");
        appendText(wrap, "p", "Free built-in guidance. No paid AI API and no external web search.", "ct-help-note");

        const transcript = document.createElement("div");
        transcript.className = "ct-assistant-transcript";
        transcript.setAttribute("role", "log");
        transcript.setAttribute("aria-live", "polite");
        transcript.style.cssText = "display:flex;flex-direction:column;gap:10px;max-height:300px;overflow:auto;padding:12px;margin:10px 0;border:1px solid var(--border-color,rgba(255,255,255,.12));border-radius:12px;background:var(--surface-secondary,rgba(0,0,0,.12));";
        wrap.appendChild(transcript);

        const historyKey = "cleantrack_assistant_history_v1";
        let history = [];
        try { const saved = JSON.parse(window.localStorage.getItem(historyKey) || "[]"); if (Array.isArray(saved)) history = saved.filter(item => item && (item.role === "user" || item.role === "assistant") && typeof item.text === "string").slice(-80); } catch (_) { history = []; }
        function saveHistory() { try { window.localStorage.setItem(historyKey, JSON.stringify(history.slice(-80))); } catch (_) {} }
        function addMessage(role, text, persist = true) {
          const bubble = document.createElement("div");
          bubble.className = "ct-assistant-message ct-assistant-message-" + role;
          bubble.style.cssText = "align-self:" + (role === "user" ? "flex-end" : "flex-start") + ";max-width:92%;padding:10px 12px;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere;" +
            (role === "user"
              ? "background:var(--accent-color,#6d63a8);color:#fff;"
              : "background:var(--surface-color,rgba(255,255,255,.06));border:1px solid var(--border-color,rgba(255,255,255,.10));");
          bubble.textContent = text;
          transcript.appendChild(bubble);
          if (persist) {
            history.push({ role: role, text: String(text), at: new Date().toISOString() });
            history = history.slice(-80);
            saveHistory();
          }
          transcript.scrollTop = transcript.scrollHeight;
          return bubble;
        }

        function addPageLinks(parent, pages) {
          if (!pages.length) return;
          const group = document.createElement("div");
          group.className = "ct-assistant-matches";
          group.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin:2px 0 8px;";
          pages.forEach(page => addDialogButton(group, "Open " + page.label, () => {
            const modal = document.getElementById("app-modal");
            if (modal && modal.open) modal.close();
            if (window.CleanTrackNavigation && window.CleanTrackNavigation.setActivePage) {
              window.CleanTrackNavigation.setActivePage(page.id);
            }
          }, "ct-help-secondary-button"));
          parent.appendChild(group);
        }

        const initial = document.createElement("div");
        initial.style.cssText = "display:flex;flex-direction:column;align-items:flex-start;gap:8px;";
        transcript.appendChild(initial);
        if (history.length) {
          history.forEach(item => addMessage(item.role, item.text, false));
        } else {
          addMessage("assistant", "Hello. I'm Shadow, your MECHNAR workspace companion. I can guide you through operations, locations and zones, reviews, logs, reports, staff, and settings.");
        }
        const starterRow = document.createElement("div");
        starterRow.style.cssText = "display:flex;flex-wrap:wrap;gap:7px;margin:0 0 10px;";
        [
          "What features does CleanTrack have?",
          "Why are my logs empty?",
          "How are locations and zones linked?",
          "How does billing or upgrading work?"
        ].forEach(prompt => addDialogButton(starterRow, prompt, () => submitQuestion(prompt), "ct-help-secondary-button"));
        wrap.appendChild(starterRow);

        const form = document.createElement("form");
        form.className = "ct-assistant-form";
        form.style.cssText = "display:flex;gap:8px;align-items:stretch;";
        const input = document.createElement("input");
        input.type = "text";
        input.name = "question";
        input.autocomplete = "off";
        input.placeholder = "Ask Shadow about your workspace…";
        input.setAttribute("aria-label", "Ask Shadow Assistance");
        input.style.flex = "1";
        const go = document.createElement("button");
        go.type = "submit";
        go.className = "ct-help-action-button";
        go.textContent = "Send";
        form.append(input, go);
        form.addEventListener("submit", event => {
          event.preventDefault();
          submitQuestion(input.value);
        });
        wrap.appendChild(form);

        function isLogDiagnosisQuestion(question) {
          const q = normalized(question);
          const asksForLiveState = /\b(why|not showing|missing|empty|no logs|test|diagnos|check|problem|issue|troubleshoot|where are|how many|show|list|current|latest|recent|my logs|any logs|logs today|logs yesterday|status)\b/.test(q);
          return /\blogs?\b/.test(q) && asksForLiveState && !/\b(how do logs work|what are logs|difference between logs and operations|explain logs)\b/.test(q);
        }

        function responseRows(value, keys) {
          if (Array.isArray(value)) return value;
          for (const key of keys) if (value && Array.isArray(value[key])) return value[key];
          return null;
        }
        function liveDataIntent(question) {
          const q = normalized(question);
          const asksLive = /\b(show|list|find|check|count|how many|current|latest|recent|today|yesterday|right now|my |why|not showing|missing|empty|status|overview|summary|what .* have|do we have|are there)\b/.test(q);
          if (!asksLive) return null;
          if (/\b(logs?|cleaning logs|audit|activity history)\b/.test(q)) return "logs";
          if (/\b(tasks?|operations?|work orders?|overdue)\b/.test(q)) return "tasks";
          if (/\b(zones?|floors?|rooms?)\b/.test(q)) return "zones";
          if (/\b(locations?|sites?|buildings?|facilities)\b/.test(q)) return "locations";
          if (/\b(staff|employees?|people|members|personnel)\b/.test(q)) return "staff";
          if (/\b(teams?)\b/.test(q)) return "teams";
          if (/\b(alerts?|announcements?|notifications?)\b/.test(q)) return "alerts";
          if (/\b(organisation|organization|workspace|dashboard|overview|overall|summary|kpis?)\b/.test(q)) return "overview";
          return null;
        }

        function shortValue(value, fallback) {
          return value === null || value === undefined || value === "" ? fallback : String(value);
        }

        async function answerLiveQuestion(question, intent) {
          const api = window.CleanTrackApi;
          if (!api || typeof api.get !== "function") return "I can't reach CleanTrack's API client on this page. Refresh the app and retry; I won't guess live figures.";
          const endpoints = {
            me: "/auth/me", logs: "/logs", tasks: "/tasks", zones: "/zones",
            locations: "/locations", staff: "/users", teams: "/teams",
            alerts: "/alerts", overview: "/analytics/dashboard"
          };
          const requests = intent === "logs" ? ["me", "tasks", "logs"] :
            intent === "overview" ? ["me", "tasks", "logs", "locations", "zones", "overview"] :
            ["me", intent];
          const results = await Promise.all(requests.map(async key => {
            try { return { key, ok: true, value: await api.get(endpoints[key]) }; }
            catch (error) { return { key, ok: false, error }; }
          }));
          const byKey = Object.fromEntries(results.map(result => [result.key, result]));
          const meResult = byKey.me;
          const account = meResult && meResult.ok ? (meResult.value.user || meResult.value) : null;
          const role = String(account && account.role || "").toLowerCase();
          const roleLabel = role ? role.replace(/[_-]+/g, " ") : "";
          const rowsFor = (key, keys) => {
            const result = byKey[key];
            return result && result.ok ? responseRows(result.value, keys) : null;
          };
          const labels = {
            logs: ["logs", ["logs", "items", "results"]],
            tasks: ["tasks", ["tasks", "items", "results"]],
            zones: ["zones", ["zones", "items", "results"]],
            locations: ["locations", ["locations", "items", "results"]],
            staff: ["staff members", ["users", "staff", "members", "items", "results"]],
            teams: ["teams", ["teams", "items", "results"]],
            alerts: ["alerts", ["alerts", "items", "results"]]
          };
          if (intent === "overview") {
            const taskRows = rowsFor("tasks", labels.tasks[1]);
            const logRows = rowsFor("logs", labels.logs[1]);
            const locationRows = rowsFor("locations", labels.locations[1]);
            const zoneRows = rowsFor("zones", labels.zones[1]);
            const dash = byKey.overview && byKey.overview.ok ? byKey.overview.value : null;
            const parts = ["Live CleanTrack overview" + (account ? " for your " + (roleLabel || "account") + " view" : "") + ":"];
            if (taskRows) parts.push("Tasks visible: " + taskRows.length + ".");
            if (logRows) parts.push("Logs visible: " + logRows.length + ".");
            if (locationRows) parts.push("Locations visible: " + locationRows.length + ".");
            if (zoneRows) parts.push("Zones visible: " + zoneRows.length + ".");
            if (dash) parts.push("Dashboard summary is available from the live analytics endpoint.");
            const failures = results.filter(r => !r.ok);
            if (!taskRows && !logRows && !locationRows && !zoneRows && !dash) return explainLiveFailure(failures, role);
            if (failures.length) parts.push("Some sources weren't available for your role or at this moment: " + failures.map(r => r.key).join(", ") + ". Counts above include only sources that responded successfully.");
            parts.push("These are records visible through your account's API permissions, not organisation-wide totals unless your role permits that scope.");
            return parts.join("\n");
          }
          if (intent === "logs") {
            const logs = rowsFor("logs", labels.logs[1]);
            const tasks = rowsFor("tasks", labels.tasks[1]);
            if (logs === null) {
              const logResult = byKey.logs;
              const logStatus = logResult && logResult.error && logResult.error.status;
              const failedKeys = results.filter(r => !r.ok).map(r => r.key);
              if (logStatus === 404) return "I couldn't check live Logs because the configured CleanTrack backend returned 404 for the Logs endpoint. A 404 means this backend doesn't recognise that route; it does not mean the Logs table is empty. The current configured API is " + String((window.CleanTrackConfig && window.CleanTrackConfig.apiBaseUrl) || "the configured backend") + ". Check that Render is running the backend version containing GET /api/logs and that the frontend's API base URL points to that service. Failed checks: " + failedKeys.join(", ") + ".";
              return explainLiveFailure(results.filter(r => !r.ok), role);
            }
            const parts = ["Live Logs check" + (account ? " (" + roleLabel + " view)" : "") + ":", "Logs visible to this account: " + logs.length + "."];
            if (tasks !== null) {
              const counts = {};
              tasks.forEach(t => { const status = String(t.status || "unknown").toLowerCase(); counts[status] = (counts[status] || 0) + 1; });
              parts.push("Tasks visible: " + tasks.length + (Object.keys(counts).length ? " (" + Object.entries(counts).map(([k,v]) => k + ": " + v).join(", ") + ")" : "") + ".");
              const inProgress = tasks.filter(t => String(t.status || "").toLowerCase() === "in-progress");
              const pending = tasks.filter(t => String(t.status || "").toLowerCase() === "pending-approval");
              if (!logs.length && inProgress.length) parts.push("There are " + inProgress.length + " in-progress task(s) but no visible logs. The API accepts a cleaning log only for an in-progress task and its matching zone; check the task assignment/zone and submit the log from the task workflow.");
              else if (!logs.length && pending.length) parts.push(pending.length + " task(s) are pending approval, but this Logs query returned none. That is a mismatch worth checking in the live backend or page filter; it isn't safe to assume no log exists.");
              else if (!logs.length) parts.push("No logs are returned for your permitted view. This can mean no logs have been submitted in that scope, or the role/location scope differs from what you expected.");
              else parts.push("The API returned log records, so if the Logs page looks empty, refresh it and clear page filters. If it remains empty, the page may be failing to render or using a different filter.");
            } else parts.push("Tasks could not be cross-checked, so I can't explain the reason from task status.");
            const failed = results.filter(r => !r.ok);
            if (failed.length) parts.push("Unavailable sources: " + failed.map(r => r.key).join(", ") + ". I have not treated a failed request as zero records.");
            return parts.join("\n");
          }
          const spec = labels[intent];
          const rows = spec ? rowsFor(intent, spec[1]) : null;
          if (!spec) return "I couldn't match that to a live CleanTrack data source.";
          if (rows === null) return explainLiveFailure(results.filter(r => !r.ok), role, intent);
          const q = normalized(question);
          const statusCounts = {};
          rows.forEach(row => { const status = String(row.status || "unknown").toLowerCase(); statusCounts[status] = (statusCounts[status] || 0) + 1; });
          const parts = ["Live " + spec[0] + " visible to your account: " + rows.length + "."];
          if (Object.keys(statusCounts).length && intent !== "locations" && intent !== "zones") parts.push("Status breakdown: " + Object.entries(statusCounts).map(([k,v]) => k + ": " + v).join(", ") + ".");
          const candidates = rows.slice(0, 8).map(row => {
            const name = shortValue(row.name || row.title || row.task_name || row.operation_name || row.location_name || row.zone_name || row.subject, "(unnamed record)");
            const extra = [row.status, row.location_name, row.zone_name, row.staff_name || row.assigned_to_name].filter(Boolean).join(" · ");
            return "• " + name + (extra ? " — " + extra : "");
          });
          if (candidates.length) parts.push("Recent records:\n" + candidates.join("\n"));
          if (!rows.length) parts.push("The request succeeded and returned no records in the data scope your account can access. That is different from an API error.");
          if (intent === "staff" && role === "supervisor") parts.push("The staff directory endpoint only exposes staff data to authorised Admin/Supervisor roles; results are still subject to backend access rules.");
          if (byKey[intent] && byKey[intent].ok && !responseRows(byKey[intent].value, spec[1])) parts.push("The endpoint responded, but its data shape was not recognised; I won't invent a count.");
          return parts.join("\n");
        }

        function explainLiveFailure(failures, role, intent) {
          const first = failures && failures[0];
          const status = first && first.error && first.error.status;
          if (status === 401 || status === 403) return "I couldn't read " + (intent || "the requested records") + " with this session. Your session may have expired or your role may not have access to that endpoint. Please sign in again; if it persists, ask an Admin to check the role/location assignment. This is not evidence that the data is empty.";
          if (status === 404) return "CleanTrack's configured backend did not find the requested endpoint. This may indicate that the frontend is connected to a different or outdated backend version. I haven't treated that as zero records.";
          return "I couldn't retrieve the live CleanTrack data just now. The backend may be unavailable, waking up, or the request may have failed. Refresh and retry; I won't invent a count or treat this as an empty result.";
        }


        async function diagnoseLiveLogs() {
          const api = window.CleanTrackApi;
          if (!api || typeof api.get !== "function") {
            return "I couldn't check live Logs because the CleanTrack API client isn't available on this page. Refresh CleanTrack and try again.";
          }
          const results = await Promise.allSettled([
            api.get("/auth/me"),
            api.get("/tasks"),
            api.get("/logs")
          ]);
          const failed = results.map((r, i) => ({ result: r, label: ["account/session", "tasks", "logs"][i] })).filter(x => x.result.status === "rejected");
          if (failed.length === 3) {
            const err = failed[0].result.reason;
            const status = err && err.status;
            if (status === 401 || status === 403) return "I couldn't access your live CleanTrack records because your session may have expired or your account doesn't have permission. Please sign in again and retry. I have not treated this as an empty Logs page.";
            return "I couldn't reach the live CleanTrack records just now. This can happen if the backend is waking up, unavailable, or the session needs refreshing. Please refresh CleanTrack and retry in a moment. I have not assumed that you have zero logs.";
          }
          const account = results[0].status === "fulfilled" ? (results[0].value.user || results[0].value) : null;
          const tasks = results[1].status === "fulfilled" ? responseRows(results[1].value, ["tasks", "items", "results"]) : null;
          const logs = results[2].status === "fulfilled" ? responseRows(results[2].value, ["logs", "items", "results"]) : null;
          const lines = ["I checked the live CleanTrack endpoints available to your signed-in account."];
          if (account) {
            const role = account.role ? String(account.role).replace(/[_-]+/g, " ") : "account";
            lines.push("Account role: " + role + (account.organization_name ? "; organisation: " + account.organization_name : "") + ".");
          } else {
            lines.push("The account endpoint failed, so I couldn't confirm your role.");
          }
          if (tasks === null) {
            const e = results[1].reason;
            lines.push("I couldn't load the tasks needed to cross-check the Logs state. " + (e && (e.status === 401 || e.status === 403) ? "Your session or permissions may need attention." : "The live service may be temporarily unavailable.") + " I won't guess the task count.");
          } else {
            const statusCounts = {};
            tasks.forEach(t => { const st = String(t.status || "unknown").toLowerCase(); statusCounts[st] = (statusCounts[st] || 0) + 1; });
            lines.push("Tasks visible to this account: " + tasks.length + (Object.keys(statusCounts).length ? " (" + Object.entries(statusCounts).map(([k,v]) => k + ": " + v).join(", ") + ")" : "") + ".");
          }
          if (logs === null) {
            const e = results[2].reason;
            lines.push("I couldn't load the live Logs records. " + (e && (e.status === 401 || e.status === 403) ? "Your session or permissions may need attention." : "The service may be temporarily unavailable.") + " This does not mean there are no logs.");
          } else {
            lines.push("Logs visible to this account: " + logs.length + ".");
            if (logs.length === 0 && tasks && tasks.length === 0) {
              lines.push("Finding: both endpoints returned no visible records. This account currently has no tasks or logs in its permitted view, or the backend is filtering them by role/location/organisation.");
            } else if (logs.length === 0 && tasks) {
              const active = tasks.filter(t => String(t.status || "").toLowerCase() === "in-progress");
              const awaiting = tasks.filter(t => String(t.status || "").toLowerCase() === "pending-approval");
              if (active.length) lines.push("Finding: " + active.length + " task(s) are in progress but no logs are visible. Logs are created when a cleaning log is submitted for an in-progress task with its matching zone; open one of those tasks, confirm its zone, then submit the work log.");
              else if (awaiting.length) lines.push("Finding: " + awaiting.length + " task(s) are awaiting approval but the Logs endpoint returned none. That mismatch needs checking in the backend data/API or role/location scope; I can't safely conclude that no logs exist.");
              else lines.push("Finding: there are no visible in-progress tasks to submit logs against. Check task assignment and status in Operations, then start an eligible task before submitting a log.");
            } else if (logs.length > 0) {
              lines.push("Finding: logs do exist in the current account's permitted view. If the Logs page looks empty, refresh it and check that page's filters; if it remains empty, the page may be failing to load or applying a different scope.");
            }
          }
          if (failed.length && failed.length < 3) lines.push("Some live requests failed (" + failed.map(x => x.label).join(", ") + "); conclusions above are limited to endpoints that responded.");
          lines.push("I only read data; I did not change tasks or logs.");
          return lines.join("\n");
        }

        async function submitQuestion(rawQuestion) {
          const question = String(rawQuestion || "").trim();
          if (!question) {
            input.focus();
            return;
          }
          addMessage("user", question);
          input.value = "";
          const liveIntent = liveDataIntent(question);
          if (liveIntent) {
            const pending = addMessage("assistant", "Checking live CleanTrack records…");
            let answer;
            try { answer = await answerLiveQuestion(question, liveIntent); }
            catch (_) { answer = "The live CleanTrack check failed unexpectedly. No records were changed. Please retry; I won't guess the data."; }
            pending.textContent = answer;
            history.push({ role: "assistant", text: answer, at: new Date().toISOString() });
            history = history.slice(-80);
            saveHistory();
          } else {
            const answer = answerQuestion(question);
            addMessage("assistant", answer.text);
            if (answer.pages.length) {
              const linkRow = document.createElement("div");
              linkRow.style.cssText = "display:flex;flex-direction:column;align-items:flex-start;gap:6px;margin-left:4px;";
              addPageLinks(linkRow, answer.pages);
              transcript.appendChild(linkRow);
              transcript.scrollTop = transcript.scrollHeight;
            }
          }
          input.focus();
        }
        input.focus();
      });
    }

    function openProfile() {
      const user = getUser();
      const menu = window.CleanTrackNavigation.getMenu(user && user.role);
      const modal = document.getElementById("app-modal");
      openWorkspaceDialog("Account", content => {
        const wrap = appendText(content, "div", "", "ct-help-dialog ct-profile-dialog ct-profile-dialog-v2");
        const accountView = document.createElement("div");
        accountView.className = "ct-profile-account-view";
        const summary = document.createElement("section");
        summary.className = "ct-profile-hero";
        const savedAvatar = user && user.id != null ? readAccountAvatar(user.id) : "";
        const avatar = appendText(summary, "div", "", "ct-profile-avatar ct-profile-avatar-large ct-profile-hero-avatar");
        Object.assign(avatar.style, {position:"relative",display:"inline-flex",flex:"0 0 96px",width:"96px",height:"96px",minWidth:"96px",minHeight:"96px",maxWidth:"96px",maxHeight:"96px",aspectRatio:"1 / 1",boxSizing:"border-box",overflow:"hidden",borderRadius:"50%"});
        if (savedAvatar) {
          avatar.style.backgroundImage = "url('" + savedAvatar + "')";
          avatar.style.backgroundSize = "cover";
          avatar.style.backgroundPosition = "center";
          avatar.style.color = "transparent";
          const image = document.createElement("img");
          image.className = "ct-avatar-image";
          image.alt = "";
          image.draggable = false;
          image.src = savedAvatar;
          Object.assign(image.style, {position:"absolute",inset:"0",display:"block",width:"100%",height:"100%",minWidth:"100%",minHeight:"100%",maxWidth:"none",maxHeight:"none",objectFit:"cover",borderRadius:"50%",zIndex:"1",pointerEvents:"none"});
          avatar.appendChild(image);
        }
        avatar.setAttribute("role", "button");
        avatar.setAttribute("tabindex", "0");
        avatar.setAttribute("aria-label", "Change profile picture");
        avatar.title = "Change profile picture";
        avatar.setAttribute("aria-description", "Click the round avatar to choose a profile picture.");
        const identity = document.createElement("div");
        identity.className = "ct-profile-identity";
        appendText(identity, "p", "ACCOUNT", "ct-profile-eyebrow");
        appendText(identity, "h3", user && (user.name || "CleanTrack user") || "CleanTrack user", "ct-profile-name");
        appendText(identity, "p", user && user.email || "Email not available", "ct-profile-email");
        const roleLabel = user && user.role ? String(user.role).replace(/[_-]+/g," ").replace(/\b\w/g,letter=>letter.toUpperCase()) : "Member";
        appendText(identity, "span", roleLabel, "ct-profile-role-pill");
        summary.appendChild(identity);
        accountView.appendChild(summary);
        const avatarControls = document.createElement("div");
        avatarControls.className = "ct-profile-avatar-controls";
        const avatarInput = document.createElement("input");
        avatarInput.type = "file";
        avatarInput.accept = "image/png,image/jpeg,image/webp,image/gif";
        avatarInput.className = "ct-profile-avatar-file";
        avatarInput.id = "ct-account-avatar-file";
        const avatarLabel = document.createElement("label");
        avatarLabel.htmlFor = avatarInput.id;
        avatarLabel.className = "ct-profile-avatar-select";
        avatarLabel.textContent = "Choose profile picture";
        const avatarHint = appendText(avatarControls, "p", "", "ct-profile-avatar-hint");
        avatarInput.setAttribute("aria-label", "Choose profile picture");
        avatarInput.tabIndex = -1;
        avatarInput.style.display = "none";
        avatarLabel.style.display = "none";
        const openAvatarPicker = () => avatarInput.click();
        avatarControls.append(avatarLabel, avatarInput);
        avatar.addEventListener("click", openAvatarPicker);
        avatar.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openAvatarPicker(); } });
        avatarInput.addEventListener("change", () => {
          const file = avatarInput.files && avatarInput.files[0];
          if (!file || !user || user.id == null) return;
          if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type || "")) { avatarHint.textContent = "Choose a PNG, JPG, WEBP, or GIF image."; return; }
          if (file.size > 2 * 1024 * 1024) { avatarHint.textContent = "Choose an image smaller than 2 MB."; return; }
          const reader = new FileReader();
          reader.onload = () => {
            const data = String(reader.result || "");
            try { localStorage.setItem("cleantrack.avatar.current", data); localStorage.setItem("cleantrack.avatar." + user.id, data); }
            catch (_) { avatarHint.textContent = "Unable to save the image in this browser. Try a smaller picture."; return; }
            avatar.textContent = "";
            avatar.style.backgroundImage = "url('" + data + "')";
            avatar.style.backgroundSize = "cover";
            avatar.style.backgroundPosition = "center";
            avatar.style.color = "transparent";
            let image = avatar.querySelector("img.ct-avatar-image");
            if (!image) { image = document.createElement("img"); image.className = "ct-avatar-image"; image.alt = ""; image.draggable = false; avatar.appendChild(image); }
            image.src = data;
            updateProfileTrigger();
            window.dispatchEvent(new CustomEvent("cleantrack:avatar-updated", { detail: { userId: user.id, avatar: data } }));
            avatarHint.textContent = "Profile picture updated.";
          };
          reader.onerror = () => { avatarHint.textContent = "Unable to read this image."; };
          reader.readAsDataURL(file);
        });
        accountView.appendChild(avatarControls);

        const section = document.createElement("section");
        section.className = "ct-profile-section";
        const sectionHeading = document.createElement("div");
        sectionHeading.className = "ct-profile-section-heading";
        appendText(sectionHeading, "h4", "Account details");
        appendText(sectionHeading, "p", "");
        section.appendChild(sectionHeading);
        const data = document.createElement("dl");
        data.className = "ct-profile-data ct-profile-data-v2";
        const organization = user && (user.organization_name || user.organisation_name || user.organization || user.org_name);
        const phone = user && (user.phone || user.phone_number || user.mobile);
        const createdAt = user && (user.created_at || user.createdAt || user.joined_at || user.member_since);
        const accountStatus = user && (user.account_status || user.status || user.membership_status);
        const emailVerified = user && (user.emailVerified === true || user.email_verified === true || user.is_email_verified === true);
        const fields = [
          ["Account ID", user && user.id != null ? String(user.id) : "Not available"],
          ["Email address", user && user.email || "Not provided"],
          ["Organization", organization && typeof organization === "string" ? organization : organization && (organization.name || organization.organization_name) || "Not assigned"],
          ["Account role", roleLabel],
          ["Account status", accountStatus ? String(accountStatus).replace(/[_-]+/g," ").replace(/\b\w/g,letter=>letter.toUpperCase()) : "Active session"],
          ["Email verification", emailVerified ? "Verified" : "Not confirmed"],
          ["Phone", phone || "Not provided"],
          ["Member since", createdAt && !Number.isNaN(new Date(createdAt).getTime()) ? new Date(createdAt).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}) : "Not available"]
        ];
        fields.forEach(([label,value]) => {
          const item = document.createElement("div");
          item.className = "ct-profile-data-item";
          appendText(item,"dt",label);
          appendText(item,"dd",String(value));
          data.appendChild(item);
        });
        section.appendChild(data);
        accountView.appendChild(section);


        const actionsRow = document.createElement("div");
        actionsRow.className = "ct-help-dialog-actions ct-profile-actions ct-profile-actions-v2";
        const settingsPage = menu.find(item => item.id === "settings");

        // Separate profile editor popup; available to every signed-in role.
        addDialogButton(actionsRow, "Edit Profile", () => {
          editOverlay.hidden = false;
          editOverlay.setAttribute("aria-hidden", "false");
          editNameField.input.focus();
        }, "ct-profile-settings-button");

        const profilePage = menu.find(item => item.id === "profile");
        if (profilePage) {
          addDialogButton(actionsRow, "View profile", () => {
            if (modal && modal.open) modal.close();
            window.CleanTrackNavigation.setActivePage("profile");
          }, "ct-profile-settings-button");
        }
        if (settingsPage) {
          addDialogButton(actionsRow, "Settings", () => {
            if (modal && modal.open) modal.close();
            // Use the launcher's canonical Settings handler. Do not route through
            // setActivePage("settings"), which is intercepted by launcher mode.
            window.setTimeout(() => {
              if (typeof window.__mechnarOpenRealSettings === "function") {
                const opened = window.__mechnarOpenRealSettings();
                if (!opened) console.error("MECHNAR: Settings launcher is not available.");
              } else {
                console.error("MECHNAR: Settings launcher handler is not ready.");
              }
            }, 80);
          }, "ct-profile-settings-button");
        }
        addDialogButton(actionsRow, "Log out", async () => {
          const logoutButton = modal && modal.querySelector(".ct-profile-logout-button");
          if (logoutButton) {
            logoutButton.disabled = true;
            logoutButton.textContent = "Signing out…";
          }
          try {
            if (modal && modal.open) modal.close();
            if (window.CleanTrackAuth && typeof window.CleanTrackAuth.logout === "function") {
              await window.CleanTrackAuth.logout();
            }
          } catch (error) {
            console.error("CleanTrack logout request failed; clearing the local session anyway.", error);
          } finally {
            window.location.reload();
          }
        }, "ct-profile-logout-button");
        accountView.appendChild(actionsRow);

        const editOverlay = document.createElement("div");
        editOverlay.className = "ct-profile-edit-overlay";
        editOverlay.hidden = true;
        editOverlay.setAttribute("aria-hidden", "true");
        const editPanel = document.createElement("section");
        editPanel.className = "ct-profile-edit-panel";
        editPanel.setAttribute("role", "dialog");
        editPanel.setAttribute("aria-modal", "true");
        editPanel.setAttribute("aria-label", "Edit profile");
        appendText(editPanel, "p", "ACCOUNT SETTINGS", "ct-profile-eyebrow");
        appendText(editPanel, "h3", "Edit profile", "ct-profile-edit-title");
        appendText(editPanel, "p", "Update the personal details shown on your account.", "ct-profile-edit-description");

        const editForm = document.createElement("form");
        editForm.className = "ct-profile-edit-form";
        const makeField = (labelText, type, value, name) => {
          const label = document.createElement("label");
          label.className = "ct-profile-edit-field";
          appendText(label, "span", labelText);
          const input = document.createElement("input");
          input.type = type;
          input.name = name;
          input.value = value || "";
          input.className = "ct-profile-edit-input";
          label.appendChild(input);
          return { label, input };
        };
        const editNameField = makeField("Full name", "text", user && (user.full_name || user.name), "full_name");
        editNameField.input.required = true;
        editNameField.input.minLength = 2;
        editNameField.input.maxLength = 120;
        const editPhoneField = makeField("Phone number", "tel", user && (user.phone || user.phone_number || user.mobile), "phone");
        editPhoneField.input.maxLength = 30;
        const editEmailField = makeField("Email address", "email", user && user.email, "email");
        editEmailField.input.readOnly = true;
        editEmailField.input.setAttribute("aria-describedby", "ct-profile-email-note");
        const emailNote = appendText(editPanel, "small", "Email address cannot be changed here.", "ct-profile-edit-note");
        emailNote.id = "ct-profile-email-note";
        const profileExtras = document.createElement("section");
        profileExtras.className = "ct-profile-extras";
        const skillsSection = document.createElement("div");
        skillsSection.className = "ct-profile-extra-section";
        appendText(skillsSection, "h4", "Skills");
        appendText(skillsSection, "p", "Add skills one at a time. They appear as compact tags below.", "ct-profile-extra-hint");
        const skillEntry = document.createElement("div");
        skillEntry.className = "ct-profile-skill-entry";
        const skillInput = document.createElement("input");
        skillInput.type = "text";
        skillInput.maxLength = 60;
        skillInput.placeholder = "e.g. Project management";
        skillInput.className = "ct-profile-edit-input";
        skillInput.setAttribute("aria-label", "Add a skill");
        const addSkillButton = document.createElement("button");
        addSkillButton.type = "button";
        addSkillButton.className = "ct-profile-add-button";
        addSkillButton.textContent = "Add";
        skillEntry.append(skillInput, addSkillButton);
        // Keep the profile's editable skill state initialized before wiring any controls.
        const skills = Array.isArray(user && user.skills) ? user.skills.slice(0,40) : [];
        const skillTags = document.createElement("div");
        skillTags.className = "ct-profile-skill-tags";
        const skillRecommendations = document.createElement("div");
        skillRecommendations.className = "ct-profile-skill-recommendations";
        appendText(skillRecommendations, "span", "Suggested facility & management skills", "ct-profile-recommendation-label");
        [
          "Facility management","Facilities operations","Work order management","Preventive maintenance",
          "Corrective maintenance","Asset management","Building maintenance","Vendor management",
          "Contractor coordination","Service level (SLA) management","Workforce scheduling","Team supervision",
          "Operations planning","Task allocation","Workflow management","Site inspections","Quality assurance",
          "Health & safety (HSE)","Regulatory compliance","Risk management","Incident management",
          "Inventory management","Procurement coordination","Housekeeping operations","Cleaning operations",
          "Security operations","Space management","Customer service","Service quality management",
          "Budget & cost control","Performance monitoring","Operational reporting","Process improvement",
          "Project management","Leadership","Communication","Problem solving","Teamwork","Time management",
          "Data analysis","Microsoft Excel","Power BI","SQL","Python"
        ].forEach(suggestion => {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.textContent = suggestion;
          chip.setAttribute("aria-label", "Add skill: " + suggestion);
          chip.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            if (skills.some(item => item.toLocaleLowerCase() === suggestion.toLocaleLowerCase())) {
              status.textContent = suggestion + " is already on your skills list.";
              return;
            }
            if (skills.length >= 40) { status.textContent = "You can add up to 40 skills."; return; }
            skills.push(suggestion);
            status.textContent = suggestion + " added. Save changes to keep it.";
            renderSkills();
          });
          skillRecommendations.appendChild(chip);
        });
        const renderSkills = () => {
          skillTags.replaceChildren();
          if (!skills.length) appendText(skillTags, "span", "Your skills will appear here.", "ct-profile-empty");
          skills.forEach((skill, index) => {
            const tag = document.createElement("span");
            tag.className = "ct-profile-skill-tag";
            const label = document.createElement("span");
            label.textContent = skill;
            const remove = document.createElement("button");
            remove.type = "button";
            remove.textContent = "×";
            remove.setAttribute("aria-label", "Remove " + skill);
            remove.addEventListener("click", () => { skills.splice(index,1); renderSkills(); });
            tag.append(label, remove);
            skillTags.appendChild(tag);
          });
        };
        const addSkill = () => {
          const value = skillInput.value.trim();
          if (!value) {
            status.textContent = "Type a skill first, then select Add.";
            skillInput.focus();
            return;
          }
          if (skills.some(item => item.toLocaleLowerCase() === value.toLocaleLowerCase())) {
            status.textContent = "That skill is already on your list.";
            skillInput.select();
            return;
          }
          if (skills.length >= 40) { status.textContent = "You can add up to 40 skills."; return; }
          skills.push(value);
          skillInput.value = "";
          status.textContent = value + " added. Select Save Changes to keep it.";
          renderSkills();
          skillInput.focus();
        };
        addSkillButton.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
          addSkill();
        });
        skillInput.addEventListener("keydown", event => {
          if (event.key === "Enter") { event.preventDefault(); event.stopPropagation(); addSkill(); }
        });
        skillsSection.append(skillEntry, skillRecommendations, skillTags);

        const qualificationSection = document.createElement("div");
        qualificationSection.className = "ct-profile-extra-section";
        appendText(qualificationSection, "h4", "Qualifications");
        appendText(qualificationSection, "p", "Upload certificates, diplomas or other qualification documents (PDF, JPG or PNG; max 5 MB each).", "ct-profile-extra-hint");
        const qualificationForm = document.createElement("div");
        qualificationForm.className = "ct-profile-qualification-form";
        const qualificationTitle = document.createElement("input");
        qualificationTitle.className = "ct-profile-edit-input";
        qualificationTitle.placeholder = "Qualification or certificate name";
        qualificationTitle.maxLength = 180;
        qualificationTitle.setAttribute("aria-label", "Qualification name");
        const qualificationIssuer = document.createElement("input");
        qualificationIssuer.className = "ct-profile-edit-input";
        qualificationIssuer.placeholder = "Issuing institution (optional)";
        qualificationIssuer.maxLength = 180;
        qualificationIssuer.setAttribute("aria-label", "Issuing institution");
        const qualificationDate = document.createElement("input");
        qualificationDate.className = "ct-profile-edit-input";
        qualificationDate.type = "month";
        qualificationDate.setAttribute("aria-label", "Issue month");
        const qualificationFile = document.createElement("input");
        qualificationFile.type = "file";
        qualificationFile.accept = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";
        qualificationFile.className = "ct-profile-qualification-file";
        qualificationFile.setAttribute("aria-label", "Qualification document");
        const uploadQualification = document.createElement("button");
        uploadQualification.type = "button";
        uploadQualification.className = "ct-profile-add-button";
        uploadQualification.textContent = "Upload qualification";
        const qualificationList = document.createElement("div");
        qualificationList.className = "ct-profile-qualification-list";
        const loadQualifications = async () => {
          qualificationList.replaceChildren();
          try {
            const result = await window.CleanTrackApi.get("auth/me/qualifications");
            const items = result && result.qualifications || [];
            if (!items.length) appendText(qualificationList, "span", "No qualifications uploaded yet.", "ct-profile-empty");
            items.forEach(item => {
              const row = document.createElement("div");
              row.className = "ct-profile-qualification-item";
              const info = document.createElement("div");
              appendText(info, "strong", item.title);
              appendText(info, "small", [item.issuer, item.issue_date].filter(Boolean).join(" · ") || item.file_name);
              const download = document.createElement("a");
              const apiBase = window.CleanTrackConfig && window.CleanTrackConfig.apiBaseUrl || "";
              download.href = apiBase.replace(/\/$/, "") + "/auth/me/qualifications/" + item.id + "/file";
              download.textContent = "View file";
              download.target = "_blank";
              download.rel = "noopener";
              download.className = "ct-profile-qualification-download";
              const remove = document.createElement("button");
              remove.type = "button";
              remove.textContent = "Remove";
              remove.addEventListener("click", async () => {
                remove.disabled = true;
                try { await window.CleanTrackApi.delete("auth/me/qualifications/" + item.id); await loadQualifications(); }
                catch (error) { status.textContent = error.message || "Unable to remove qualification."; remove.disabled = false; }
              });
              const actions = document.createElement("div");
              actions.className = "ct-profile-qualification-actions";
              actions.append(download, remove);
              row.append(info, actions);
              qualificationList.appendChild(row);
            });
          } catch (error) {
            appendText(qualificationList, "span", error.message || "Unable to load qualifications.", "ct-profile-empty");
          }
        };
        uploadQualification.addEventListener("click", async () => {
          const file = qualificationFile.files && qualificationFile.files[0];
          if (!qualificationTitle.value.trim() || !file) { status.textContent = "Enter a qualification name and choose its document."; return; }
          const allowed = ["application/pdf","image/jpeg","image/png"];
          if (!allowed.includes(file.type)) { status.textContent = "Choose a PDF, JPG or PNG document."; return; }
          if (file.size > 5 * 1024 * 1024) { status.textContent = "The document must be 5 MB or smaller."; return; }
          uploadQualification.disabled = true;
          uploadQualification.textContent = "Uploading…";
          try {
            const encoded = await new Promise((resolve,reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
              reader.onerror = () => reject(new Error("Unable to read this document."));
              reader.readAsDataURL(file);
            });
            await window.CleanTrackApi.post("auth/me/qualifications", {
              title: qualificationTitle.value.trim(), issuer: qualificationIssuer.value.trim(),
              issue_date: qualificationDate.value, file_name: file.name, mime_type: file.type, file_data: encoded
            });
            qualificationTitle.value = ""; qualificationIssuer.value = ""; qualificationDate.value = ""; qualificationFile.value = "";
            status.textContent = "Qualification uploaded.";
            await loadQualifications();
          } catch (error) { status.textContent = error.message || "Unable to upload qualification."; }
          finally { uploadQualification.disabled = false; uploadQualification.textContent = "Upload qualification"; }
        });
        qualificationForm.append(qualificationTitle, qualificationIssuer, qualificationDate, qualificationFile, uploadQualification);
        qualificationSection.append(qualificationForm, qualificationList);
        profileExtras.append(skillsSection, qualificationSection);
        renderSkills();
        loadQualifications();
        const status = appendText(editPanel, "p", "", "ct-profile-edit-status");
        status.setAttribute("role", "status");
        const editActions = document.createElement("div");
        editActions.className = "ct-help-dialog-actions ct-profile-actions";
        const backButton = addDialogButton(editActions, "Back to account", () => {
          editOverlay.hidden = true;
          editOverlay.setAttribute("aria-hidden", "true");
        }, "ct-profile-settings-button");
        const saveButton = addDialogButton(editActions, "Save changes", async () => {
          const name = editNameField.input.value.trim();
          const phoneValue = editPhoneField.input.value.trim();
          if (name.length < 2) {
            status.textContent = "Enter a name with at least 2 characters.";
            editNameField.input.focus();
            return;
          }
          saveButton.disabled = true;
          saveButton.textContent = "Saving…";
          status.textContent = "";
          try {
            const api = window.CleanTrackApi;
            if (!api || typeof api.patch !== "function") throw new Error("Profile service is unavailable. Please try again.");
            const response = await api.patch("auth/me", {
              full_name: name,
              phone: phoneValue,
              skills: skills
            });
            const updated = response && response.user || {};
            const finalName = updated.full_name || updated.name || name;
            Object.assign(user, updated, { name: finalName, full_name: finalName, phone: updated.phone || phoneValue, skills: updated.skills || skills.slice() });
            const current = window.CleanTrackAuth && window.CleanTrackAuth.getCurrentUser && window.CleanTrackAuth.getCurrentUser();
            if (current) Object.assign(current, updated, { name: finalName, full_name: finalName, phone: updated.phone || phoneValue, skills: updated.skills || skills.slice() });
            updateProfileTrigger();
            window.dispatchEvent(new CustomEvent("cleantrack:avatar-updated", { detail: { userId: user.id } }));
            const nameNode = identity.querySelector(".ct-profile-name");
            const emailNode = identity.querySelector(".ct-profile-email");
            if (nameNode) nameNode.textContent = finalName;
            if (emailNode) emailNode.textContent = user.email || "";
            status.textContent = "Profile updated successfully.";
            editOverlay.hidden = true;
            editOverlay.setAttribute("aria-hidden", "true");
          } catch (error) {
            status.textContent = error && error.message || "Unable to save profile changes.";
          } finally {
            saveButton.disabled = false;
            saveButton.textContent = "Save changes";
          }
        }, "ct-profile-settings-button ct-profile-save-button");
        saveButton.type = "button";
        editForm.append(editNameField.label, editPhoneField.label, editEmailField.label);
        editPanel.append(editForm, profileExtras, editActions);
        editOverlay.appendChild(editPanel);
        editOverlay.addEventListener("click", event => {
          if (event.target === editOverlay) {
            editOverlay.hidden = true;
            editOverlay.setAttribute("aria-hidden", "true");
          }
        });
        // Keep the editor inside the native modal dialog's top layer.
        // Elements appended to document.body are inert while a <dialog> is open,
        // which made the fields appear but prevented typing and clicking.
        (modal || wrap).appendChild(editOverlay);
        wrap.appendChild(accountView);
      });
    }
    feedbackButton.addEventListener("click", openFeedbackPanel);
    function openFeedbackPanel() {
      let panel = document.getElementById("ct-feedback-panel");
      if (panel) { panel.remove(); return; }
      panel = document.createElement("div");
      panel.id = "ct-feedback-panel";
      panel.className = "ct-feedback-panel";
      panel.innerHTML = '<div class="ct-feedback-head"><div><div class="ct-feedback-eyebrow">CLEANTRACK FEEDBACK</div><h2>Help us improve</h2></div><button type="button" class="ct-feedback-close" aria-label="Close feedback">×</button></div><form id="ct-feedback-form"><div class="ct-feedback-types"><label class="ct-feedback-type is-selected"><input type="radio" name="feedbackType" value="bug" checked><span class="ct-feedback-type-icon">⚠</span><strong>Report a Bug</strong><small>Something isn’t working as expected</small></label><label class="ct-feedback-type"><input type="radio" name="feedbackType" value="suggestion"><span class="ct-feedback-type-icon">✦</span><strong>Suggest Improvement</strong><small>Share an idea to make CleanTrack better</small></label></div><label class="ct-feedback-label" for="ct-feedback-area">Screen / Area <small>(optional)</small></label><input id="ct-feedback-area" name="area" class="ct-feedback-input" placeholder="e.g. Profile, Locations, Reports"><p class="ct-feedback-note">App version, device and current screen are attached automatically.</p><label class="ct-feedback-label" for="ct-feedback-description">Description <span>*</span></label><textarea id="ct-feedback-description" name="description" class="ct-feedback-textarea" required maxlength="8000" placeholder="Describe the issue: What happened? What did you expect?"></textarea><label class="ct-feedback-label" for="ct-feedback-images">Screenshots <small>(optional · up to 5)</small></label><label class="ct-feedback-upload" for="ct-feedback-images"><span class="ct-feedback-camera">◎</span><strong>Add screenshots</strong><small>Choose up to 5 images. They’ll be attached in full.</small></label><input id="ct-feedback-images" name="screenshots" type="file" accept="image/*" multiple hidden><div id="ct-feedback-preview" class="ct-feedback-preview"></div><p class="ct-feedback-status" role="status" aria-live="polite"></p><button class="ct-feedback-submit" type="submit">➤ &nbsp; Submit Feedback</button></form>';
      const css = document.createElement("style");
      css.id = "ct-feedback-styles";
      css.textContent = ".ct-feedback-panel{position:fixed;z-index:1000004;top:76px;right:22px;width:min(620px,calc(100vw - 28px));max-height:calc(100vh - 94px);overflow:auto;padding:24px;border:1px solid #34343d;border-radius:22px;background:#08080b;color:#f7f7fb;box-shadow:0 22px 90px #000c;font-family:inherit}.ct-feedback-head{display:flex;justify-content:space-between;align-items:start;margin-bottom:22px}.ct-feedback-head h2{margin:5px 0 0;font-size:25px}.ct-feedback-eyebrow{font-size:10px;letter-spacing:.16em;color:#f07483;font-weight:800}.ct-feedback-close{background:transparent;border:0;color:white;font-size:28px;cursor:pointer}.ct-feedback-types{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:24px}.ct-feedback-type{display:flex;min-height:148px;align-items:center;justify-content:center;flex-direction:column;gap:9px;padding:15px;border:1px solid #303038;border-radius:18px;background:#0b0b0e;text-align:center;cursor:pointer}.ct-feedback-type input{position:absolute;opacity:0}.ct-feedback-type.is-selected{border:2px solid #e44f5e;background:#17090c}.ct-feedback-type-icon{font-size:28px}.ct-feedback-type strong{font-size:16px}.ct-feedback-type small{color:#b8b7c1;font-size:12px}.ct-feedback-label{display:block;margin:20px 0 9px;font-weight:750}.ct-feedback-label small{font-weight:400;color:#a9a9b4}.ct-feedback-label span{color:#ff6577}.ct-feedback-input,.ct-feedback-textarea{display:block;width:100%;box-sizing:border-box;background:#0b0b0e;border:1px solid #34343c;border-radius:14px;padding:14px;color:#fff;font:inherit}.ct-feedback-textarea{min-height:150px;resize:vertical}.ct-feedback-note{font-size:12px;color:#aaaab5;margin:8px 0}.ct-feedback-upload{display:flex;min-height:125px;align-items:center;justify-content:center;flex-direction:column;gap:12px;border:2px dashed #383840;border-radius:16px;background:#0b0b0e;cursor:pointer;text-align:center;padding:15px}.ct-feedback-upload small{color:#aaaab5}.ct-feedback-camera{font-size:30px}.ct-feedback-preview{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.ct-feedback-preview img{width:64px;height:64px;object-fit:cover;border-radius:8px;border:1px solid #444}.ct-feedback-status{color:#ffb2bd;font-size:13px}.ct-feedback-submit{width:100%;min-height:56px;margin-top:12px;border:0;border-radius:14px;background:#a62d36;color:#fff;font:inherit;font-weight:800;font-size:17px;cursor:pointer}.ct-feedback-submit:disabled{opacity:.55;cursor:wait}@media(max-width:560px){.ct-feedback-panel{top:64px;right:10px;padding:17px}.ct-feedback-types{grid-template-columns:1fr 1fr}.ct-feedback-type{min-height:130px;padding:8px}.ct-feedback-type strong{font-size:13px}}";
      document.head.appendChild(css);
      document.body.appendChild(panel);
      panel.querySelector(".ct-feedback-close").addEventListener("click", function(){panel.remove();css.remove();});
      const typeInputs = panel.querySelectorAll('input[name="feedbackType"]');
      function updateFeedbackCopy() {
        const suggestion = panel.querySelector('input[name="feedbackType"]:checked').value === "suggestion";
        panel.querySelector("#ct-feedback-description").placeholder = suggestion
          ? "What would you like CleanTrack to do better? Describe your idea, who it helps, and how it should work."
          : "Describe the issue: What happened? What did you expect?";
        panel.querySelector(".ct-feedback-upload strong").textContent = suggestion ? "Attach reference screenshots" : "Add screenshots";
        panel.querySelector(".ct-feedback-upload small").textContent = suggestion
          ? "Optional: add up to 5 images that help explain your idea."
          : "Choose up to 5 screenshots showing the problem.";
        panel.querySelector(".ct-feedback-submit").textContent = suggestion ? "✦  Send Suggestion" : "⚑  Submit Bug Report";
      }
      typeInputs.forEach(function(input){input.addEventListener("change",function(){panel.querySelectorAll(".ct-feedback-type").forEach(function(card){card.classList.toggle("is-selected",card.querySelector("input").checked);});updateFeedbackCopy();});});
      updateFeedbackCopy();
      const imageInput = panel.querySelector("#ct-feedback-images");
      imageInput.addEventListener("change",function(){const files=Array.from(imageInput.files||[]).slice(0,5);panel.querySelector("#ct-feedback-preview").replaceChildren();files.forEach(function(file){if(!file.type.startsWith("image/"))return;const img=document.createElement("img");img.alt=file.name;img.src=URL.createObjectURL(file);panel.querySelector("#ct-feedback-preview").appendChild(img);});if(imageInput.files.length>5)panel.querySelector(".ct-feedback-status").textContent="Only the first 5 screenshots will be attached.";});
      panel.querySelector("form").addEventListener("submit",async function(event){
        event.preventDefault();
        const submit=panel.querySelector(".ct-feedback-submit"), status=panel.querySelector(".ct-feedback-status");
        const description=panel.querySelector("#ct-feedback-description").value.trim();
        if(!description){status.textContent="Please describe the issue or suggestion.";return;}
        const files=Array.from(imageInput.files||[]).slice(0,5).filter(file=>file.type.startsWith("image/"));
        if(files.some(file=>file.size>2*1024*1024)){status.textContent="Each screenshot must be 2 MB or smaller.";return;}
        submit.disabled=true;submit.textContent="Sending feedback…";status.textContent="";
        try{
          const screenshots=await Promise.all(files.map(file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,type:file.type,data:String(reader.result).split(",")[1]||""});reader.onerror=reject;reader.readAsDataURL(file);})));
          const currentUser=window.CleanTrackAuth&&window.CleanTrackAuth.getCurrentUser?window.CleanTrackAuth.getCurrentUser():null;
          const payload={type:panel.querySelector('input[name="feedbackType"]:checked').value,area:panel.querySelector("#ct-feedback-area").value.trim(),description:description,screenshots:screenshots,app_version:"2026.10",screen:document.querySelector("#page-title")?.textContent||document.querySelector("h1")?.textContent||"",url:location.pathname,user_agent:navigator.userAgent,account_name:currentUser?.name||"",account_email:currentUser?.email||""};
          if(!window.CleanTrackApi||typeof window.CleanTrackApi.post!=="function")throw new Error("Feedback service is not available. Please try again later.");
          const result=await window.CleanTrackApi.post("feedback",payload);
          status.style.color=result&&result.email_sent?"#91e6ad":"#ffd08a";
          status.textContent=result&&result.email_sent
            ? (payload.type==="suggestion" ? "Suggestion sent to the CleanTrack developer inbox. Thank you for helping improve the app." : "Bug report sent to the CleanTrack developer inbox. Thank you for reporting it.")
            : (payload.type==="suggestion" ? "Suggestion saved, but developer email delivery is not configured yet." : "Bug report saved, but developer email delivery is not configured yet.");
          submit.textContent="Submitted ✓";panel.querySelector("form").reset();panel.querySelector("#ct-feedback-preview").replaceChildren();
          window.setTimeout(function(){panel.remove();css.remove();},1600);
        }catch(error){status.style.color="#ff9aa7";status.textContent=error.message||"Could not submit feedback. Please try again.";submit.disabled=false;submit.textContent="➤  Submit Feedback";}
      });
    }

    // app.js owns the notification button click handler and notification panel.
    // Do not attach the sidebar's duplicate handler to the shared button.
    assistantButton.addEventListener("click", openAssistant);
    profileButton.addEventListener("click", openProfile);
    window.addEventListener("cleantrack:login", updateProfileTrigger);
    window.addEventListener("cleantrack:session-restored", updateProfileTrigger);
    window.addEventListener("cleantrack:logout", updateProfileTrigger);
    updateProfileTrigger();


    const existingChildren = Array.from(workspace.childNodes);

existingChildren.forEach(function (node) {
  if (node === navigation) return;

  if (
    node.nodeType === Node.ELEMENT_NODE &&
    (
      node.id === "sidebar" ||
      node.classList.contains("ct-workspace-shell")
    )
  ) {
    return;
  }

  main.appendChild(node);
});


    // Keep the existing page/navigation element so app.js references remain valid.
    shell.append(sidebar, main);
    workspace.replaceChildren(shell);
    main.prepend(toolbar);

    toggle.addEventListener("click", function () {
      // Use the original workspace collapse state: the sidebar is removed
      // from the layout and the existing page expands in place.
      const collapsed = shell.classList.toggle("ct-sidebar-collapsed");
      toggle.setAttribute("aria-expanded", String(!collapsed));
      toggle.setAttribute("aria-label", collapsed ? "Show navigation" : "Hide navigation");
      toggle.title = collapsed ? "Show navigation" : "Hide navigation";
    });;

    // Keep the active navigation page highlighted by the existing navigation renderer.
    navigation.addEventListener("click", function (event) {
      const target = event.target.closest("button, a");
      if (!target) return;
      window.setTimeout(function () {
        navigation.querySelectorAll(".active, [aria-current='page']").forEach(function (item) {
          item.classList.add("ct-nav-active");
        });
      }, 0);
    });

    // On small screens the menu button opens/closes the drawer.
    const media = window.matchMedia("(max-width: 760px)");
    function updateMobileMode() {
      shell.classList.toggle("ct-sidebar-mobile", media.matches);
      // Desktop starts with a normal open sidebar; mobile starts with its drawer closed.
      if (media.matches) {
        shell.classList.add("ct-sidebar-collapsed");
      } else {
        shell.classList.remove("ct-sidebar-collapsed");
      }
      const collapsed = shell.classList.contains("ct-sidebar-collapsed");
      toggle.setAttribute("aria-expanded", String(!collapsed));
      toggle.setAttribute("aria-label", collapsed ? "Open navigation" : "Close navigation");
      toggle.title = collapsed ? "Open navigation" : "Close navigation";
    }
    if (media.addEventListener) media.addEventListener("change", updateMobileMode);
    else if (media.addListener) media.addListener(updateMobileMode);
    updateMobileMode();
  }

  function boot() {
    installSidebar();
    const workspace = document.getElementById("workspace-view");
    if (!workspace || !workspace.contains(document.getElementById("workspace-navigation"))) {
      const observer = new MutationObserver(function () {
        installSidebar();
        const view = document.getElementById("workspace-view");
        if (view && view.dataset.ctSidebarReady === "true") observer.disconnect();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
