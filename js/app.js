
/* =========================================
   CleanTrack - Application Startup
   File: js/app.js
   ========================================= */

(function () {
  "use strict";

  const auth = window.CleanTrackAuth;
  const navigation = window.CleanTrackNavigation;

  if (!auth || !navigation) {
    throw new Error(
      "CleanTrack dependencies are missing. Load config.js, api.js, auth.js, and navigation.js first."
    );
  }

  const state = {
    started: false,
    loading: false,
    error: null,
    currentPage: null
  };

  function getElement(id) {
    return document.getElementById(id);
  }

  function showMessage(message, type) {
    const container =
      getElement("app-message") ||
      getElement("auth-message");

    if (!container) {
      console.info(message);
      return;
    }

    container.textContent = message;
    container.className = "auth-message " + (type || "");
    container.hidden = false;
  }

  function clearMessage() {
    const container =
      getElement("app-message") ||
      getElement("auth-message");

    if (container) {
      container.textContent = "";
      container.hidden = true;
    }
  }

  function setLoading(isLoading) {
    state.loading = Boolean(isLoading);
    document.documentElement.classList.toggle(
      "app-loading",
      state.loading
    );

    document.querySelectorAll("[data-app-loading]").forEach(
      function (element) {
        element.hidden = !state.loading;
      }
    );
  }

  function setVisible(element, visible) {
    if (element) {
      element.hidden = !visible;
    }
  }

  function applyOrganizationIdentity(organization) {
    if (!organization || typeof organization !== "object") return;
    const normalized = {
      id: organization.id ?? null,
      name: String(organization.name || "").trim(),
      description: String(organization.description || ""),
      avatar_url: String(organization.avatar_url || ""),
      contact_email: String(organization.contact_email || ""),
      status: String(organization.status || "active")
    };
    window.CleanTrackOrganization = Object.freeze(normalized);
    const user = auth.getCurrentUser && auth.getCurrentUser();
    if (user) {
      user.organization_name = normalized.name;
      user.organizationName = normalized.name;
      user.organization = { ...(user.organization && typeof user.organization === "object" ? user.organization : {}), ...normalized };
    }
    const label = getElement("workspace-organization");
    if (label && normalized.name) label.textContent = normalized.name;
    // Organisation avatars never replace the global OMNIX product identity.
    document.dispatchEvent(new CustomEvent("cleantrack:organization-updated", { detail: normalized }));
  }
  async function loadOrganizationIdentity() {
    if (!window.CleanTrackApi || !auth.getCurrentUser || !auth.getCurrentUser()) return;
    try {
      const response = await window.CleanTrackApi.get("organizations/my-profile");
      if (response && response.organization) applyOrganizationIdentity(response.organization);
    } catch (error) {
      console.warn("Organization details could not be refreshed:", error.message || error);
    }
  }
  window.CleanTrackOrganizationContext = Object.freeze({ apply: applyOrganizationIdentity, refresh: loadOrganizationIdentity });

  function ensureAllPagesButton(user, activePageId) {
    const workspace = getElement("workspace-view");
    const main = workspace && workspace.querySelector(".ct-workspace-main, .workspace-main");
    if (!workspace || !main) return;

    // The return-to-pages control is intentionally not part of individual pages.
    const button = document.getElementById("ct-all-pages-button");
    if (button) button.remove();
    const launcherButton = document.getElementById("ct-page-launcher-button");
    if (launcherButton) launcherButton.remove();
    workspace.querySelectorAll('button[aria-label="Pages"], button[title="Pages"], button[aria-label="Back to Pages"], button[title="Back to Pages"]').forEach(node => node.remove());

    // Keep a dedicated close control on every individual page. This is
    // intentionally separate from the old "▦ Pages" button.
    let closeButton = document.getElementById("ct-page-launcher-close-button");
    if (!closeButton) {
      closeButton = document.createElement("button");
      closeButton.id = "ct-page-launcher-close-button";
      closeButton.type = "button";
      closeButton.className = "ct-page-launcher-close";
      closeButton.textContent = "×";
      closeButton.setAttribute("aria-label", "Back to navigation");
      closeButton.title = "Back to navigation";
    }
    // Rebind on every workspace render. Personnel is an overlay, and returning
    // from it can reuse the existing Workspace DOM; binding only when the
    // button is first created leaves stale/missing click behaviour in that flow.
    closeButton.onclick = function (event) {
      event.preventDefault();
      event.stopPropagation();
      const activeUser = auth.getCurrentUser && auth.getCurrentUser();
      if (!activeUser) return;

      // The HUD + Supervisor Workspace composition is the one permanent
      // authenticated home. Every page-level close/back-to-home action returns
      // to that screen; never open a second standalone Workspace route.
      window.__mechnarPageLauncherVisible = true;
      showPageLauncher(activeUser);
      setWorkspaceProfileVisibility(true);
    };
    closeButton.disabled = false;
    closeButton.removeAttribute("data-page-navigation-handler");
    const toolbar = main.querySelector(":scope > .ct-workspace-toolbar, :scope > .workspace-toolbar");
    const backCloseGroup = toolbar && toolbar.querySelector(":scope > .ct-back-close-group");
    if (backCloseGroup) {
      // Keep the × as its own button, immediately after the real Back button.
      const backControl = backCloseGroup.querySelector(".ct-workspace-back");
      if (backControl && closeButton.parentElement !== backCloseGroup) {
        backControl.insertAdjacentElement("afterend", closeButton);
      } else if (!backControl && closeButton.parentElement !== backCloseGroup) {
        backCloseGroup.appendChild(closeButton);
      }
    } else if (toolbar) {
      toolbar.insertBefore(closeButton, toolbar.firstChild);
    }
    closeButton.hidden = activePageId === "team-channel";


    const shell = workspace.querySelector(".ct-workspace-shell");
    if (shell) {
      shell.classList.add("ct-single-page-mode");
      shell.classList.remove("ct-page-launcher-mode");
      const sidebar = shell.querySelector(":scope > .ct-sidebar, :scope > #sidebar, :scope > .sidebar");
      if (sidebar) sidebar.style.setProperty("display", "none", "important");
    }
  }

  function showPageLauncher(user) {
    const pageContent = getElement("page-content");
    const menuElement = getElement("workspace-navigation");
    const workspaceElement = getElement("workspace-view");
    const shell = workspaceElement && workspaceElement.querySelector(".ct-workspace-shell");
    const sidebar = shell && shell.querySelector(":scope > .ct-sidebar");
    const main = shell && shell.querySelector(":scope > .ct-workspace-main");
    const toolbar = main && main.querySelector(":scope > .ct-workspace-toolbar");
    if (!pageContent || !menuElement || !user || !shell || !sidebar || !main) return;

    // The launcher is a temporary navigation screen, never a page view.
    // Discard any stale cached Workspace DOM that may have captured it.
    if (typeof pageViewCache !== "undefined") pageViewCache.delete("workspace");
    if (typeof pageScrollCache !== "undefined") pageScrollCache.delete("workspace");

    document.querySelectorAll(".ct-page-launcher-utilities").forEach(node => node.remove());
    const allPagesButton = document.getElementById("ct-all-pages-button");
    if (allPagesButton) allPagesButton.remove();
    const closeButton = document.getElementById("ct-page-launcher-close-button");
    if (closeButton) closeButton.hidden = true;
    shell.classList.remove("ct-single-page-mode");

    const screen = document.createElement("section");
    screen.className = "ct-page-launcher";
    screen.setAttribute("aria-label", "Choose a workspace page");
    // Make the launcher a true viewport-sized canvas. The previous containing
    // workspace layout constrained this section, leaving large unused gutters.
    screen.style.cssText = "position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;overflow:hidden!important;box-sizing:border-box!important;";

    // Flat list only: these are the role-authorized page buttons, not a
    // visible sidebar, menu rail, or set of nested navigation panels.
    // Live enterprise-network canvas: nodes represent organisations and the
    // moving pulses represent connections carrying activity between them.
    const networkCanvas = document.createElement("canvas");
    networkCanvas.className = "ct-page-launcher-network";
    networkCanvas.setAttribute("aria-hidden", "true");
    const networkContext = networkCanvas.getContext("2d");
    let networkFrame = 0;
    let networkWidth = 0;
    let networkHeight = 0;
    let networkNodes = [];
    let networkLastTime = 0;
    const networkReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function resizeEnterpriseNetwork() {
      const bounds = { width: window.innerWidth, height: window.innerHeight };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      networkWidth = Math.max(1, bounds.width);
      networkHeight = Math.max(1, bounds.height);
      networkCanvas.width = Math.round(networkWidth * dpr);
      networkCanvas.height = Math.round(networkHeight * dpr);
      networkCanvas.style.width = "100%";
      networkCanvas.style.height = "100%";
      networkContext.setTransform(dpr, 0, 0, dpr, 0, 0);
      const points = [[.07,.23],[.17,.47],[.28,.18],[.34,.68],[.46,.36],[.52,.78],[.63,.19],[.69,.54],[.79,.29],[.88,.68],[.96,.39],[.12,.82],[.39,.88],[.76,.88],[.57,.58],[.25,.35],[.84,.12],[.04,.57]];
      networkNodes = points.map((point,index) => ({x:point[0]*networkWidth,y:point[1]*networkHeight,phase:index*.83,r:index%5===0?3.2:2.1}));
      drawEnterpriseNetwork(0);
    }
    function drawEnterpriseNetwork(time) {
      if (!networkContext) return;
      const ctx = networkContext;
      ctx.clearRect(0,0,networkWidth,networkHeight);
      const drift = networkReducedMotion ? 0 : time*.00012;
      const pts = networkNodes.map((node,index) => ({...node,x:node.x+Math.sin(drift+node.phase)*5,y:node.y+Math.cos(drift*.8+node.phase)*4}));
      const edges=[];
      pts.forEach((a,i)=>pts.forEach((b,j)=>{if(j>i){const d=Math.hypot(a.x-b.x,a.y-b.y);if(d<networkWidth*.235)edges.push({a,b,d,i,j});}}));
      edges.forEach((edge,index)=>{
        ctx.beginPath();ctx.moveTo(edge.a.x,edge.a.y);ctx.lineTo(edge.b.x,edge.b.y);
        ctx.strokeStyle="rgba(169,139,202,.20)";ctx.lineWidth=1;ctx.stroke();
        if(!networkReducedMotion){
          const phase=((time*.000055+index*.137)%1);
          const x=edge.a.x+(edge.b.x-edge.a.x)*phase;
          const y=edge.a.y+(edge.b.y-edge.a.y)*phase;
          const glow=ctx.createRadialGradient(x,y,0,x,y,7);
          glow.addColorStop(0,"rgba(222,194,248,.85)");glow.addColorStop(1,"rgba(177,139,215,0)");
          ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();
          ctx.fillStyle="rgba(222,194,248,.85)";ctx.beginPath();ctx.arc(x,y,1.45,0,Math.PI*2);ctx.fill();
        }
      });
      pts.forEach((node,index)=>{
        const pulse=networkReducedMotion?1:(.72+(.28*Math.sin(time*.0012+node.phase)));
        ctx.beginPath();ctx.arc(node.x,node.y,node.r+2.8,0,Math.PI*2);ctx.fillStyle="rgba(160,122,196,"+(.08*pulse)+")";ctx.fill();
        ctx.beginPath();ctx.arc(node.x,node.y,node.r*pulse,0,Math.PI*2);ctx.fillStyle=index%5===0?"rgba(216,190,242,.88)":"rgba(177,151,205,.72)";ctx.fill();
      });
    }
    function animateEnterpriseNetwork(time) {
      if (!screen.isConnected || !window.__mechnarPageLauncherVisible) { networkFrame=0; return; }
      if (!networkLastTime || time-networkLastTime>32) { drawEnterpriseNetwork(time); networkLastTime=time; }
      if (!networkReducedMotion) networkFrame=requestAnimationFrame(animateEnterpriseNetwork);
    }
    const networkObserver = new ResizeObserver(resizeEnterpriseNetwork);
    networkObserver.observe(pageContent);
    screen._cleanupEnterpriseNetwork = function(){
      if(networkFrame)cancelAnimationFrame(networkFrame);
      networkObserver.disconnect();
      document.removeEventListener("visibilitychange",onNetworkVisibility);
    };
    function onNetworkVisibility(){if(document.hidden){if(networkFrame)cancelAnimationFrame(networkFrame);networkFrame=0;}else if(!networkReducedMotion&&!networkFrame)networkFrame=requestAnimationFrame(animateEnterpriseNetwork);}
    document.addEventListener("visibilitychange",onNetworkVisibility);
    const list = document.createElement("div");
    list.className = "ct-page-launcher-list";
    const utilities = document.createElement("nav");
    utilities.className = "ct-page-launcher-utilities";
    utilities.setAttribute("aria-label", "Workspace utilities");

    // Keep the Guide icon beside Settings in the page-navigation utility dock.
    const guideUtility = document.createElement("button");
    guideUtility.type = "button";
    guideUtility.className = "ct-page-launcher-utility";
    guideUtility.textContent = "?";
    guideUtility.setAttribute("aria-label", "Guide");
    guideUtility.title = "Guide";
    guideUtility.dataset.mechnarGuideUtility = "true";
    guideUtility.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      // Guide is an overlay on the launcher, not a route change. Keep the
      // permanent HUD controls mounted in the launcher while it is open.
      const currentUser = auth.getCurrentUser();
      const allowedPages = navigation.getMenu(currentUser?.role) || [];
      const guidePage = allowedPages.some(item => item.id === "workspace")
        ? "workspace"
        : (allowedPages.some(item => item.id === "home") ? "home" : (allowedPages[0]?.id || "workspace"));
      const guideContext = workspacePanel && workspacePanel.isConnected ? workspacePanel : pageContent;
      if (!currentUser || !guideContext || !guideContext.isConnected) {
        console.error("MECHNAR Guide: authenticated workspace context is unavailable.");
        return;
      }
      showContextualPageGuide(currentUser, guidePage, guideContext, pageContent);
    });

    const settingsUtility = document.createElement("button");
    settingsUtility.type = "button";
    settingsUtility.className = "ct-page-launcher-utility";
    settingsUtility.textContent = "⚙";
    settingsUtility.setAttribute("aria-label", "Settings");
    settingsUtility.title = "Settings";
    // Expose the exact same Settings action used by the launcher HUD so other
    // entry points cannot accidentally route to the Page Navigation screen.
    window.__mechnarOpenRealSettings = function () {
      if (typeof settingsUtility.onclick === "function") {
        settingsUtility.onclick(new MouseEvent("click", { bubbles: true, cancelable: true }));
        return true;
      }
      return false;
    };

    settingsUtility.onclick = async function (event) {
      // Settings opens above the launcher and returns to it on close. Do not
      // move the permanent profile/toolbar controls into the hidden workspace
      // toolbar while the launcher remains visible.
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      // Always build a fresh, visible Settings layer. Keep the launcher intact
      // underneath so the close control can return to it.
      const activeUser = auth.getCurrentUser && auth.getCurrentUser();
      if (!activeUser) {
        console.error("MECHNAR Settings: no active authenticated user.");
        return;
      }

      settingsOpenToken++;
      if (settingsOverlay) settingsOverlay.remove();
      settingsOverlay = null;
      document.getElementById("mechnar-settings-overlay")?.remove();

      window.__mechnarPageLauncherVisible = false;
      window.dispatchEvent(new Event("mechnar:feed-visibility-change"));
      utilities.remove();

      const previousPage = navigation.getActivePage && navigation.getActivePage();
      try {
        await openSettingsOverlay(previousPage && previousPage !== "settings" ? previousPage : "workspace");
        const overlay = document.getElementById("mechnar-settings-overlay");
        const content = document.getElementById("mechnar-settings-content");
        if (!overlay || !content) throw new Error("Settings interface was not created.");

        // Force the overlay above workspace/canvas stacking contexts and give
        // it an opaque surface; the launcher animation must not show through.
        overlay.style.setProperty("position", "fixed", "important");
        overlay.style.setProperty("inset", "0", "important");
        overlay.style.setProperty("z-index", "2147483647", "important");
        overlay.style.setProperty("display", "flex", "important");
        overlay.style.setProperty("flex-direction", "column", "important");
        overlay.style.setProperty("visibility", "visible", "important");
        overlay.style.setProperty("opacity", "1", "important");
        overlay.style.setProperty("background", "#09080d", "important");
        overlay.style.setProperty("color", "#f4f1fa", "important");
        overlay.style.setProperty("width", "100vw", "important");
        overlay.style.setProperty("height", "100dvh", "important");
        overlay.style.setProperty("pointer-events", "auto", "important");
        overlay.focus();
      } catch (error) {
        console.error("MECHNAR Settings launch failed:", error);
        const overlay = document.getElementById("mechnar-settings-overlay");
        if (overlay) overlay.remove();
        const fallback = document.createElement("section");
        fallback.id = "mechnar-settings-overlay";
        fallback.setAttribute("role", "dialog");
        fallback.setAttribute("aria-label", "Settings");
        fallback.style.cssText = "position:fixed!important;inset:0!important;z-index:2147483647!important;display:flex!important;flex-direction:column!important;background:#09080d!important;color:#f4f1fa!important;padding:16px!important;box-sizing:border-box!important";
        fallback.innerHTML = '<header style="display:flex;align-items:center;gap:12px;border-bottom:1px solid #51485e;padding:8px 0"><strong>MECHNAR · Settings</strong><button type="button" aria-label="Close Settings" style="margin-left:auto">×</button></header><main style="padding:20px 4px">Settings could not finish loading. The error has been recorded in the browser console.</main>';
        fallback.querySelector("button").addEventListener("click", function () { fallback.remove(); showPageLauncher(activeUser); });
        document.body.appendChild(fallback);
      }
    };

    Array.from(menuElement.querySelectorAll(".nav-item[data-page]")).forEach(function (sourceItem) {
      const pageId = sourceItem.dataset.page;
      // My Workspace is already the permanent main home shown behind this
      // launcher HUD. Do not expose a duplicate route that opens a second
      // Workspace page with its own close/back controls.
      if (pageId === "workspace" || pageId === "settings" || pageId === "org-settings" || pageId === "guide") return;
      const sourceLabel = sourceItem.querySelector(".nav-item-label");
      const sourceIcon = sourceItem.querySelector(".nav-item-icon");
      if (!pageId || !sourceLabel || sourceLabel.textContent.trim().toLowerCase() === "guide") return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ct-page-launcher-item";
      button.dataset.page = pageId;
      const icon = document.createElement("span");
      icon.className = "ct-page-launcher-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = sourceIcon ? sourceIcon.textContent : "•";
      const label = document.createElement("span");
      label.className = "ct-page-launcher-label";
      label.textContent = sourceLabel.textContent.trim();
      const arrow = document.createElement("span");
      arrow.className = "ct-page-launcher-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "›";
      button.append(icon, label, arrow);
      button.addEventListener("click", function () {
        restoreHudControls();
        if (navigation.setActivePage(pageId)) {
          // Remove the corner controls immediately when leaving the launcher.
          utilities.remove();
          window.__mechnarPageLauncherVisible = false;
          shell.classList.remove("ct-page-launcher-mode");
          shell.classList.add("ct-single-page-mode");
          sidebar.style.setProperty("display", "none", "important");
          if (toolbar) toolbar.style.removeProperty("display");
          ensureAllPagesButton(user, pageId);
          shell.classList.remove("ct-sidebar-collapsed");
          const launcherButton = document.getElementById("ct-page-launcher-button");
          if (launcherButton) launcherButton.remove();
        }
      });
      list.appendChild(button);
    });

    // Top HUD additions: retain the original animated launcher and its full page grid.
    const hud = document.createElement("nav");
    hud.className = "ct-launcher-hud";
    hud.setAttribute("aria-label", "Primary navigation");
    const hudLeft = document.createElement("div");
    hudLeft.className = "ct-launcher-hud-side ct-launcher-hud-left";
    const hudCenter = document.createElement("div");
    hudCenter.className = "ct-launcher-hud-center";
    const hudRight = document.createElement("div");
    hudRight.className = "ct-launcher-hud-side ct-launcher-hud-right";
    // Left utility controls participate in the HUD grid; do not absolutely position them over the center navigation.

    // Move the existing live controls so their handlers and unread state remain intact.
    const liveNotifications = document.getElementById("notifications-button") || document.querySelector(".ct-launcher-hud-notifications");
    const liveAssistant = document.querySelector("[aria-label='Open Shadow Assistance']") || document.querySelector(".ct-launcher-hud-left .ct-launcher-hud-icon:not(.ct-launcher-hud-notifications)");
    const liveProfile = document.querySelector(".ct-profile-trigger") || document.querySelector(".ct-launcher-profile-anchor");
    // Tag only the three genuine workspace toolbar controls. Other HUD icons
    // (Settings, Guide and page shortcuts) are launcher-only and must never be
    // moved into the authenticated page toolbar.
    [liveNotifications, liveAssistant, liveProfile].filter(Boolean).forEach(control => {
      control.dataset.mechnarPersistentToolbarControl = "true";
    });
    if (liveNotifications) {
      liveNotifications.classList.add("ct-launcher-hud-icon", "ct-launcher-hud-notifications");
      hudLeft.appendChild(liveNotifications);
    }
    if (liveAssistant) {
      liveAssistant.classList.add("ct-launcher-hud-icon");
      hudLeft.appendChild(liveAssistant);
    }
    const restoreHudControls = function() {
      const toolbarActions = document.querySelector(".ct-toolbar-actions");
      [liveNotifications, liveAssistant, liveProfile].forEach(control => {
        if (control && toolbarActions && control.parentElement !== toolbarActions) {
          control.classList.remove("ct-launcher-hud-icon", "ct-launcher-hud-notifications", "ct-launcher-profile-anchor");
          control.removeAttribute("data-launcher-profile");
          toolbarActions.appendChild(control);
        }
      });
    };

    // Each primary HUD control opens exactly its named destination.
    // Secondary pages remain accessible through their dedicated page icons;
    // do not duplicate them in category dropdowns.
    const primaryPages = [
      { label: "Teams", id: "teams" },
      { label: "Sites & Zones", id: "sites" },
      { label: "Operations", id: "operations" },
      { label: "Meetings", id: "meetings" },
      { label: "Upgrade", id: "billing" }
    ];
    primaryPages.forEach(page => {
      const source = list.querySelector('.ct-page-launcher-item[data-page="' + page.id + '"]');
      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "ct-launcher-hud-category-button";
      trigger.textContent = page.label;
      trigger.setAttribute("aria-haspopup", "false");
      trigger.setAttribute("aria-expanded", "false");
      if (source) {
        trigger.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
          source.click();
        });
      } else {
        trigger.disabled = true;
        trigger.title = page.label + " is not available for this role.";
        trigger.setAttribute("aria-disabled", "true");
      }
      hudCenter.appendChild(trigger);
    });

    // Add direct Team Channel and Personnel shortcuts at the far right of the
    // same HUD row. Reuse the role-filtered launcher entries so each shortcut
    // follows the exact same navigation and permission checks as its page card.
    const rightPageShortcuts = ["team-channel", "personnel"].map(pageId => {
      const source = list.querySelector('.ct-page-launcher-item[data-page="' + pageId + '"]');
      if (!source) return null;
      const shortcut = document.createElement("button");
      shortcut.type = "button";
      shortcut.className = "ct-launcher-hud-icon ct-launcher-hud-page-shortcut";
      const sourceIcon = source.querySelector(".ct-page-launcher-icon");
      shortcut.textContent = sourceIcon ? sourceIcon.textContent : (pageId === "personnel" ? "♙" : "▤");
      const label = source.querySelector(".ct-page-launcher-label")?.textContent.trim() || (pageId === "personnel" ? "Personnel" : "Team Channel");
      shortcut.setAttribute("aria-label", "Open " + label);
      shortcut.title = label;
      shortcut.addEventListener("click", () => source.click());
      return shortcut;
    }).filter(Boolean);

    hudRight.append(settingsUtility, guideUtility);
    // Keep Team Channel and Personnel outside the angular HUD frame, aligned
    // with its top row at the far-right edge of the viewport.
    const rightShortcutDock = document.createElement("div");
    rightShortcutDock.className = "ct-launcher-external-shortcuts";
    rightShortcutDock.setAttribute("aria-label", "Team shortcuts");
    rightShortcutDock.style.cssText = "position:fixed!important;top:8px!important;right:14px!important;display:flex!important;flex-direction:column!important;align-items:center!important;gap:8px!important;z-index:10030!important;pointer-events:auto!important;visibility:visible!important;opacity:1!important;";
    const rightShortcutRow = document.createElement("div");
    rightShortcutRow.style.cssText = "display:flex!important;align-items:center!important;justify-content:center!important;gap:8px!important;";
    rightShortcutRow.append(...rightPageShortcuts);
    rightShortcutDock.appendChild(rightShortcutRow);
    // Feed sits directly beneath the two existing top-right home icons.
    // It is moved into this dock only while the main launcher is composed.
    const feedLauncher = document.getElementById("mn-social-hub-launcher");
    if (feedLauncher) {
      feedLauncher.hidden = false;
      feedLauncher.style.setProperty("position", "relative", "important");
      feedLauncher.style.setProperty("top", "auto", "important");
      feedLauncher.style.setProperty("right", "auto", "important");
      feedLauncher.style.setProperty("z-index", "auto", "important");
      feedLauncher.style.setProperty("width", "48px", "important");
      feedLauncher.style.setProperty("min-height", "54px", "important");
      feedLauncher.style.setProperty("margin", "0", "important");
      feedLauncher.style.setProperty("flex", "0 0 auto", "important");
      rightShortcutDock.appendChild(feedLauncher);
    }
    // These two controls are deliberately OUTSIDE the angular HUD frame.
    // Give them their own visible button treatment because HUD descendant
    // styles do not apply to this external dock.
    rightPageShortcuts.forEach(control => {
      control.style.setProperty("color", "#e5d8f0", "important");
      control.style.setProperty("border", "1px solid rgba(150,124,179,.72)", "important");
      control.style.setProperty("background", "linear-gradient(145deg,rgba(49,34,65,.96),rgba(17,10,28,.99))", "important");
      control.style.setProperty("box-shadow", "inset 0 0 8px rgba(171,132,204,.12),0 2px 8px rgba(0,0,0,.28)", "important");
      control.style.setProperty("font-size", "19px", "important");
      control.style.setProperty("cursor", "pointer", "important");
    });
    const alignRightShortcutDock = () => {
      // Keep the controls pinned to the top-right viewport edge, never inside
      // the centered angular frame or at a static-position fallback.
      rightShortcutDock.style.setProperty("top", "8px", "important");
      rightShortcutDock.style.setProperty("right", "14px", "important");
    };
    window.addEventListener("resize", alignRightShortcutDock);
    const previousShortcutCleanup = screen._cleanupEnterpriseNetwork;
    screen._cleanupEnterpriseNetwork = function() {
      window.removeEventListener("resize", alignRightShortcutDock);
      rightShortcutDock.remove();
      leftShortcutDock.remove();
      if (previousShortcutCleanup) previousShortcutCleanup();
    };
    settingsUtility.classList.add("ct-launcher-hud-icon");
    guideUtility.classList.add("ct-launcher-hud-icon");
    settingsUtility.textContent = "⚙";
    guideUtility.textContent = "?";

    // Apply one identical physical button box to all four HUD utilities.
    // Inline !important sizing prevents legacy utility-dock rules from enlarging
    // Settings/Guide while Notifications/Shadow Assistant remain compact.
    [liveNotifications, liveAssistant, settingsUtility, guideUtility, ...rightPageShortcuts].forEach(control => {
      if (!control) return;
      const styles = {
        width: "38px", minWidth: "38px", maxWidth: "38px",
        height: "40px", minHeight: "40px", maxHeight: "40px",
        flex: "0 0 38px", boxSizing: "border-box",
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        padding: "5px", margin: "0", borderRadius: "2px",
        fontSize: "18px", lineHeight: "1", transform: "none",
        border: "0", outline: "0", borderRadius: "0",
        background: "transparent", boxShadow: "none",
        clipPath: "none", appearance: "none", WebkitAppearance: "none"
      };
      Object.entries(styles).forEach(([property, value]) => {
        control.style.setProperty(property.replace(/[A-Z]/g, match => "-" + match.toLowerCase()), value, "important");
      });
    });
    hud.append(hudLeft, hudCenter, hudRight);
    if (liveProfile) {
      liveProfile.classList.add("ct-launcher-profile-anchor");
      liveProfile.setAttribute("data-launcher-profile", "true");
      liveProfile.style.cssText += ";position:fixed!important;top:8px!important;left:14px!important;right:auto!important;bottom:auto!important;z-index:2147483002!important;display:flex!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;";
      screen.appendChild(liveProfile);
    }
    utilities.remove();
    // Left-side operational quick-access rail. Only create shortcuts for
    // pages present in the role-filtered launcher, preserving existing access
    // rules and navigation handlers.
    const leftRailPages = [
      ...(String(user.role || "").toLowerCase() === "staff" || String(user.role || "").toLowerCase() === "employee"
        ? [
            { ids: ["qr-scanner"], fallback: "QR Scanner", glyph: "▦" },
            { ids: ["my-history"], fallback: "My Activity", glyph: "◷" },
            { ids: ["my-performance"], fallback: "My Performance", glyph: "▥" },
            { ids: ["incident-reports"], fallback: "Report a Problem", glyph: "⚠" }
          ]
        : [
            { ids: ["reviews"], fallback: "Review Queue", glyph: "▤" },
            { ids: ["incidents"], fallback: "Incidents & Issues", glyph: "⚠" },
            { ids: ["inventory"], fallback: "Inventory", glyph: "▦" },
            { ids: ["inspections"], fallback: "Inspection & Quality", glyph: "✓" },
            { ids: ["performance-analysis"], fallback: "Performance Analysis", glyph: "▥" },
            { ids: ["insights"], fallback: "Insights", glyph: "◉" },
            { ids: ["reports"], fallback: "Reports", glyph: "▧" },
            { ids: ["handovers"], fallback: "Shift Handover", glyph: "⇄" }
          ])
    ];
    const leftShortcutDock = document.createElement("nav");
    leftShortcutDock.className = "ct-launcher-left-shortcuts";
    leftShortcutDock.setAttribute("aria-label", "Operational shortcuts");
    leftShortcutDock.style.cssText = "position:fixed!important;left:12px!important;top:50%!important;transform:translateY(-50%)!important;display:flex!important;flex-direction:column!important;align-items:center!important;gap:7px!important;z-index:10030!important;pointer-events:auto!important;visibility:visible!important;opacity:1!important;";
    leftRailPages.forEach(entry => {
      const source = entry.ids.map(id => list.querySelector('.ct-page-launcher-item[data-page="' + id + '"]')).find(Boolean);
      if (!source) return;
      const label = source.querySelector(".ct-page-launcher-label")?.textContent.trim() || entry.fallback;
      const sourceIcon = source.querySelector(".ct-page-launcher-icon");
      const shortcut = document.createElement("button");
      shortcut.type = "button";
      shortcut.className = "ct-launcher-left-shortcut";
      shortcut.textContent = sourceIcon?.textContent.trim() || entry.glyph;
      shortcut.setAttribute("aria-label", "Open " + label);
      shortcut.title = label;
      shortcut.style.cssText = "width:32px!important;height:34px!important;min-width:32px!important;min-height:34px!important;display:flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important;padding:0!important;margin:0!important;color:#d9c9e8!important;font-size:16px!important;line-height:1!important;background:linear-gradient(145deg,rgba(34,27,44,.96),rgba(8,8,13,.99))!important;border:1px solid rgba(139,116,161,.62)!important;border-radius:2px!important;box-shadow:inset 0 0 6px rgba(173,139,203,.09),0 2px 6px rgba(0,0,0,.34)!important;cursor:pointer!important;appearance:none!important;-webkit-appearance:none!important;";
      shortcut.addEventListener("click", () => source.click());
      leftShortcutDock.appendChild(shortcut);
    });
    // Keep the role-filtered page entries in the DOM as hidden navigation
    // targets for the HUD dropdowns and shortcut rails, but do not display the
    // old central page-button grid.
    list.hidden = true;
    list.setAttribute("aria-hidden", "true");

    // My Workspace is the central home surface. Render its real live dashboard
    // in the middle of the launcher instead of showing another page-selection
    // grid. The hidden role-filtered entries above remain the navigation source.
    const workspacePanel = document.createElement("main");
    workspacePanel.className = "ct-launcher-workspace-content";
    workspacePanel.setAttribute("aria-label", "My Workspace");
    workspacePanel.style.cssText = "position:absolute!important;inset:82px 5vw 18px max(72px,5vw)!important;width:auto!important;max-width:none!important;height:auto!important;z-index:2!important;overflow:auto!important;min-width:0!important;min-height:0!important;box-sizing:border-box!important;padding:10px clamp(12px,1.5vw,26px) 18px!important;";

    if ((String(user.role || "").toLowerCase() === "staff" || String(user.role || "").toLowerCase() === "employee") && window.MechnarEmployeePages?.render) {
      window.MechnarEmployeePages.render(workspacePanel, "my-desk", user);
      const employeeLayoutStyle = document.createElement("style");
      employeeLayoutStyle.textContent = ".ct-launcher-workspace-content{left:max(72px,5vw)!important;right:5vw!important}.ct-launcher-workspace-content .ct-employee-page{max-width:none!important;padding:clamp(18px,2vw,30px)!important}@media(max-width:900px){.ct-launcher-workspace-content{inset:76px 12px 12px 50px!important}}";
      workspacePanel.appendChild(employeeLayoutStyle);
    } else if (String(user.role || "").toLowerCase() === "supervisor" && window.MechnarSupervisorWorkspace?.render) {
      window.MechnarSupervisorWorkspace.render(workspacePanel).then(() => {
        const layoutStyle = document.createElement("style");
        layoutStyle.textContent = [
          ".ct-launcher-workspace-content .mw-shell{display:flex!important;width:100%!important;max-width:none!important;min-width:0!important;margin:0!important;gap:clamp(14px,1.25vw,22px)!important;}",
          ".ct-launcher-workspace-content .mw-welcome,.ct-launcher-workspace-content .mw-stat-grid,.ct-launcher-workspace-content .mw-main-grid{width:100%!important;max-width:none!important;}",
          ".ct-launcher-workspace-content .mw-main-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;}",
          ".ct-launcher-workspace-content .mw-card{min-width:0!important;}",
          ".ct-launcher-workspace-content{left:max(72px,5vw)!important;right:5vw!important;}",
          "@media(max-width:900px){.ct-launcher-workspace-content{left:48px!important;right:12px!important;}}",
          ".ct-launcher-workspace-content .mw-stat-grid{grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:clamp(9px,.9vw,15px)!important;}",
          ".ct-launcher-workspace-content .mw-main-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:clamp(12px,1.1vw,18px)!important;}",
          ".ct-launcher-workspace-content .mw-card{padding:clamp(14px,1.15vw,20px)!important;}",
          ".ct-launcher-workspace-content .mw-stat{min-height:clamp(82px,7vw,112px)!important;padding:clamp(12px,1vw,18px)!important;}",
          "@media(max-width:900px){.ct-launcher-workspace-content{inset:76px 12px 12px 50px!important}.ct-launcher-workspace-content .mw-stat-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}.ct-launcher-workspace-content .mw-main-grid{grid-template-columns:1fr!important}}",
          "@media(min-width:1600px){.ct-launcher-workspace-content .mw-main-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}"
        ].join("");
        workspacePanel.appendChild(layoutStyle);
      });
    } else {
      workspacePanel.style.display = "none";
    }

    if (leftShortcutDock.children.length) {
      screen.append(hud, list, workspacePanel, rightShortcutDock, leftShortcutDock);
    } else {
      screen.append(hud, list, workspacePanel, rightShortcutDock);
    }
    requestAnimationFrame(() => {
      alignRightShortcutDock();
      resizeEnterpriseNetwork();
    });
    if (!networkReducedMotion) networkFrame = requestAnimationFrame(animateEnterpriseNetwork);
    screen.style.setProperty("--ct-launcher-count", String(list.children.length));
    screen.style.setProperty("--ct-launcher-rows", String(Math.ceil(list.children.length / 2)));
    // Mount the launcher directly under body. #page-content is inside
    // transformed/narrow workspace containers, which constrain fixed children.
    pageContent.replaceChildren();
    networkCanvas.style.cssText = "position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483000!important;pointer-events:none!important;";
    // The authenticated workspace can create its own stacking context above
    // body-level children. Keep the launcher above that context after tap-to-begin.
    screen.style.cssText += ";position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483001!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;";
    document.body.append(networkCanvas, screen);
    // Mount the utility dock directly on the workspace root so it cannot be
    // clipped or covered by page-content stacking/overflow rules.
    // Utility controls are part of the HUD inside the animated launcher.
    shell.classList.add("ct-page-launcher-mode");
    shell.classList.remove("ct-sidebar-collapsed");
    // Enforce the requested launcher state at the element level as well as
    // CSS, so legacy sidebar styles cannot leave an icon rail visible.
    sidebar.style.setProperty("display", "none", "important");
    if (toolbar) toolbar.style.setProperty("display", "none", "important");
    main.style.setProperty("display", "block", "important");
    main.style.setProperty("width", "100%", "important");
    window.__mechnarPageLauncherVisible = true;
    // Explicitly notify the Feed launcher after the canonical home has been
    // mounted. Body observers can miss this transition when the home surface
    // is rebuilt during an existing workspace render; this signal makes the
    // permanent home-only button resync on every return to the launcher.
    window.dispatchEvent(new Event("mechnar:feed-visibility-change"));
    const launcherButton = document.getElementById("ct-page-launcher-button");
    if (launcherButton) launcherButton.hidden = true;
    const pageTitle = getElement("page-title");
    if (pageTitle) pageTitle.textContent = String(user.role || "").toLowerCase() === "supervisor" ? "My Workspace" : "Workspace";
  }

  function setWorkspaceProfileVisibility(isWorkspace) {
    const profile = document.querySelector(".ct-profile-trigger, .ct-launcher-profile-anchor");
    if (!profile) return;
    profile.style.setProperty("display", isWorkspace ? "inline-flex" : "none", "important");
    profile.setAttribute("aria-hidden", isWorkspace ? "false" : "true");
    profile.tabIndex = isWorkspace ? 0 : -1;
  }

  window.addEventListener("mechnar:show-page-launcher", function () {
    const currentUser = auth.getCurrentUser && auth.getCurrentUser();
    if (currentUser) showPageLauncher(currentUser);
    // The profile plaque belongs to the main Workspace launcher only.
    setWorkspaceProfileVisibility(true);
  });
  function restorePersistentWorkspaceHudControls() {
    const toolbarActions = document.querySelector("#workspace-view .ct-toolbar-actions");
    if (!toolbarActions) return;

    // The notification, assistant and account controls are permanent workspace
    // controls. The launcher may temporarily position them inside its disposable
    // full-screen HUD, but route changes must return every control before that
    // launcher is removed. Moving only the profile caused intermittent missing
    // icons after visiting pages such as the Supervisor Review Queue.
    const persistentControls = document.querySelectorAll(
      "[data-mechnar-persistent-toolbar-control='true']"
    );
    persistentControls.forEach(control => {
      control.classList.remove(
        "ct-launcher-hud-icon",
        "ct-launcher-hud-notifications",
        "ct-launcher-profile-anchor"
      );
      control.removeAttribute("data-launcher-profile");
      control.style.removeProperty("position");
      control.style.removeProperty("top");
      control.style.removeProperty("left");
      control.style.removeProperty("right");
      control.style.removeProperty("bottom");
      control.style.removeProperty("z-index");
      control.style.removeProperty("pointer-events");
      toolbarActions.appendChild(control);
    });
  }

  window.addEventListener("cleantrack:navigate", function (event) {
    const targetPage = String(event && event.detail && event.detail.page || "");
    // Restore permanent toolbar controls before deleting the launcher DOM.
    restorePersistentWorkspaceHudControls();
    setWorkspaceProfileVisibility(targetPage === "workspace");
    // Preserve Feed outside the disposable home launcher before its dock is removed.
    const feedLauncher = document.getElementById("mn-social-hub-launcher");
    if (feedLauncher) {
      feedLauncher.hidden = true;
      document.body.appendChild(feedLauncher);
    }
    document.querySelectorAll("body > .ct-page-launcher, body > .ct-page-launcher-network").forEach(node => node.remove());
    const profileAnchor = document.querySelector(".ct-launcher-profile-anchor");
    const toolbarActions = document.querySelector(".ct-toolbar-actions");
    if (profileAnchor && toolbarActions) {
      profileAnchor.classList.remove("ct-launcher-profile-anchor");
      profileAnchor.removeAttribute("data-launcher-profile");
      toolbarActions.appendChild(profileAnchor);
    }
    document.querySelectorAll(".ct-page-launcher-utilities").forEach(node => node.remove());
    const shell = document.querySelector("#workspace-view .ct-workspace-shell");
    if (shell) {
      shell.classList.remove("ct-page-launcher-mode");
      const sidebar = shell.querySelector(":scope > .ct-sidebar, :scope > #sidebar, :scope > .sidebar");
      const main = shell.querySelector(":scope > .ct-workspace-main");
      const toolbar = main && main.querySelector(":scope > .ct-workspace-toolbar");
      if (sidebar && !shell.classList.contains("ct-single-page-mode")) sidebar.style.removeProperty("display");
      if (toolbar) toolbar.style.removeProperty("display");
      const pageContent = document.getElementById("page-content");
      if (pageContent) {
        pageContent.style.removeProperty("display");
        pageContent.style.removeProperty("width");
      }
    }
    window.__mechnarPageLauncherVisible = false;
    const launcherButton = document.getElementById("ct-page-launcher-button");
    if (launcherButton) launcherButton.remove();
  });

  function ensureMechnarSocialHub(workspaceElement) {
    if (!workspaceElement) return;
    const launcher = document.getElementById("mn-social-hub-launcher");
    const overlay = document.getElementById("mn-social-hub-overlay");
    if (!launcher || !overlay) {
      console.error("MECHNAR Feed: required launcher markup is missing.");
      return;
    }
    // The Feed control is a child of the main launcher's HUD, not a separate
    // floating element. It remains mounted with the other home controls.
    launcher.hidden = false;
    launcher.setAttribute("aria-hidden", "false");
    const closeButton = overlay.querySelector(".mn-social-hub-close");
    if (!closeButton) {
      console.error("MECHNAR Feed: close control is missing.");
      return;
    }
    if (launcher.dataset.mechnarFeedBound === "true") return;
    launcher.dataset.mechnarFeedBound = "true";
    // Never let bubbled or synthetic clicks from other home controls open
    // the Feed dialog. Only a real user click directly on the Feed button
    // may open it.
    overlay.hidden = true;
    launcher.addEventListener("click", event => {
      if (!event.isTrusted || event.target !== launcher) return;
      event.preventDefault();
      event.stopPropagation();
      overlay.hidden = false;
      closeButton.focus({ preventScroll: true });
    });
    window.addEventListener("cleantrack:navigate", () => {
      overlay.hidden = true;
    });
    const dismiss = () => {
      overlay.hidden = true;
      launcher.focus({ preventScroll: true });
    };
    closeButton.addEventListener("click", dismiss);
    overlay.addEventListener("click", event => {
      if (event.target === overlay) dismiss();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !overlay.hidden) dismiss();
    });
  }

  function showAuthenticatedLayout(user, immediateEntry) {
    // Clear any previous launcher-only controls before rendering the authenticated shell.
    document.querySelectorAll(".ct-page-launcher-utilities").forEach(node => node.remove());
    const workspaceElement = getElement("workspace-view");
    setVisible(getElement("auth-view"), false);
    if (workspaceElement) {
      workspaceElement.classList.remove("mn-workspace-entering");
      workspaceElement.setAttribute("aria-busy", "true");
    }
    updateFooterGuide(user);

    const nameElement = getElement("header-user-name");
    const avatarElement = getElement("header-avatar");
    const roleElement = getElement("workspace-role");
    const organizationElement = getElement("workspace-organization");
    const menuElement = getElement("workspace-navigation");

    // Restore this user's browser-local avatar preference whenever a session is shown.
    if (avatarElement && user && user.id !== undefined && user.id !== null) {
      let avatarUrl = user.avatarUrl || user.avatar_url || "";
      try { if (!avatarUrl) avatarUrl = localStorage.getItem("cleantrack.avatar." + user.id) || localStorage.getItem("cleantrack.avatar.current") || ""; } catch (_) {}
      avatarElement.textContent = (user.name || user.email || "U").trim().charAt(0).toUpperCase() || "U";
      avatarElement.style.backgroundImage = avatarUrl ? "url('" + avatarUrl.replace(/['()\\]/g, "") + "')" : "";
      avatarElement.style.backgroundSize = avatarUrl ? "cover" : "";
      avatarElement.style.backgroundPosition = avatarUrl ? "center" : "";
      avatarElement.style.color = avatarUrl ? "transparent" : "";
    }

    if (nameElement) {
      nameElement.textContent = user.name || user.email || "User";
    }
    refreshNotificationBadge();

    if (roleElement) {
      roleElement.textContent = formatRole(user.role);
    }

    if (organizationElement) {
      const organization =
        user.organization_name ||
        user.organizationName ||
        user.organization?.name ||
        user.organization;

      organizationElement.textContent =
        typeof organization === "string" && organization.trim()
          ? organization.trim()
          : "Organization";
    }
    loadOrganizationIdentity();

    if (menuElement) {
      navigation.renderMenu(menuElement);
    }
    refreshAnnouncementBadge();

    // The single authenticated home is the Page Launcher. Do not route
    // startup/session restoration into a role workspace page; all pages are
    // opened from this launcher and return to it through the existing controls.
    window.__mechnarPageLauncherVisible = true;
    showPageLauncher(user);
    if (workspaceElement) {
      setVisible(workspaceElement, true);
      ensureMechnarSocialHub(workspaceElement);
      if (immediateEntry) {
        // Startup handoff is intentionally atomic: do not replay the workspace
        // entrance animation after the launch screen has already animated.
        workspaceElement.classList.remove("mn-workspace-entering");
        workspaceElement.removeAttribute("aria-busy");
      } else {
        workspaceElement.classList.add("mn-workspace-entering");
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () {
            workspaceElement.classList.remove("mn-workspace-entering");
            workspaceElement.removeAttribute("aria-busy");
          });
        });
      }
    }
    showWelcomeBackIfNeeded(user);
    window.setTimeout(function(){ showShadowFeatureAnnouncement(user); }, 520);
  }
  
  

  // Shadow's What's New announcement is release-only.
  // Keep this list empty during normal operation. Add an entry only when a
  // new MECHNAR version is actually shipped; each account sees each release once.
  const SHADOW_FEATURE_RELEASES = [];

  function showShadowFeatureAnnouncement(user) {
    if (!user || !SHADOW_FEATURE_RELEASES.length) return;
    const identity = String(user.id || user.email || user.name || "user").trim().toLowerCase();
    const key = "cleantrack.shadow.feature-releases." + identity;
    let seen = [];
    try { seen = JSON.parse(localStorage.getItem(key) || "[]"); if (!Array.isArray(seen)) seen = []; } catch (_) { seen = []; }
    const release = SHADOW_FEATURE_RELEASES.find(function(item) { return item && item.id && !seen.includes(item.id); });
    if (!release) return;
    // Guide and welcome-back have priority. Retry after they close so a new
    // feature notice is queued instead of silently skipped during the overlay race.
    if (document.querySelector(".ct-shadow-welcome-back,.ct-shadow-feature-announcement,.ct-tour-coach")) {
      if (!window.__cleanTrackShadowReleaseRetry) window.__cleanTrackShadowReleaseRetry = 0;
      if (window.__cleanTrackShadowReleaseRetry < 30) {
        window.__cleanTrackShadowReleaseRetry += 1;
        window.setTimeout(function(){ showShadowFeatureAnnouncement(user); }, 1000);
      } else {
        window.__cleanTrackShadowReleaseRetry = 0;
      }
      return;
    }
    window.__cleanTrackShadowReleaseRetry = 0;

    const style = document.createElement("style");
    style.dataset.cleanTrackShadowRelease = "true";
    style.textContent = `
      .ct-shadow-feature-announcement{position:fixed!important;inset:0!important;z-index:2147483000!important;width:100vw!important;height:100vh!important;max-height:none!important;overflow:hidden!important;display:block!important;background:radial-gradient(ellipse at 20% 65%,#12142a66,transparent 52%),#020207ed!important;border:0!important;border-radius:0!important;padding:0!important;margin:0!important;box-shadow:none!important;color:#f8f7ff!important;pointer-events:none!important;font-family:inherit}
      .ct-shadow-feature-announcement .ct-tour-avatar{position:absolute!important;left:2vw!important;bottom:0!important;width:min(39vw,550px)!important;height:min(91vh,900px)!important;display:flex!important;align-items:flex-end!important;justify-content:center!important;overflow:visible!important;background:radial-gradient(ellipse at 50% 82%,#4a1c7b55,transparent 68%)!important;border:0!important;border-radius:0!important;box-shadow:none!important;pointer-events:none!important}
      .ct-shadow-feature-announcement .ct-shadow-reference-image{position:relative!important;display:block!important;width:auto!important;height:min(91vh,900px)!important;max-width:min(39vw,550px)!important;object-fit:contain!important;object-position:center bottom!important;filter:none!important;animation:none!important}
      .ct-shadow-feature-announcement .ct-tour-speech{position:fixed!important;left:clamp(340px,39vw,620px)!important;right:5vw!important;top:50%!important;bottom:auto!important;transform:translateY(-50%)!important;width:auto!important;max-width:700px!important;max-height:78vh!important;overflow:auto!important;pointer-events:auto!important;padding:clamp(22px,3vw,38px)!important;background:radial-gradient(ellipse at 15% 0%,#211634,#0a0912 65%,#05050a)!important;border:1px solid #8053a9!important;border-radius:34px 34px 34px 14px!important;box-shadow:0 24px 90px #000d,0 0 35px #702bb933!important;clip-path:none!important}
      .ct-shadow-feature-announcement .ct-tour-speech:before{content:""!important;position:absolute!important;left:-17px!important;top:48%!important;width:28px!important;height:28px!important;background:#130d20!important;border-left:1px solid #8053a9!important;border-bottom:1px solid #8053a9!important;transform:rotate(28deg) skew(-8deg)!important}
      .ct-shadow-feature-announcement .ct-tour-speech:after{content:""!important;position:absolute!important;inset:7px!important;border:1px solid #c6a5e51c!important;border-radius:27px 27px 27px 10px!important;pointer-events:none!important}
      .ct-shadow-feature-announcement .ct-tour-speech>*{position:relative!important;z-index:1!important}
      .ct-shadow-feature-announcement .ct-tour-kicker{font-size:11px!important;letter-spacing:.16em!important;color:#d3a8ff!important;font-weight:800!important}
      .ct-shadow-feature-announcement h3{font-size:clamp(23px,2.2vw,34px)!important;line-height:1.15!important;margin:0 0 14px!important;color:#fff!important}
      .ct-shadow-feature-announcement .ct-tour-speech p{font-size:clamp(15px,1.2vw,18px)!important;line-height:1.65!important;color:#e9e2f4!important}
      .ct-shadow-feature-announcement .ct-tour-status{font-size:13px!important;color:#b5a7c7!important}
      .ct-shadow-feature-announcement .ct-tour-actions{display:flex!important;gap:10px!important;justify-content:flex-end!important;margin-top:22px!important}
      .ct-shadow-feature-announcement button{pointer-events:auto!important;cursor:pointer!important;border-radius:12px!important;padding:12px 19px!important;border:1px solid #554568!important;background:#17111f!important;color:#f8f4ff!important;font:inherit!important}
      .ct-shadow-feature-announcement button.primary{background:#6b2caa!important;border-color:#a66be8!important;color:#fff!important;font-weight:750!important}
      @keyframes ct-shadow-release-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
      @media(max-width:700px){.ct-shadow-feature-announcement .ct-tour-avatar{left:-5vw!important;width:47vw!important;height:58vh!important;opacity:.9!important}.ct-shadow-feature-announcement .ct-shadow-reference-image{width:46vw!important;height:56vh!important}.ct-shadow-feature-announcement .ct-shadow-hood{width:clamp(95px,25vw,145px)!important;height:130px!important}.ct-shadow-feature-announcement .ct-shadow-eyes{top:62px!important;width:110px!important;height:32px!important}.ct-shadow-feature-announcement .ct-shadow-cloak{inset:85px 0 0!important}.ct-shadow-feature-announcement .ct-tour-speech{left:8vw!important;right:8vw!important;top:8vh!important;bottom:auto!important;transform:none!important;max-height:72vh!important;padding:20px!important}.ct-shadow-feature-announcement .ct-tour-avatar{z-index:0!important}.ct-shadow-feature-announcement .ct-tour-speech{z-index:2!important}}
    `;
    document.head.appendChild(style);

    const coach = document.createElement("aside");
    coach.className = "ct-tour-coach ct-shadow-feature-announcement";
    coach.setAttribute("role", "dialog");
    coach.setAttribute("aria-modal", "true");
    coach.setAttribute("aria-live", "polite");
    const avatar = document.createElement("div");
    avatar.className = "ct-tour-avatar";
    avatar.setAttribute("aria-label", "Shadow, the CleanTrack guide");
    avatar.setAttribute("role", "img");
    const shadowImage = document.createElement("img");
    shadowImage.className = "ct-shadow-reference-image";
    shadowImage.src = "assets/shadow-character-imu.svg?v=4";
    shadowImage.alt = "Shadow";
    shadowImage.draggable = false;
    avatar.appendChild(shadowImage);
    const speech = document.createElement("div"); speech.className = "ct-tour-speech";
    const kicker = document.createElement("p"); kicker.className = "ct-tour-kicker"; kicker.textContent = "NEW IN CLEANTRACK · SHADOW";
    const heading = document.createElement("h3"); heading.textContent = release.title;
    const message = document.createElement("p"); message.textContent = release.message;
    const status = document.createElement("p"); status.className = "ct-tour-status"; status.textContent = "A new feature has arrived. I'll show you what's changed before you continue.";
    const actions = document.createElement("div"); actions.className = "ct-tour-actions";
    const later = document.createElement("button"); later.textContent = "Maybe later";
    later.addEventListener("click", function() { try { seen.push(release.id); localStorage.setItem(key, JSON.stringify(seen)); } catch (_) {} coach.remove(); style.remove(); });
    const show = document.createElement("button"); show.className = "primary"; show.textContent = "Got it";
    show.addEventListener("click", function() { try { seen.push(release.id); localStorage.setItem(key, JSON.stringify(seen)); } catch (_) {} coach.remove(); style.remove(); });
    actions.append(later, show); speech.append(kicker, heading, message, status, actions); coach.append(avatar, speech);
    document.body.appendChild(coach);
    playShadowArrivalSound(true);
    show.focus();
    coach.addEventListener("keydown", function(event) { if (event.key === "Escape") { event.preventDefault(); later.click(); } });
  }

  function showWelcomeBackIfNeeded(user) {
    if (!user) return;
    const identity = String(user.id || user.email || user.name || "user").trim().toLowerCase();
    const key = "cleantrack.shadow.last-seen." + identity;
    const now = Date.now();
    let previous = 0;
    try { previous = Number(localStorage.getItem(key) || 0); } catch (_) {}
    try { localStorage.setItem(key, String(now)); } catch (_) {}
    if (!previous || now - previous < 7 * 24 * 60 * 60 * 1000 || document.querySelector(".ct-shadow-welcome-back")) return;

    const name = String(user.name || user.full_name || user.email || "there").trim();
    const overlay = document.createElement("div");
    overlay.className = "ct-setup-overlay ct-shadow-welcome-back";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "ct-shadow-welcome-title");
    const style = document.createElement("style");
    style.textContent = ".ct-shadow-welcome-back{z-index:1000002!important;background:radial-gradient(ellipse at 20% 55%,#11163b88 0%,#020207f2 68%)!important;pointer-events:auto!important}.ct-shadow-welcome-card{width:min(680px,100%);max-height:90vh;overflow:auto;padding:clamp(24px,5vw,42px);border:1px solid #49416b;border-radius:24px;background:linear-gradient(145deg,#10111bfa,#030306fc);color:#f4f3fb;box-shadow:0 25px 100px #000c,0 0 45px #26235b44;text-align:left;pointer-events:auto!important;position:relative;z-index:2}.ct-shadow-welcome-card h2{font-size:clamp(25px,4vw,36px);line-height:1.15;margin:0 0 14px}.ct-shadow-welcome-card p{font-size:16px;line-height:1.7;color:#d1d0e0}.ct-shadow-welcome-card .ct-welcome-kicker{color:#ff799e;text-transform:uppercase;letter-spacing:.16em;font-size:11px;font-weight:800}.ct-shadow-welcome-card button{display:block;margin:22px 0 0 auto;padding:12px 22px;border:1px solid #8a3158;border-radius:12px;background:linear-gradient(100deg,#8c123a,#54132f);color:#fff;font:inherit;font-weight:750;cursor:pointer;min-height:46px;pointer-events:auto!important;position:relative;z-index:3}";
    const card = document.createElement("section"); card.className = "ct-shadow-welcome-card";
    const kicker = document.createElement("div"); kicker.className = "ct-welcome-kicker"; kicker.textContent = "Shadow · CleanTrack";
    const heading = document.createElement("h2"); heading.id = "ct-shadow-welcome-title"; heading.textContent = "Well, look who’s back, " + name + ".";
    const first = document.createElement("p"); first.textContent = "It’s been a while. A lot can happen in CleanTrack while you’re away — new activities, completed work, pending reviews, and changes across your team may have built up since your last visit.";
    const second = document.createElement("p"); second.textContent = "Before you jump in, take a moment to catch your bearings. I’ll help you find your way around and point you toward what matters. Let’s see what’s changed.";
    const button = document.createElement("button"); button.type = "button"; button.textContent = "All right, let’s go"; button.addEventListener("click", function(){ overlay.remove(); if(style.isConnected) style.remove(); window.setTimeout(function(){ showShadowFeatureAnnouncement(user); }, 120); });
    card.append(kicker,heading,first,second,button); overlay.append(style,card); document.body.appendChild(overlay); button.focus();
    overlay.addEventListener("keydown",function(event){if(event.key==="Escape"){event.preventDefault();overlay.remove();if(style.isConnected)style.remove();}});
  }

  function setupKey(user, suffix) { return "cleantrack.setup." + suffix + "." + String(user && (user.id || user.email) || "unknown").toLowerCase(); }
  function setupSteps(role) {
    // Every lesson uses a real navigation route available to that role.
    const steps = {
      admin: [
        ["Your organisation","Meet the workspace controls. Organisation Settings is where you maintain the organisation details used across CleanTrack.","org-settings","organisation"],
        ["Locations & maps","Locations are real work sites. Open a location to see its map or floor plan and connect the areas your organisation operates in.","locations","location"],
        ["Zones","Zones are the specific operational areas inside a location. Learn how they connect to locations instead of treating them as separate sites.","zones","zone"],
        ["Your people","Staff, teams and invitations help you bring the right people into the workspace and assign appropriate access.","teams","team"],
        ["Plan the work","Operations describe the work to be done. Learn where to create an operation and how assigned work is tracked.","operations","operation"],
        ["Review completed work","Logs and reviews help you check what actually happened, evidence submitted and items awaiting a decision.","reviews","review"],
        ["Reports & insights","Use Analytics to compare performance and Reports to prepare an exportable report for a specific purpose.","reports","report"]
      ],
      supervisor: [
        ["Your workspace","Start with your workspace to see the information and work available to your role.","workspace","workspace"],
        ["Your people","Personnel and team tools help you understand who is assigned and who needs support.","personnel","person"],
        ["Assigned operations","Open Operations Management to follow work and schedules relevant to your team.","operations","operation"],
        ["Review submissions","Use the review queue to inspect completed work and follow up on items needing attention.","reviews","review"],
        ["Sites & zones","Sites and Zones help you understand where your team is expected to work.","sites","site"],
        ["Team communication","Use your team channel to keep work-related updates in one place.","team-channel","message"]
      ],
      employee: [
        ["Welcome to your desk","Your desk is the starting point for updates and the next things to pay attention to.","my-desk","desk"],
        ["Your assigned work","My Work shows the operations assigned to you. Open an item to read its instructions before starting.","my-tasks","task"],
        ["Complete work carefully","Follow the operation instructions and use the available start or completion controls only when you are ready to do the work.","my-tasks","start"],
        ["Keep your work history","Work History helps you revisit completed work and understand its recorded status.","my-history","history"],
        ["Announcements & updates","Check announcements for workplace updates and guidance from your organisation.","announcements","announcement"],
        ["Your preferences","Settings lets you review available profile and notification preferences.","settings","settings"]
      ]
    };
    return steps[String(role || "").toLowerCase()] || steps.employee;
  }
  // Shadow's arrival sound: an original, locally generated eerie vocal-like sting.
  // Layered filtered noise, detuned tones, and a short synthetic reverb create an
  // uncanny, veiled presence without using a copied character recording.
  function shadowSoundEnabled() {
    try { return localStorage.getItem("cleantrack.shadow.sound") !== "off"; }
    catch (_) { return true; }
  }
  function setShadowSoundEnabled(enabled) {
    try { localStorage.setItem("cleantrack.shadow.sound", enabled ? "on" : "off"); } catch (_) {}
  }
  function playShadowArrivalSound(force) {
    if (!force && !shadowSoundEnabled()) return false;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    let context;
    try {
      context = new AudioContextClass();
      const play = function () {
        const now = context.currentTime;
        const master = context.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.exponentialRampToValueAtTime(1.65, now + 0.08);
        master.gain.setValueAtTime(1.15, now + 0.42);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 3.45);

        const compressor = context.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-30, now);
        compressor.knee.setValueAtTime(18, now);
        compressor.ratio.setValueAtTime(8, now);
        compressor.attack.setValueAtTime(0.008, now);
        compressor.release.setValueAtTime(0.35, now);
        master.connect(compressor);
        compressor.connect(context.destination);

        // Low, slowly descending presence.
        const low = context.createOscillator();
        const lowGain = context.createGain();
        low.type = "triangle";
        low.frequency.setValueAtTime(118, now);
        low.frequency.exponentialRampToValueAtTime(43, now + 2.35);
        lowGain.gain.setValueAtTime(0.0001, now);
        lowGain.gain.exponentialRampToValueAtTime(1.35, now + 0.12);
        lowGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.7);
        low.connect(lowGain);
        lowGain.connect(master);
        low.start(now);
        low.stop(now + 2.75);

        // Detuned, ambiguous vocal-like resonances rather than a plain buzzy tone.
        [172, 176.5, 258].forEach(function (frequency, i) {
          const osc = context.createOscillator();
          const gain = context.createGain();
          const formant = context.createBiquadFilter();
          osc.type = i === 2 ? "sawtooth" : "sine";
          osc.frequency.setValueAtTime(frequency, now + 0.04);
          osc.frequency.exponentialRampToValueAtTime(frequency * (i === 1 ? 0.68 : 0.74), now + 2.0);
          formant.type = "bandpass";
          formant.frequency.setValueAtTime(i === 2 ? 680 : 390 + i * 125, now);
          formant.Q.setValueAtTime(i === 2 ? 3.8 : 2.2, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(i === 2 ? 0.42 : 0.55, now + 0.12 + i * 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.35);
          osc.connect(formant);
          formant.connect(gain);
          gain.connect(master);
          osc.start(now + i * 0.025);
          osc.stop(now + 2.42);
        });

        // Breath/whisper texture, shaped into a short rising-and-falling spectral swell.
        const noiseLength = Math.ceil(context.sampleRate * 2.55);
        const noiseBuffer = context.createBuffer(1, noiseLength, context.sampleRate);
        const noiseData = noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseLength; i++) {
          const fadeIn = Math.min(1, i / (context.sampleRate * 0.14));
          const fadeOut = Math.max(0, 1 - i / noiseLength);
          noiseData[i] = (Math.random() * 2 - 1) * fadeIn * fadeOut;
        }
        const noise = context.createBufferSource();
        const breathFilter = context.createBiquadFilter();
        const breathGain = context.createGain();
        const breathPan = context.createStereoPanner ? context.createStereoPanner() : null;
        noise.buffer = noiseBuffer;
        breathFilter.type = "bandpass";
        breathFilter.frequency.setValueAtTime(1250, now + 0.08);
        breathFilter.frequency.exponentialRampToValueAtTime(520, now + 1.75);
        breathFilter.Q.setValueAtTime(0.85, now);
        breathGain.gain.setValueAtTime(0.0001, now);
        breathGain.gain.exponentialRampToValueAtTime(0.36, now + 0.32);
        breathGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
        noise.connect(breathFilter);
        breathFilter.connect(breathGain);
        if (breathPan) {
          breathPan.pan.setValueAtTime(-0.18, now);
          breathPan.pan.linearRampToValueAtTime(0.18, now + 1.35);
          breathGain.connect(breathPan);
          breathPan.connect(master);
        } else {
          breathGain.connect(master);
        }
        noise.start(now + 0.06);
        noise.stop(now + 2.58);

        // Short synthetic reverb tail.
        const reverbLength = Math.floor(context.sampleRate * 1.55);
        const impulse = context.createBuffer(2, reverbLength, context.sampleRate);
        for (let channel = 0; channel < 2; channel++) {
          const samples = impulse.getChannelData(channel);
          for (let i = 0; i < reverbLength; i++) {
            samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / reverbLength, 2.8);
          }
        }
        const convolver = context.createConvolver();
        const wet = context.createGain();
        convolver.buffer = impulse;
        wet.gain.setValueAtTime(0.44, now);
        master.connect(convolver);
        convolver.connect(wet);
        wet.connect(compressor);

        window.setTimeout(function () {
          if (context && context.state !== "closed") context.close().catch(function () {});
        }, 3650);
      };
      if (context.state === "suspended") {
        context.resume().then(play).catch(function () { context.close().catch(function () {}); });
      } else play();
      return true;
    } catch (_) {
      if (context && context.state !== "closed") context.close().catch(function () {});
      return false;
    }
  }
  function showSetupGuide(user, startIndex, settingsRoot) {
    if (!user || !window.CleanTrackNavigation) return;
    const role = String(user.role || "employee").toLowerCase();
    const pages = window.CleanTrackNavigation.getMenu(role);
    if (!pages.length) return;
    let index = Math.max(0, Math.min(Number(startIndex) || 0, pages.length - 1));
    let panel = null;
    let mountedPage = "";
    const guideHost = settingsRoot && settingsRoot.isConnected ? settingsRoot : null;
    const previousGuideHostPosition = guideHost ? guideHost.style.position : "";
    if (guideHost && window.getComputedStyle(guideHost).position === "static") guideHost.style.position = "relative";
    const originalActivePage = window.CleanTrackNavigation.getActivePage();
    const descriptions = {
      home: ["Organisation home","Your organisation’s starting point. Use this page to orient yourself and reach the main areas available to your role."],
      dashboard: ["Organisation dashboard","A high-level view of organisation activity and operational status. Review the available summaries before opening the detailed pages."],
      staff: ["Staff directory","Manage the people who have access to the organisation. Review staff records and use the available personnel actions."],
      personnel: ["Personnel","Review the staff relevant to your supervisory role, their details and the personnel actions available on this page."],
      invitations: ["Invitations","Manage invitations and the joining process for people being added to the organisation."],
      teams: ["Teams","Organise staff into teams and review the team information and controls available to your role."],
      inventory: ["Inventory","Manage assets, procurement, stock, locations, transfers, requests, maintenance and inventory reporting."],
      locations: ["Locations","Manage the organisation’s physical sites and the location details used by operational workflows."],
      zones: ["Zones","Define and maintain operational areas within locations so work can be associated with the correct place."],
      operations: ["Operations","Review and manage operational work, assignments, schedules and the work controls available to your role."],
      reviews: ["Logs and review queue","Inspect submitted work records, review their details and take the available follow-up or decision actions."],
      analytics: ["Analytics","Explore the operational metrics and visual summaries available to your organisation."],
      reports: ["Reports","Prepare and export reports using the reporting options available on this page."],
      announcements: ["Announcements and alerts","Read organisation updates and review the announcement or alert controls available to your role."],
      audit: ["Audit trail and activity","Review recorded activity and the history available for your account or organisation."],
      settings: ["Settings","Review your profile, preferences, and the settings that are available to your account."],
      "org-settings": ["Organisation settings","Maintain organisation-level details and configuration exposed to administrators."],
      billing: ["Billing","Review the organisation’s billing information and available billing controls."],
      meetings: ["Meetings","View and manage meeting information and the meeting actions available to your role."],
      inspections: ["Inspections and quality","Use the inspection and quality workflows available to your role, including any templates, schedules or reports shown here."],
      workspace: ["My workspace","Your supervisory starting point. Review the work overview and the workspace information relevant to your team."],
      incidents: ["Incidents and issues","Review reported incidents, urgent issues and their recorded status, then use the available follow-up actions."],
      handovers: ["Shift handover","Review and record shift handover information using the controls available on this page."],
      sites: ["Sites and zones","Review the sites and operational areas relevant to your team."],
      "team-channel": ["Team channel","Read and send work-related team updates using the communication controls available here."],
      performance: ["Performance arena","Review the team performance information and comparisons presented on this page."],
      "performance-analysis": ["Performance analysis","Explore the performance analysis available to your role and the evidence behind the displayed results."],
      "my-desk": ["My desk","Your personal starting point for assigned work, updates and information requiring your attention."],
      "my-tasks": ["My work","Review the operations assigned to you, open an item to read its instructions and use its available work controls."],
      "my-history": ["Work history","Revisit completed work and review the recorded status and details available for each item."],
      "incident-reports": ["Incident reports","Submit and review incident information using the reporting controls available to staff."],
      announcements: ["Announcements","Read updates published by your organisation and check for information relevant to your work."],
      skills: ["My skills","Review the skills information and any skill-related actions available to your account."]
    };
    function clearPanel(restoreRoute){ const guideOverlay=panel&&panel.closest('.ct-page-guide-overlay'); if(guideOverlay&&guideOverlay.isConnected)guideOverlay.remove(); panel=null; if(guideHost&&guideHost.isConnected&&guideHost.style.position==="relative"&&previousGuideHostPosition!=="relative")guideHost.style.position=previousGuideHostPosition; if(restoreRoute!==false&&settingsRoot&&settingsRoot.isConnected&&originalActivePage&&window.CleanTrackNavigation.getActivePage()!==originalActivePage)window.CleanTrackNavigation.setActivePage(originalActivePage); }
    function describeCurrentPage(){
      const page = pages[index];
      const content = document.getElementById("page-content");
      if(!content) return;
      const pageId = page.id;
      const copy = descriptions[pageId] || [page.label, "This page contains the "+page.label.toLowerCase()+" tools available to your role. Review the visible sections and controls to understand the actions supported here."];
      const headings = settingsRoot
        ? [copy[0], "Page overview", "Page actions and workflows"]
        : Array.from(content.querySelectorAll("h1,h2,h3,h4,[role='heading']"))
            .filter(el=>el.offsetParent!==null && !el.closest(".ct-page-guide"))
            .map(el=>(el.innerText||el.textContent||"").trim()).filter(Boolean);
      const controls = settingsRoot ? [] : Array.from(content.querySelectorAll("button,[role='button'],input[type='button'],input[type='submit']"))
        .filter(el=>el.offsetParent!==null && !el.disabled && !el.closest(".ct-page-guide"))
        .map(el=>(el.innerText||el.value||el.getAttribute("aria-label")||el.title||"").trim())
        .filter(Boolean);
      panel=document.createElement("section");
      panel.className="ct-page-guide";
      panel.setAttribute("aria-label","Page guide"); panel.setAttribute("role","dialog"); panel.setAttribute("aria-modal","true");
      panel.innerHTML='<div class="ct-page-guide-top"><div><span class="ct-page-guide-kicker">YOUR MECHNAR GUIDE · SHADOW</span><h2></h2><p class="ct-page-guide-description"></p></div><button type="button" class="ct-page-guide-close" aria-label="Close page guide" title="Close guide">×</button></div><div class="ct-page-guide-details"></div><div class="ct-page-guide-footer"><button type="button" class="ct-page-guide-prev">Previous page</button><span class="ct-page-guide-count"></span><button type="button" class="ct-page-guide-next">Next page</button></div>';
      panel.querySelector("h2").textContent=copy[0];
      panel.querySelector(".ct-page-guide-description").textContent=copy[1];
      const details=panel.querySelector(".ct-page-guide-details");
      const sections=document.createElement("div");
      sections.className="ct-page-guide-section";
      const sh=document.createElement("h3");sh.textContent="What’s on this page";
      const sp=document.createElement("p");
      sp.textContent=headings.length ? headings.slice(0,12).join(" · ") : "The page is still loading its content, or it has no visible section headings.";
      sections.append(sh,sp);
      const actions=document.createElement("div");actions.className="ct-page-guide-section";
      const ah=document.createElement("h3");ah.textContent="Available actions";
      const ap=document.createElement("p");
      ap.textContent=controls.length ? Array.from(new Set(controls)).slice(0,14).join(" · ") : "No active page actions are currently visible.";
      actions.append(ah,ap);
      details.append(sections,actions);
      const operation=document.createElement("div");operation.className="ct-page-guide-section";
      const oh=document.createElement("h3");oh.textContent="How to operate this page";
      const op=document.createElement("ol");
      const howTo = pageId === "settings" ? [
        "Profile and account: review the information shown, edit fields that are available, then use the save or update control in that section.",
        "Preferences and notifications: each switch controls the preference named beside it. Turn it on or off to change that preference.",
        "Appearance: choose the theme option you want. The highlighted option is the active appearance.",
        "Privacy and security: review each available control and its description before changing account visibility or security preferences.",
        "Integrations and connected services: review the connection status and use the displayed connect, configure or disconnect actions where available.",
        "Account actions: read the confirmation prompt carefully before performing sensitive account actions."
      ] : [
        "Begin with the page overview and read the section headings to understand the information grouped on this page.",
        "Use the page's search and filters, when present, to narrow the list to the records you need.",
        "Select a record or open its details to review its current information and available actions.",
        "Use the visible create, edit, assign, review or manage controls only for the action you intend to perform.",
        "Complete all required fields in any form, check the information, and submit to save the change.",
        "After submitting, check the displayed status, confirmation, history or report to verify the outcome."
      ];
      Array.from(new Set(controls)).slice(0,8).forEach(label=>howTo.push("The “"+label+"” control: use it for the action named on the control; follow the fields or confirmation shown before completing it."));
      howTo.slice(0,12).forEach(line=>{const li=document.createElement("li");li.textContent=line;op.append(li)});
      operation.append(oh,op);details.append(operation);
      panel.querySelector(".ct-page-guide-count").textContent=page.label+" · "+(index+1)+" of "+pages.length;
      panel.querySelector(".ct-page-guide-prev").disabled=index===0;
      panel.querySelector(".ct-page-guide-next").textContent=index===pages.length-1?"Finish":"Next page";
      panel.querySelector(".ct-page-guide-close").addEventListener("click",clearPanel);
      panel.querySelector(".ct-page-guide-prev").addEventListener("click",()=>move(-1));
      panel.querySelector(".ct-page-guide-next").addEventListener("click",()=>index===pages.length-1?clearPanel():move(1));
      const styleId="ct-page-guide-style";
      if(!document.getElementById(styleId)){
        const style=document.createElement("style");style.id=styleId;
        style.textContent=".ct-page-guide-overlay{position:fixed;inset:0;z-index:12000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgb(2 7 15 / 68%);backdrop-filter:blur(4px);box-sizing:border-box}.ct-page-guide{position:relative;width:min(760px,94vw);max-height:min(82vh,900px);overflow:auto;padding:24px 26px;border:1px solid #294768;border-top:3px solid #8e70c8;border-radius:14px;background:#0d1c32;color:#edf3fc;box-shadow:0 24px 80px rgb(0 0 0 / 48%);box-sizing:border-box}.ct-page-guide-top{display:flex;justify-content:space-between;gap:18px;align-items:flex-start}.ct-page-guide-kicker{font-size:10px;letter-spacing:.14em;font-weight:800;color:#b49ade}.ct-page-guide h2{font-size:19px;margin:6px 0}.ct-page-guide-description{margin:0;line-height:1.55;opacity:.82;max-width:900px}.ct-page-guide-close{flex:0 0 34px;width:34px;height:34px;border:1px solid var(--border,#454052);border-radius:8px;background:transparent;color:inherit;font-size:22px;cursor:pointer}.ct-page-guide-details{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:16px}.ct-page-guide-section{min-width:0;padding:12px 14px;border:1px solid var(--border,#34313c);border-radius:9px}.ct-page-guide-section h3{font-size:12px;margin:0 0 7px}.ct-page-guide-section p{font-size:12px;line-height:1.55;margin:0;opacity:.76;overflow-wrap:anywhere}.ct-page-guide-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:15px}.ct-page-guide-footer button{padding:9px 13px;border:1px solid var(--border,#454052);border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer}.ct-page-guide-footer button:disabled{opacity:.35;cursor:default}.ct-page-guide-footer .ct-page-guide-next{background:#f1eff5;color:#17131d;border-color:#f1eff5;font-weight:700}.ct-page-guide-count{font-size:11px;opacity:.62;text-align:center}@media(max-width:700px){.ct-page-guide{padding:15px}.ct-page-guide-details{grid-template-columns:1fr}.ct-page-guide-footer{flex-wrap:wrap}.ct-page-guide-count{order:3;width:100%}}";
        document.head.appendChild(style);
      }
      const overlay=document.createElement("div");overlay.className="ct-page-guide-overlay ct-shadow-all-pages-guide";overlay.setAttribute("role","presentation");
      const avatar=document.createElement("div");avatar.className="ct-shadow-guide-avatar";avatar.setAttribute("role","img");avatar.setAttribute("aria-label","Shadow, your MECHNAR guide");
      const shadowImage=document.createElement("img");shadowImage.className="ct-shadow-guide-image";shadowImage.src="assets/shadow-character-imu.svg?v=4";shadowImage.alt="Shadow";shadowImage.draggable=false;avatar.appendChild(shadowImage);
      overlay.append(avatar,panel);
      overlay.addEventListener("click",event=>{if(event.target===overlay)clearPanel()});
      if(!document.getElementById("ct-shadow-all-pages-guide-style")){const style=document.createElement("style");style.id="ct-shadow-all-pages-guide-style";style.textContent=".ct-shadow-all-pages-guide{z-index:2147483006!important;display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;gap:clamp(8px,2vw,28px)!important;padding:2vh 3vw!important;background:radial-gradient(ellipse at 22% 65%,rgba(35,31,86,.34),transparent 48%),rgba(2,4,12,.94)!important;overflow:hidden!important}.ct-shadow-all-pages-guide .ct-shadow-guide-avatar{flex:0 1 min(34vw,430px);height:min(84vh,790px);min-width:180px;display:flex;align-items:flex-end;justify-content:center;pointer-events:none;animation:ct-shadow-arrive .8s cubic-bezier(.18,.8,.22,1) both}.ct-shadow-all-pages-guide .ct-shadow-guide-image{display:block;width:auto;height:100%;max-width:100%;object-fit:contain;object-position:center bottom;filter:drop-shadow(0 0 28px rgba(73,67,170,.24))}.ct-shadow-all-pages-guide .ct-page-guide{flex:0 1 760px;width:min(760px,60vw)!important;max-height:84vh!important;overflow:auto!important;padding:clamp(20px,2.5vw,32px)!important;border:1px solid #69518d!important;border-top:2px solid #b18adf!important;border-radius:26px 26px 26px 12px!important;background:radial-gradient(ellipse at 12% 0%,#211831,#0a0912 64%,#05050a)!important;color:#f5f0fb!important;box-shadow:0 24px 90px #000d,0 0 38px #702bb933!important;animation:ct-shadow-speech-in .55s .12s ease-out both}.ct-shadow-all-pages-guide .ct-page-guide:before{content:'';position:absolute;left:-13px;top:48px;width:24px;height:24px;background:#171020;border-left:1px solid #69518d;border-bottom:1px solid #69518d;transform:rotate(45deg)}.ct-shadow-all-pages-guide .ct-page-guide-top{position:relative;z-index:1}.ct-shadow-all-pages-guide .ct-page-guide-kicker{color:#d3a8ff!important}.ct-shadow-all-pages-guide .ct-page-guide h2{color:#fff!important;font-size:clamp(21px,2vw,29px)!important}.ct-shadow-all-pages-guide .ct-page-guide-description{color:#e9e2f4!important}.ct-shadow-all-pages-guide .ct-page-guide-section{border-color:rgba(177,138,223,.2)!important;background:rgba(255,255,255,.025)!important}.ct-shadow-all-pages-guide .ct-page-guide-section h3{color:#d1b2f2!important}.ct-shadow-all-pages-guide .ct-page-guide-section p{color:#e1d9eb!important;opacity:1!important}.ct-shadow-all-pages-guide .ct-page-guide-footer button{border-color:#554568!important;color:#f8f4ff!important}.ct-shadow-all-pages-guide .ct-page-guide-footer button.ct-page-guide-next{background:#6b2caa!important;border-color:#a66be8!important;color:#fff!important}.ct-shadow-all-pages-guide .ct-page-guide-count{color:#bcaaca!important}@keyframes ct-shadow-arrive{from{opacity:0;transform:translateX(-36px) scale(.97)}to{opacity:1;transform:translateX(0) scale(1)}}@keyframes ct-shadow-speech-in{from{opacity:0;transform:translateX(18px) scale(.985)}to{opacity:1;transform:translateX(0) scale(1)}}@media(max-width:760px){.ct-shadow-all-pages-guide{flex-direction:column!important;gap:0!important;padding:8px!important}.ct-shadow-all-pages-guide .ct-shadow-guide-avatar{flex:0 0 auto;width:100%;height:27vh;min-width:0;justify-content:center}.ct-shadow-all-pages-guide .ct-shadow-guide-image{height:100%;max-width:58vw}.ct-shadow-all-pages-guide .ct-page-guide{flex:1 1 auto;width:100%!important;max-height:67vh!important;margin-top:-2vh}.ct-shadow-all-pages-guide .ct-page-guide:before{display:none}}";document.head.appendChild(style);}
      if(guideHost&&guideHost.isConnected){overlay.style.position="absolute";overlay.style.inset="0";overlay.style.width="100%";overlay.style.height="100%";guideHost.appendChild(overlay);}else{overlay.style.position="fixed";overlay.style.inset="0";document.body.appendChild(overlay);}
      playShadowArrivalSound(false);
      mountedPage=pageId;
    }
    function move(delta){
      const nextIndex=Math.max(0,Math.min(pages.length-1,index+delta));
      if(nextIndex===index)return;
      index=nextIndex;
      clearPanel(false);
      describeCurrentPage();
    }
    // The Settings walkthrough is an informational overlay: never navigate the
    // underlying app, mount another page, or disturb the user's current view.
    describeCurrentPage();
  }
  // A page Guide is a local help panel, not the global multi-page tour.
  // It is mounted inside the active page/panel so it cannot appear after that
  // panel has been closed or route context has changed.
  function ensureContextualGuideStyles(){
    if(document.getElementById("ct-page-guide-style"))return;
    const style=document.createElement("style");
    style.id="ct-page-guide-style";
    style.textContent=".ct-page-guide-overlay{position:fixed!important;inset:0!important;z-index:2147483000!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:24px!important;background:rgba(2,7,15,.76)!important;backdrop-filter:blur(5px);box-sizing:border-box!important}.ct-page-guide{position:relative!important;width:min(760px,94vw)!important;max-height:min(82vh,900px)!important;overflow:auto!important;padding:24px 26px!important;border:1px solid #294768!important;border-top:3px solid #8e70c8!important;border-radius:14px!important;background:#0d1c32!important;color:#edf3fc!important;box-shadow:0 24px 80px rgba(0,0,0,.55)!important;box-sizing:border-box!important}.ct-page-guide-top{display:flex;justify-content:space-between;gap:18px;align-items:flex-start}.ct-page-guide-kicker{font-size:10px;letter-spacing:.14em;font-weight:800;color:#b49ade}.ct-page-guide h2{font-size:20px;margin:7px 0}.ct-page-guide-description{margin:0;line-height:1.55;opacity:.84}.ct-page-guide-close{flex:0 0 36px;width:36px;height:36px;border:1px solid rgba(180,195,220,.35);border-radius:8px;background:transparent;color:inherit;font-size:23px;cursor:pointer}.ct-page-guide-details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:22px}.ct-page-guide-section{min-width:0;padding:15px;border:1px solid rgba(145,169,202,.2);border-radius:10px;background:rgba(255,255,255,.035)}.ct-page-guide-section h3{margin:0 0 8px;font-size:13px;color:#c9b5ec}.ct-page-guide-section p{margin:0;font-size:13px;line-height:1.65;overflow-wrap:anywhere;color:#e1e9f5}.ct-page-guide-footer{display:flex;justify-content:flex-end;align-items:center;margin-top:18px;color:#aebbd0;font-size:12px}@media(max-width:620px){.ct-page-guide-overlay{padding:12px!important}.ct-page-guide{padding:19px!important;max-height:88vh!important}.ct-page-guide-details{grid-template-columns:1fr}}";
    document.head.appendChild(style);
  }
  function showContextualPageGuide(user,pageId,contextRoot,hostRoot){
    if(!user||!pageId||!contextRoot||!contextRoot.isConnected)return;
    ensureContextualGuideStyles();
    document.querySelectorAll(".ct-page-guide-overlay[data-contextual-guide='true']").forEach(node=>node.remove());
    const role=String(user.role||"").toLowerCase();
    const menu=window.CleanTrackNavigation?.getMenu(user.role)||[];
    const page=menu.find(item=>item.id===pageId);
    const label=page?.label||String(pageId).replace(/[-_]/g," ").replace(/\b\w/g,c=>c.toUpperCase());

    const guide={
      home:[["Purpose","Your organisation's home is the starting point for its day-to-day activity.","Use it to get oriented before moving into a specific operational area.",["Review the organisation overview and key updates.","Use navigation to open the area you need.","Return here when you need the organisation-level starting point."]],["Using Home","Home is an overview; detailed changes are made in the dedicated pages.", "Open the relevant area when you need to take action.",["Open Dashboard or Analytics for deeper performance information.","Open Announcements to read organisation-wide updates.","Use only the actions available to your account."]]],
      dashboard:[["Purpose","The dashboard brings important organisation information together for a quick operational overview.","Use it to spot areas that need attention and decide where to investigate next.",["Scan summary metrics and status indicators.","Compare the displayed operational figures.","Open the relevant page for underlying records or actions."]],["Interpreting the dashboard","Treat dashboard figures as a starting point for investigation, not a substitute for the underlying records.", "Use filters and date ranges where shown.",["Change the reporting period when a date filter is available.","Select a chart, metric or linked action to inspect its source when supported.","Use Reports or Analytics for detailed review."]]],
      staff:[["Purpose","Staff is the organisation's people-administration area.","Administrators use it to review staff accounts and manage access and organisational details.",["Find a staff member using search or filters.","Open a staff record to review its details.","Use the record actions to make permitted account or status changes."]],["Managing staff","Check the staff record before changing access or status. Changes here affect the person's MECHNAR access.", "Use Teams and Invitations for team structure and onboarding.",["Create or update staff records using the page form.","Verify role/designation and team information before saving.","Use Invitations to manage pending invitations."]]],
      invitations:[["Purpose","Invitations manages the process of bringing people into your organisation's MECHNAR workspace.", "Use it to issue and monitor access invitations.",["Start an invitation using the create/invite control.","Enter the invitee's correct details and permitted role.","Send the invitation and review its status."]],["Managing invitations","Use row actions to review or manage an invitation according to its current status.", "Confirm recipient details before resending or revoking.",["Check pending, accepted or expired status where displayed.","Resend or revoke only when the corresponding action is available.","After acceptance, manage ongoing details from Staff."]]],
      teams:[["Purpose","Teams groups staff into working units so supervisors and administrators can coordinate people and responsibilities.", "Use it to manage team membership and structure.",["Open a team to review members and details.","Use create-team if your role permits it.","Add or remove members using the team controls."]],["Working with teams","Keep membership accurate so assignments, communication and reporting reflect the organisation structure.", "Check the selected team before making changes.",["Create or edit team details using the relevant form.","Review membership after saving.","Use Team Channel for communication, not to change team structure."]]],
      inventory:[["Purpose","Inventory tracks the organisation's supplies, equipment or other managed stock records.", "Use it to review and maintain stock information.",["Search or filter to find an inventory item.","Open an item to inspect its recorded details.","Use add, edit or stock actions to maintain the record."]],["Using inventory","Check item identity, quantity and location before recording a change.", "Only use transaction or adjustment controls shown for your role.",["Add a new item through the create-item form when permitted.","Update quantities or details using the relevant action.","Review low-stock or status indicators where available."]]],
      locations:[["Purpose","Locations defines the organisation's physical sites and facilities.", "Accurate location records provide the foundation for zones, assignments and operational reporting.",["Review the existing location list or map.","Create a location using the add-location action.","Open a location to review or update its details."]],["Managing locations","Create the site first, then organise its internal areas through Zones where available.", "Use clear, consistent names so staff can identify the correct place.",["Enter the location name and required address/details.","Save and verify it appears in the list or map.","Use edit or status actions only after confirming the correct record."]]],
      zones:[["Purpose","Zones divide a site into smaller operational areas such as floors, wings, departments or rooms.", "They help teams identify exactly where work needs to happen.",["Choose the parent location or site.","Create a zone with a clear name and relevant details.","Review the location-to-zone structure after saving."]],["Using zones","Keep the hierarchy consistent: a zone should belong to the correct parent location.", "Use zones when assigning work or reviewing site-level activity.",["Select the correct site before creating a zone.","Edit zone details when the physical layout changes.","Use the map or structure view where available."]]],
      operations:[["Purpose","Operations are the organisation's work assignments. They define what needs to be done, where it must happen, who is responsible and when it is due.", "Use Operations to create, organise, assign and monitor the work that keeps the organisation running.",["Start with Create Operation.","Enter a clear title and instructions describing the required outcome.","Choose the relevant site or zone, operation type, priority and schedule where provided."]],["Creating and assigning work","Complete the operation details before assigning it. Clear instructions and a correct location reduce confusion and rework.", "Assign it to the appropriate team or staff member using the available assignment controls.",["Set start/due dates and recurrence options shown.","Select the responsible team or staff member.","Save and verify it appears in the operations list or queue."]],["Types, progress and follow-up","The operation type identifies the kind of work being assigned. Use the types offered by the form.", "Monitor status and due dates; update or reassign work when circumstances change.",["Use filters to find work by status, priority, date, location or assignee where available.","Open an operation to review instructions and progress.","Use edit, status or reassignment actions only when permitted."]]],
      reviews:[["Purpose","The Review Queue is where submitted work or records await supervisory review.", "Use it to check a submission, make a decision and keep the review process moving.",["Open an item to inspect its details and evidence.","Compare the submission with the stated requirements.","Choose the appropriate review action available to your role."]],["Review decisions","Approve when the submission meets requirements. Reject or request resubmission when it does not, and give a clear reason.", "Base decisions on the submitted record.",["Read details and attachments before deciding.","Explain what is missing in the rejection/resubmission reason.","Check history to understand earlier decisions and updates."]]],
      analytics:[["Purpose","Analytics turns recorded organisation activity into measurable trends and comparisons.", "Use it to understand performance over time and identify where further investigation is needed.",["Choose the available reporting period or filters.","Review charts and metrics for patterns or unusual changes.","Compare related measures rather than relying on one number."]],["Interpreting results","Analytics reflects the records available to the organisation and the selected time range.", "Use Reports or underlying operational pages when you need individual records.",["Change filters to narrow the analysis.","Inspect metric definitions and date range before drawing conclusions.","Use available export or report actions when sharing results."]]],
      reports:[["Purpose","Reports presents operational information in a structured format for review, record-keeping and sharing.", "Use it when you need a focused view of activity rather than a live work queue.",["Choose the report category or type available.","Set the relevant date range and filters.","Generate or open the report."]],["Generating reports","Check the selected scope before exporting so the report reflects the correct site, team and period.", "Use PDF, spreadsheet or print actions where supported.",["Review totals and details before sharing.","Adjust filters and regenerate when the scope is incorrect.","Use Analytics for trend exploration and Reports for structured outputs."]]],
      announcements:[["Purpose","Announcements and Alerts communicate organisation information to the people who need to see it.", "Use this page to publish or review official updates and important notices.",["Open an announcement to read its full message and details.","Use create/publish if your role is allowed to issue announcements.","Select the intended audience and timing where provided."]],["Publishing and responding","Keep announcements clear, relevant and directed to the correct audience.", "Urgent operational issues should use the incident or urgent-alert workflow where applicable.",["Check the message before publishing.","Review active and past announcements using filters.","Use read/unread or acknowledgement controls when present."]]],
      audit:[["Purpose","The Audit Trail records relevant activity so authorised users can review what happened and when.", "Use it for traceability and accountability, not routine operational changes.",["Set available date, user or activity filters.","Review matching entries and timestamps.","Open an entry where details are available."]],["Investigating activity","Narrow the search before reviewing a large history. Confirm actor, action and affected record together.", "Audit entries are historical records; use the relevant management page to make a permitted correction.",["Filter by person or event when available.","Compare timestamps to establish event sequence.","Export or retain records using available controls, if provided."]]],
      settings:[["Purpose","Settings contains personal or account-level preferences available to the signed-in user.", "Use it to adjust how MECHNAR behaves for your account.",["Open the relevant settings section.","Change the required preference or account option.","Save the change if the page provides a save action."]],["Using settings safely","Review each setting before changing it. Organisation-wide controls live in Organization Settings.",["Check notification and privacy preferences where available.","Use account/security controls for credential-related actions.","Contact an administrator if a permission prevents a change."]]],
      "org-settings":[["Purpose","Organization Settings manages organisation-wide configuration rather than an individual user's preferences.", "Changes here may affect multiple people, so verify the intended organisation and setting before saving.",["Open the relevant configuration section.","Review current organisation details or policy values.","Edit only the fields that need to change and save."]],["Managing configuration","Use this page for organisation identity and shared settings; use personal Settings for individual preferences.",["Confirm the effect of a setting before applying it.","Check that saved values display correctly.","Review related access or workflow settings after significant changes."]]],
      billing:[["Purpose","Billing presents the organisation's subscription and payment information.", "Use it to review the current plan, billing status and available account actions.",["Review the displayed plan and billing status.","Check renewal or payment details shown.","Use the available billing action to manage the subscription."]],["Billing checks","Confirm the organisation account and billing period before making a change.",["Review invoices or transaction records where available.","Follow the on-screen payment flow for plan changes.","Contact the account administrator if a billing action is unavailable."]]],
      meetings:[["Purpose","Meetings helps coordinate live discussions between the roles and people supported by the meeting workflow.", "Use it to schedule, join or manage a meeting from the relevant workspace.",["Open Schedule/Create Meeting.","Enter the meeting topic, date and time.","Choose permitted participants and create the meeting."]],["Joining and managing","Check the time and participant list before sending or joining a meeting.",["Use Join when the meeting is ready.","Review details before editing or cancelling.","Use cancellation or update actions to keep participants informed."]]],
      inspections:[["Purpose","Inspections and Quality checks whether work, spaces or service standards meet organisation requirements.", "Available actions depend on whether you are an administrator, supervisor or authorised team leader.",["Open the relevant inspection or quality view.","Select a template or scheduled inspection where available.","Complete the inspection against its criteria and submit."]],["Reviewing results","Use findings and recorded outcomes to identify issues that need follow-up.", "Supervisors review team-leader submissions; administrators review escalated or organisation-level information.",["Check inspection status and submitted answers.","Record or review corrective actions where provided.","Use quality reports or history to track patterns."]]],
      workspace:[["Purpose","My Workspace is the supervisor's operational command area. It brings together information and actions needed to coordinate daily work.",["Review the workspace summary and recent activity.","Use operational sections to move into assignments, people, incidents and quality.","Open a work item or section to take the next action."]],["Daily workflow","Start by identifying urgent, overdue or unassigned work. Then check staffing and site conditions before coordinating priorities.",["Review the work queue and status indicators.","Check recent activity and open history for older events.","Use the relevant page for detailed assignment, review or reporting actions."]]],
      personnel:[["Purpose","Personnel is the supervisor's staff workspace for reviewing people, coordinating with the team and accessing individual staff information.",["Find a staff member using search or filters.","Open a person's profile to review their information.","Use profile or personnel actions to access available staff workflows."]],["Working with the team","Use the personnel workspace to understand who is available and how the team is organised.",["Open the team communication area to chat with the team where available.","Review staff details before an assignment or follow-up.","Use the relevant management action shown on the profile; permissions vary by role."]]],
      incidents:[["Purpose","Incidents and Issues captures operational problems, safety concerns, damage and other events requiring attention.",["Open a reported incident to review its description and evidence.","Check severity, location, reporter and current status.","Use the available action to acknowledge, assign, escalate or resolve it."]],["Managing incidents","Keep the incident record current as it moves from reporting through review and resolution.",["Use urgent alerts for issues requiring immediate attention.","Add clear updates and evidence where the workflow permits.","Review history and recurring patterns before closing or escalating."]]],
      handovers:[["Purpose","Shift Handover passes important operational information from one shift or team to the next.", "Use it to prevent unfinished work, risks and key updates from being lost.",["Review incoming or outgoing handover entries.","Record outstanding work, incidents and important instructions.","Confirm the relevant shift or team before submitting."]],["Completing a handover","Write concise, actionable notes and identify who needs to follow up.",["State what remains incomplete and its current status.","Highlight urgent issues and relevant locations.","Review the submitted handover so the next shift can act."]]],
      sites:[["Purpose","Sites and Zones gives supervisors a structured view of the organisation's physical operating areas.", "Use it to locate the correct site or zone when coordinating work.",["Choose a site to inspect its details.","Open a zone to review the area within that site.","Use the map or structure view where available."]],["Using site information","Confirm the site and zone before assigning or investigating an operational issue.",["Use search or filters to locate a place.","Review the parent site and zone relationship.","Report incorrect location details through the permitted workflow."]]],
      "team-channel":[["Purpose","Team Channel is the shared communication space for team-related updates and discussion.",["Open the channel for the relevant team or conversation.","Read recent messages before posting.","Write a clear message and send it using the channel controls."]],["Communicating effectively","Keep messages relevant to the team's work and avoid sharing information with the wrong audience.",["Use replies or conversation threads where available.","Share operational changes promptly with the relevant team.","Use Incidents or Urgent Alerts for formal issue reporting, not ordinary chat."]]],
      performance:[["Purpose","Performance Arena is the dedicated performance workspace for reviewing and working with performance information available to your role.",["Open the relevant performance area or dataset.","Use workspace controls to select the analysis you need.","Review displayed results before drawing conclusions."]],["Using the arena","Work through available controls in the order presented. Some options depend on available data or permissions.",["Select required filters or analysis inputs.","Run or refresh analysis using its action button.","Use result and history views where available to compare work over time."]]],
      "performance-analysis":[["Purpose","Performance Analysis presents measured results and trends to help supervisors understand how work is progressing.",["Choose the relevant period or filters.","Review performance indicators and comparisons.","Open supporting records when you need to understand a result."]],["Interpreting performance","Use underlying work records and the selected date range to interpret each metric.",["Compare like-for-like periods and teams.","Look for repeated patterns rather than reacting to one result.","Use Reports for structured output and Operations for corrective action."]]],
      "my-desk":[["Purpose","My Desk is the staff member's personal starting point for assigned work, updates and information requiring attention.",["Review the items and updates shown on the desk.","Open an assigned item to read its instructions.","Use the relevant action to continue or update your work."]],["Daily use","Check your desk when starting a shift and revisit it when new work or updates arrive.",["Prioritise urgent or due items.","Use My Work for the full assignment workflow.","Check Announcements and Meetings for team updates."]]],
      "my-tasks":[["Purpose","My Work lists the operations assigned to you.", "Use it to understand what needs to be completed, where and when it is due.",["Open an assignment and read its full instructions.","Confirm the location and due date before starting.","Use available status or completion controls as you progress."]],["Completing assigned work","Update the assignment through its provided workflow so the organisation has an accurate record.",["Follow the instructions and required steps.","Add evidence or notes when requested.","Submit or mark complete only when the work is finished."]]],
      "my-history":[["Purpose","Work History lets you revisit assignments that have already been completed or otherwise recorded.",["Search or filter the history list.","Open an entry to review its details and recorded outcome.","Use date or status filters to narrow older records."]],["Reviewing past work","History is a reference record; it does not replace the active My Work queue.",["Check recorded completion details.","Use the entry information to clarify past work.","Raise a correction through your supervisor if a record appears inaccurate."]]],
      "incident-reports":[["Purpose","Incidents and Issues lets staff report problems they encounter during work so the responsible supervisor can review them.",["Start a new incident report.","Describe what happened, where and when.","Add evidence or details requested by the form and submit."]],["Submitting a useful report","Be factual and specific. A clear report helps the supervisor assess urgency and decide what action is needed.",["Choose the closest matching incident category.","State the location and immediate impact.","Use urgent reporting controls when the situation requires immediate attention."]]],
      skills:[["Purpose","My Skills shows the skills information associated with your staff profile.",["Review the skills and status shown on the page.","Open a skill entry to see its details where available.","Use the available update or request action if your account is permitted."]],["Keeping skills current","Accurate skill information helps supervisors understand capability and training needs.",["Check that listed skills are relevant and current.","Follow any verification or approval process shown.","Ask your supervisor about corrections if direct editing is unavailable."]]]
    };

    let slides=guide[pageId]||[["Purpose","This page provides the "+label.toLowerCase()+" functions available to your role.","Use it to complete the workflow associated with this area.",["Review the information shown on the page.","Open the relevant record or section before taking action.","Use the controls provided for your account."]],["Using this page","Work through the available actions and verify the result after saving or submitting.",["Use search and filters to find the correct record where available.","Open a record to review details before changing it.","If an action is unavailable, your role may not have permission."]]];
    // Older guide entries used [heading, paragraph, bullets], while newer
    // entries use [heading, paragraph, supporting paragraph, bullets].
    // Normalize both formats before rendering so a missing bullets array
    // can never crash the entire guide.
    if(!Array.isArray(slides)||!slides.length)slides=[["Page overview","Use the controls on this page to complete the workflow available to your role.",["Review the page information.","Open the relevant record.","Use the available actions and confirm the result."]]];
    slides=slides.map((item,index)=>{
      const data=Array.isArray(item)?item:[];
      const bullets=Array.isArray(data[3])?data[3]:(Array.isArray(data[2])?data[2]:[]);
      return [
        String(data[0]||"Guide section "+(index+1)),
        String(data[1]||"Follow the instructions on this page to complete the relevant workflow."),
        typeof data[2]==="string"?data[2]:"",
        bullets.length?bullets.map(value=>String(value)):[
          "Review the information and controls available in this section.",
          "Open the relevant record before making changes.",
          "Confirm the result after completing an action."
        ]
      ];
    });
    if(pageId==="operations"&&(role==="employee"||role==="staff"))slides=[["Purpose","Operations shown to staff are the work assignments allocated to you or your team.","Use this page to understand the work, its location and its expected completion.",["Open an assigned operation to read its instructions.","Check due date, priority and location.","Use available progress or completion controls."]],["Working through assignments","Complete work according to its instructions and keep the recorded status accurate.",["Follow listed steps and requirements.","Add notes or evidence when requested.","Submit completion only after the work is finished."]]];
    if(pageId==="inspections"&&(role==="staff"||role==="employee"))slides=[["Purpose","This inspection area is available to staff who have Team Leader access.","Use it to complete assigned quality inspections and submit results to your supervisor.",["Open the inspection assigned or scheduled for you.","Review the template and each inspection criterion.","Record findings and submit the inspection."]],["Submitting an inspection","Be specific when recording a failed check or quality concern so the supervisor can follow up.",["Complete each required criterion.","Add notes where a result needs explanation.","Submit the completed inspection for supervisor review."]]];

    const overlay=document.createElement("div");overlay.className="ct-page-guide-overlay";overlay.dataset.contextualGuide="true";overlay.setAttribute("role","presentation");
    const dialog=document.createElement("section");dialog.className="ct-page-guide";dialog.setAttribute("role","dialog");dialog.setAttribute("aria-modal","true");dialog.setAttribute("aria-label",label+" guide");
    const header=document.createElement("div");header.className="ct-page-guide-top";
    const titleWrap=document.createElement("div");const kicker=document.createElement("span");kicker.className="ct-page-guide-kicker";kicker.textContent="MECHNAR · PAGE GUIDE";
    const title=document.createElement("h2");title.textContent=label+" Guide";const intro=document.createElement("p");intro.className="ct-page-guide-description";intro.textContent="A practical walkthrough of this page and how to use its features.";
    titleWrap.append(kicker,title,intro);const close=document.createElement("button");close.type="button";close.className="ct-page-guide-close";close.textContent="×";close.setAttribute("aria-label","Close guide");header.append(titleWrap,close);
    const viewport=document.createElement("div");viewport.className="ct-guide-slide-viewport";const track=document.createElement("div");track.className="ct-guide-slide-track";let slideIndex=0;
    slides.forEach((data,n)=>{const slide=document.createElement("article");slide.className="ct-guide-slide";slide.setAttribute("aria-label","Slide "+(n+1));const h=document.createElement("h3");h.textContent=data[0];const p=document.createElement("p");p.className="ct-guide-slide-copy";p.textContent=data[1];const extra=document.createElement("p");extra.className="ct-guide-slide-extra";extra.textContent=data[2]||"";extra.hidden=!data[2];const list=document.createElement("ul");list.className="ct-guide-bullet-list";(Array.isArray(data[3])?data[3]:[]).forEach(item=>{const li=document.createElement("li");li.textContent=item;list.append(li);});slide.append(h,p);if(data[2])slide.append(extra);slide.append(list);track.append(slide);});
    viewport.append(track);const footer=document.createElement("div");footer.className="ct-guide-slide-footer";const prev=document.createElement("button");prev.type="button";prev.className="ct-guide-nav ct-guide-prev";prev.textContent="← Previous";
    const progress=document.createElement("div");progress.className="ct-guide-progress";const count=document.createElement("span");count.className="ct-guide-slide-count";const dots=document.createElement("div");dots.className="ct-guide-dots";slides.forEach(()=>{const dot=document.createElement("span");dot.className="ct-guide-dot";dots.append(dot);});progress.append(count,dots);
    const next=document.createElement("button");next.type="button";next.className="ct-guide-nav ct-guide-next";next.textContent="Next →";footer.append(prev,progress,next);dialog.append(header,viewport,footer);overlay.append(dialog);

    const styleId="ct-page-guide-slides-style";if(!document.getElementById(styleId)){const style=document.createElement("style");style.id=styleId;style.textContent=".ct-guide-slide-viewport{width:100%;overflow:hidden;margin-top:22px;touch-action:pan-y}.ct-guide-slide-track{display:flex;width:100%;transition:transform .34s cubic-bezier(.2,.75,.25,1);will-change:transform}.ct-guide-slide{flex:0 0 100%;width:100%;min-width:0;box-sizing:border-box;padding:2px 3px 10px}.ct-guide-slide h3{margin:0 0 13px;font-size:16px;color:#cbb8ed}.ct-guide-slide-copy,.ct-guide-slide-extra{font-size:13px;line-height:1.7;margin:0 0 10px;color:#e5ebf5}.ct-guide-bullet-list{margin:12px 0 0;padding-left:21px;display:grid;gap:10px}.ct-guide-bullet-list li{font-size:13px;line-height:1.6;padding-left:3px;color:#d5deec}.ct-guide-slide-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:15px;padding-top:14px;border-top:1px solid rgba(145,169,202,.2)}.ct-guide-nav{padding:9px 13px;border:1px solid rgba(180,195,220,.28);border-radius:8px;background:rgba(255,255,255,.04);color:#edf3fc;font:inherit;font-size:12px;cursor:pointer}.ct-guide-nav:disabled{opacity:.3;cursor:default}.ct-guide-next{background:#f1eff5;color:#17131d;border-color:#f1eff5;font-weight:700}.ct-guide-progress{display:flex;flex-direction:column;align-items:center;gap:7px}.ct-guide-slide-count{font-size:11px;color:#aebbd0}.ct-guide-dots{display:flex;gap:6px}.ct-guide-dot{width:6px;height:6px;border-radius:50%;background:rgba(190,175,220,.3)}.ct-guide-dot.active{width:17px;border-radius:6px;background:#b49ade}@media(max-width:620px){.ct-guide-slide-footer{gap:6px}.ct-guide-nav{padding:8px 9px;font-size:11px}.ct-guide-slide-copy,.ct-guide-slide-extra,.ct-guide-bullet-list li{font-size:12px}}";document.head.appendChild(style);}
    const pageContent=document.getElementById("page-content");const host=hostRoot&&hostRoot.isConnected?hostRoot:(contextRoot.isConnected?contextRoot:pageContent);if(!host)return;
    const isMainWorkspace=host===pageContent;const previousHostPosition=host.style.position;if(!isMainWorkspace&&window.getComputedStyle(host).position==="static")host.style.position="relative";
    overlay.style.cssText=isMainWorkspace?"position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483005!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:24px!important;background:rgba(2,7,15,.78)!important;backdrop-filter:blur(5px)!important;box-sizing:border-box!important;":"position:absolute!important;inset:0!important;z-index:2147483005!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:24px!important;background:rgba(2,7,15,.78)!important;backdrop-filter:blur(5px)!important;box-sizing:border-box!important;";
    const previousOverflow=document.body.style.overflow;let touchStartX=null;
    const updateSlide=(direction)=>{slideIndex=Math.max(0,Math.min(slides.length-1,slideIndex+direction));track.style.transform="translateX(-"+(slideIndex*100)+"%)";count.textContent=(slideIndex+1)+" / "+slides.length;prev.disabled=slideIndex===0;next.disabled=slideIndex===slides.length-1;next.textContent=slideIndex===slides.length-1?"Finish":"Next →";dots.querySelectorAll(".ct-guide-dot").forEach((dot,n)=>dot.classList.toggle("active",n===slideIndex));};
    const onKeydown=event=>{if(event.key==="Escape"){event.preventDefault();restoreGuide();}else if(event.key==="ArrowRight"){event.preventDefault();updateSlide(1);}else if(event.key==="ArrowLeft"){event.preventDefault();updateSlide(-1);}};
    const restoreGuide=()=>{if(!overlay.isConnected)return;overlay.remove();document.body.style.overflow=previousOverflow;if(!isMainWorkspace&&host.isConnected&&host.style.position==="relative"&&previousHostPosition!=="relative")host.style.position=previousHostPosition;document.removeEventListener("keydown",onKeydown,true);};
    prev.addEventListener("click",()=>updateSlide(-1));next.addEventListener("click",()=>{if(slideIndex===slides.length-1)restoreGuide();else updateSlide(1);});close.addEventListener("click",restoreGuide);overlay.addEventListener("click",event=>{if(event.target===overlay)restoreGuide();});
    viewport.addEventListener("touchstart",event=>{touchStartX=event.changedTouches[0]?.clientX??null;},{passive:true});viewport.addEventListener("touchend",event=>{if(touchStartX===null)return;const delta=(event.changedTouches[0]?.clientX??touchStartX)-touchStartX;if(Math.abs(delta)>45)updateSlide(delta<0?1:-1);touchStartX=null;},{passive:true});
    (isMainWorkspace?document.body:host).append(overlay);document.body.style.overflow="hidden";document.addEventListener("keydown",onKeydown,true);updateSlide(0);close.focus();
  }
  // Setup guidance is opt-in and contextual. Never force the tour into the
  // role's default workspace during login or first-run onboarding.
  function maybeShowFirstSetup(user){ return false; }
  // Guide controls are bound directly to their actual button elements.
  // This is essential for independent full-screen workspaces such as Personnel:
  // those controls are outside #page-content and must open inside their own panel.
  const pageGuideBoundButtons = new WeakSet();
  function openMechnarPageGuide(button){
    if(!button||!button.isConnected)return false;
    const pageId=button.dataset.mechnarGuidePage;
    if(!pageId)return false;
    const root=button.closest("#mechnar-personnel-overlay,#mechnar-performance-arena-overlay,.ct-team-fullscreen-shell");
    const pageContent=button.closest("#page-content")||document.getElementById("page-content");
    const hostRoot=root||pageContent;
    const contextRoot=root
      ?(root.querySelector(".mn-personnel-content,.pa-fullscreen-content,.ct-team-fullscreen-pagebody")||root)
      :(pageContent?.querySelector("[data-page-root],.mt-page,.mt-page-content,.page-view,.page-content-inner")||pageContent);
    const currentUser=auth&&typeof auth.getCurrentUser==="function"?auth.getCurrentUser():null;
    if(!hostRoot||!hostRoot.isConnected||!contextRoot||!contextRoot.isConnected)return false;
    try{
      showContextualPageGuide(currentUser||{role:"supervisor"},pageId,contextRoot,hostRoot);
      return true;
    }catch(error){
      console.error("MECHNAR page guide click failed:",error);
      return false;
    }
  }
  window.MechnarPageGuide = Object.freeze({
    attach: function(button,pageId){
      if(!button||!pageId)return false;
      const labels={personnel:"Personnel",teams:"Teams",performance:"Performance",workspace:"Workspace"};
      const user=auth.getCurrentUser();
      const pages=window.CleanTrackNavigation?.getMenu(user?.role)||[];
      const pageLabel=pages.find(item=>item.id===pageId)?.label||labels[pageId]||String(pageId).replace(/[-_]/g," ").replace(/\\b\\w/g,c=>c.toUpperCase());
      button.type="button";
      button.textContent="Guide";
      button.setAttribute("aria-label",pageLabel+" guide");
      button.dataset.mechnarGuidePage=pageId;
      Object.assign(button.style,{minHeight:"32px",padding:"5px 13px",border:"1px solid rgba(145,169,202,.42)",borderRadius:"7px",background:"#142b46",color:"#edf3fc",font:"600 12px inherit",cursor:"pointer",whiteSpace:"nowrap"});
      // Attach once to this concrete DOM node. If a renderer clones or
      // replaces it, attach() is called on the new node and binds that node too.
      if(!pageGuideBoundButtons.has(button)){
        button.addEventListener("click",function(event){
          event.preventDefault();
          event.stopPropagation();
          openMechnarPageGuide(button);
        });
        pageGuideBoundButtons.add(button);
      }
      button.dataset.mechnarGuideBound="true";
      return true;
    }
  });
  // Global delegated fallback is intentional: several MECHNAR workspaces
  // render their own Guide controls, and some replace toolbar DOM after load.
  // A document capture listener survives those re-renders and handles buttons
  // even when a module forgot to call attach() on its newly-created element.
  if(!window.__MECHNAR_GUIDE_CAPTURE_V4__){
    window.__MECHNAR_GUIDE_CAPTURE_V4__=true;
    document.addEventListener("click",function(event){
      const target=event.target;
      const button=target&&typeof target.closest==="function"
        ?target.closest("button,a,[role='button'],.ct-page-setup-trigger")
        :null;
      if(!button)return;
      // The top-right Page Launcher Guide has its own workspace-level handler.
      // Do not let the generic page-guide capture listener steal it and route
      // the user through navigation (which previously bounced back to Home).
      if(button.dataset.mechnarGuideUtility === "true")return;
      const label=String(button.getAttribute("aria-label")||button.textContent||"").trim();
      const marked=button.matches("[data-mechnar-guide-page],.mn-personnel-guide,.ct-team-fullscreen-guide,.ct-page-setup-trigger button")||
        /(^|\\s)guide($|\\s)/i.test(label);
      if(!marked)return;
      const root=button.closest("#mechnar-personnel-overlay,#mechnar-performance-arena-overlay,.ct-team-fullscreen-shell");
      const pageContent=button.closest("#page-content")||document.getElementById("page-content");
      let pageId=button.dataset.mechnarGuidePage||button.closest("[data-guide-page]")?.dataset.guidePage;
      if(!pageId){
        if(root?.id==="mechnar-personnel-overlay"||button.classList.contains("mn-personnel-guide"))pageId="personnel";
        else if(root?.id==="mechnar-performance-arena-overlay")pageId="performance";
        else if(root?.classList.contains("ct-team-fullscreen-shell")||button.classList.contains("ct-team-fullscreen-guide"))pageId="teams";
        else pageId=state.currentPage||navigation.getActivePage?.();
      }
      if(!pageId)return;
      // The page guide owns this click; prevent competing menu actions.
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      const hostRoot=root||pageContent;
      const contextRoot=root
        ?(root.querySelector(".mn-personnel-content,.pa-fullscreen-content,.ct-team-fullscreen-pagebody,[data-page-root],.page-content-inner")||root)
        :(pageContent?.querySelector("[data-page-root],.mt-page,.mt-page-content,.page-view,.page-content-inner")||pageContent);
      const user=auth.getCurrentUser?.()||{role:"supervisor"};
      if(!hostRoot||!contextRoot||!hostRoot.isConnected||!contextRoot.isConnected){
        console.error("MECHNAR guide: could not resolve the page container",{pageId,button});
        return;
      }
      try{
        showContextualPageGuide(user,pageId,contextRoot,hostRoot);
      }catch(error){
        console.error("MECHNAR guide failed to open:",error);
      }
    },true);
  }

  // Route-level text Guide controls are disabled. The persistent ? utility
  // beside Settings remains the only navigation-level Guide entry point.
  // Remove stale controls from cached page DOM without installing observers.
  function removeStaleRouteGuideButtons(){
    document.querySelectorAll(".ct-page-setup-trigger").forEach(node=>node.remove());
  }
  // The Workspace guide is mounted by renderPage after the real page DOM is ready.
  window.CleanTrackSetupGuide = Object.freeze({ open: function(container){ const user=auth.getCurrentUser(); if(!user)return; const target=container&&container.isConnected?container:document.querySelector("#mechnar-settings-overlay .ct-settings-panel[data-settings-panel=\"setup\"]"); const settingsRoot=target&&target.closest("#mechnar-settings-overlay"); showSetupGuide(user,0,settingsRoot||null); } });
  // Never leave credentials in the address bar, browser history, or copied URLs.
  // Older login links may contain email/password/remember query parameters.
  (function stripCredentialQueryParameters() {
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.has("password")) return;
      ["password", "email", "remember"].forEach(key => url.searchParams.delete(key));
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    } catch (error) {
      console.warn("MECHNAR could not sanitize credential query parameters:", error);
    }
  })();

  function showUnauthenticatedLayout() {
    // Launcher utilities must never appear on login, registration, or recovery screens.
    document.querySelectorAll(".ct-page-launcher-utilities").forEach(node => node.remove());
    // Do not let a late startup callback return an authenticated user to auth.
    const signedInUser = auth.getCurrentUser && auth.getCurrentUser();
    if (signedInUser) {
      showAuthenticatedLayout(signedInUser);
      return;
    }
    setVisible(getElement("workspace-view"), false);
    setVisible(getElement("auth-view"), true);
    const params = new URLSearchParams(window.location.search);
    const joiningFromLink = params.has("invite") || params.has("join");
    setVisible(getElement("login-view"), !joiningFromLink);
    setVisible(getElement("register-view"), joiningFromLink);
    setVisible(getElement("forgot-password-view"), false);
    updateFooterGuide(null);
  }


  function formatRole(role) {
    const labels = {
      admin: "Administrator",
      supervisor: "Supervisor",
      employee: "Employee"
    };

    return labels[String(role || "").toLowerCase()] || "User";
  }

  function updateFooterGuide(user) {
    const guide = getElement("footer-role-guide");
    if (!guide) return;

    const role = String(user?.role || "").toLowerCase();
    const labels = {
      admin: "MECHNAR Admin Guide",
      supervisor: "MECHNAR Supervisor Guide",
      employee: "MECHNAR Staff Guide"
    };
    guide.textContent = labels[role] || "MECHNAR Getting Started Guide";
    guide.dataset.guideRole = role || "guest";
  }

  function openFooterHelp(action) {
    const dialog = getElement("app-modal");
    const titleElement = getElement("modal-title");
    const content = getElement("modal-content");
    if (!dialog || !titleElement || !content) return;

    const user = auth.getCurrentUser();
    const role = String(user?.role || "").toLowerCase();
    const roleTitle = {
      admin: "MECHNAR Admin Guide",
      supervisor: "MECHNAR Supervisor Guide",
      employee: "MECHNAR Staff Guide"
    }[role] || "Getting Started Guide";

    content.replaceChildren();

    if (action === "center") {
      titleElement.textContent = "MECHNAR Help Center";
      const roleIntro = {
        admin: "Administrator support: organisation configuration, access control, operational oversight and reporting.",
        supervisor: "Supervisor support: team coordination, personnel, assigned operations, reviews, incidents and quality follow-up.",
        employee: "Staff support: assigned operations, work instructions, completion records, incidents and workplace updates.",
        guest: "MECHNAR account access, registration and organisation onboarding."
      }[role] || "MECHNAR account access and product guidance.";
      content.innerHTML = `
        <div class="ct-help-dialog">
          <p class="ct-help-lead">MECHNAR Help Center</p>
          <p>${roleIntro}</p>
          <section class="ct-help-topic">
            <h3>Find your workspace</h3>
            <p>Use the navigation to open the MECHNAR modules enabled for your account. On smaller screens, use the menu button to open navigation.</p>
          </section>
          <section class="ct-help-topic">
            <h3>Roles and permissions</h3>
            <p>MECHNAR displays features according to your assigned role and organisation permissions. Ask your organisation administrator if you need access to a module.</p>
          </section>
          <section class="ct-help-topic">
            <h3>Operational records</h3>
            <p>Use the relevant MECHNAR module to review operations, records, submissions or incidents. Check the details and status after completing an action.</p>
          </section>
          <div class="ct-help-dialog-actions">
            <button type="button" class="ct-help-action-button" data-help-open="guide">Open ${roleTitle}</button>
            <button type="button" class="ct-help-secondary-button" data-help-open="contact">Contact MECHNAR Support</button>
          </div>
        </div>`;
    } else if (action === "guide") {
      titleElement.textContent = roleTitle;
      const guideContent = {
        admin: `
          <p class="ct-help-lead">Administrator guide · Configure the organisation and govern its MECHNAR operations.</p>
          <ol>
            <li><strong>Establish the organisation.</strong> Review organisation settings, locations and zones so operational records use the correct structure.</li>
            <li><strong>Control access.</strong> Manage staff accounts, invitations, teams and role/designation permissions. Verify access before approving changes.</li>
            <li><strong>Plan and govern operations.</strong> Create operational work, set ownership and timing, and monitor execution across the organisation.</li>
            <li><strong>Review accountability.</strong> Inspect submitted records and review decisions; follow up on overdue work, incidents and unresolved exceptions.</li>
            <li><strong>Measure performance.</strong> Use Analytics, Reports and the audit trail to understand trends, investigate results and retain an accountable record.</li>
            <li><strong>Coordinate organisation-wide activity.</strong> Use announcements and administrator meetings to communicate decisions and changes to supervisors.</li>
          </ol>
          <p class="ct-help-note">Use administrator-level actions only when authorised. MECHNAR permissions and organisation boundaries govern access to records and actions.</p>`,
        supervisor: `
          <p class="ct-help-lead">Supervisor guide · Turn the organisation's operational plan into coordinated team execution.</p>
          <ol>
            <li><strong>Start at your Workspace.</strong> Review current operational activity, alerts and items requiring follow-up before assigning attention.</li>
            <li><strong>Coordinate personnel.</strong> Open Personnel to review the staff relevant to your supervision, understand assignments and identify coverage gaps.</li>
            <li><strong>Manage operations.</strong> Use Operations Management and the work queue to review schedules, assign or reassign work where permitted, and track due dates and progress.</li>
            <li><strong>Review submitted work.</strong> Open the Review Queue, inspect the submitted details and evidence, then approve, reject or request resubmission using the available review actions.</li>
            <li><strong>Handle incidents and quality.</strong> Monitor Incidents and urgent alerts, follow the incident lifecycle, and use Inspections and Quality workflows to identify and escalate problems.</li>
            <li><strong>Keep the team informed.</strong> Use Team Channel, Meetings and handover tools for operational coordination. Escalate organisation-level issues or requests to the Admin.</li>
            <li><strong>Track outcomes.</strong> Use performance views and reports available to your role to identify recurring delays, workload issues and areas needing corrective action.</li>
          </ol>`,
        employee: `
          <p class="ct-help-lead">Staff guide · Understand your assigned work, complete it correctly and keep your records accurate.</p>
          <ol>
            <li><strong>Begin at My Desk.</strong> Check your current assignments, notices and items that need your attention at the start of your shift.</li>
            <li><strong>Open My Work.</strong> Select an assigned operation and read its instructions, location, due date and any requirements before starting.</li>
            <li><strong>Update work status accurately.</strong> Use the available start, progress and completion actions at the correct stage. Do not mark work complete before it is finished.</li>
            <li><strong>Submit required details.</strong> Add notes or evidence when the operation asks for them, then check the recorded status or confirmation.</li>
            <li><strong>Report problems promptly.</strong> Use Incident Reports for workplace issues and provide clear details about what happened and where. Use urgent reporting options when immediate attention is needed.</li>
            <li><strong>Stay informed.</strong> Check Announcements and Meetings for organisation updates, and use Work History to review previously recorded assignments.</li>
            <li><strong>Ask your supervisor.</strong> Raise unclear instructions, blocked work, incorrect assignments or access problems with your supervisor rather than changing records outside your permissions.</li>
          </ol>`,
        guest: `
          <p class="ct-help-lead">MECHNAR account guide · Sign in and connect to your organisation.</p>
          <ol>
            <li>Sign in using the account registered for MECHNAR, or complete registration if enabled.</li>
            <li>Select the role and organisation details provided by your organisation.</li>
            <li>Submit an organisation join request when required and wait for an authorised administrator to approve it.</li>
            <li>After access is granted, use the navigation and role-specific guide to learn your available modules.</li>
            <li>For organisation access or membership issues, contact your organisation administrator.</li>
          </ol>`
      };
      content.innerHTML = `<div class="ct-help-dialog">${guideContent[role] || guideContent.guest}<div class="ct-help-dialog-actions"><button type="button" class="ct-help-secondary-button" data-help-open="center">Help Center</button><button type="button" class="ct-help-secondary-button" data-help-open="contact">Contact MECHNAR Support</button></div></div>`;
    } else if (action === "contact") {
      titleElement.textContent = "Contact MECHNAR Support";
      const replyEmail = user?.email || "";
      const accountName = user?.name || "";
      const org = user?.organization_name || user?.organizationName || user?.organization?.name || (typeof user?.organization === "string" ? user.organization : "");
      const activePage = window.CleanTrackNavigation?.getActivePage?.() || "Not available";
      const roleLabel = {admin:"Admin",supervisor:"Supervisor",employee:"Staff"}[role] || "Guest";
      content.innerHTML = `
        <div class="ct-help-dialog">
          <p class="ct-help-lead">MECHNAR Product Support</p>
          <p>Describe the issue you are experiencing in MECHNAR. Your account role, organisation and current module will be included to help support staff understand the context.</p>
          <p class="ct-help-note">The MECHNAR support destination has not yet been configured. This form prepares a support email draft; it does not send a request automatically. Contact your organisation administrator for immediate organisation-specific assistance.</p>
          <form id="ct-support-form" class="ct-support-form">
            <label for="ct-support-name">Your name</label>
            <input id="ct-support-name" name="name" type="text" autocomplete="name" required>
            <label for="ct-support-email">Reply-to email</label>
            <input id="ct-support-email" name="email" type="email" autocomplete="email" required>
            <label for="ct-support-subject">Subject</label>
            <input id="ct-support-subject" name="subject" type="text" maxlength="120" value="MECHNAR support request" required>
            <label for="ct-support-message">Describe your MECHNAR issue</label>
            <textarea id="ct-support-message" name="message" rows="4" maxlength="3000" required placeholder="What happened? Which MECHNAR page or action were you using?"></textarea>
            <div class="ct-help-dialog-actions">
              <button type="submit" class="ct-help-action-button">Prepare support email</button>
              <button type="button" class="ct-help-secondary-button" data-help-open="center">Help Center</button>
            </div>
          </form>
        </div>`;
      const nameInput = content.querySelector("#ct-support-name");
      const emailInput = content.querySelector("#ct-support-email");
      if (nameInput) nameInput.value = accountName;
      if (emailInput) emailInput.value = replyEmail;
      const supportForm = content.querySelector("#ct-support-form");
      if (supportForm) {
        supportForm.addEventListener("submit", function (event) {
          event.preventDefault();
          const formData = new FormData(supportForm);
          const body = [
            "Product: MECHNAR",
            "Name: " + String(formData.get("name") || ""),
            "Reply-to email: " + String(formData.get("email") || ""),
            "Role: " + roleLabel,
            "Organization: " + (typeof org === "string" && org ? org : "Not available"),
            "MECHNAR module: " + activePage,
            "",
            "Issue:",
            String(formData.get("message") || "")
          ].join("\n");
          const subject = String(formData.get("subject") || "MECHNAR support request");
          const mailto = "mailto:?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
          window.location.href = mailto;
        });
      }
    } else {
      return;
    }

    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  let mechnarLegalOverlay = null;
  function closeMechnarLegal() {
    if (mechnarLegalOverlay) mechnarLegalOverlay.remove();
    mechnarLegalOverlay = null;
  }
  function openMechnarLegal(url, title) {
    if (mechnarLegalOverlay) mechnarLegalOverlay.remove();
    const overlay = document.createElement("section");
    overlay.id = "mechnar-legal-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", title);
    overlay.style.cssText = "position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;min-width:0!important;min-height:0!important;z-index:2147483600!important;box-sizing:border-box;padding:24px;display:grid;place-items:center;background:rgba(3,7,18,.78);color:var(--text,#f4f1fa);overflow:hidden;";
    overlay.innerHTML = '<section style="width:min(920px,calc(100vw - 48px));height:min(820px,calc(100vh - 48px));height:min(820px,calc(100dvh - 48px));min-height:0;display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--border,rgba(255,255,255,.18));border-radius:18px;background:var(--bg,#101018);box-shadow:0 28px 90px rgba(0,0,0,.58);"><header style="height:58px;flex:0 0 58px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;padding:0 22px;border-bottom:1px solid var(--border,rgba(255,255,255,.14));"><strong>MECHNAR · '+title+'</strong><button type="button" aria-label="Close '+title+'" style="width:40px;height:40px;border:1px solid var(--border);border-radius:10px;background:transparent;color:inherit;font-size:24px;cursor:pointer">×</button></header><iframe title="'+title+'" style="display:block;flex:1 1 auto;width:100%;height:auto;min-height:0;border:0;background:var(--bg,#101018)" src="'+url+'"></iframe></section>';
    /* Append to <html>, not <body>: app/body layout effects can establish a
       containing block for fixed descendants and shift the overlay downward. */
    document.documentElement.appendChild(overlay);
    mechnarLegalOverlay = overlay;
    overlay.querySelector("header button").addEventListener("click", closeMechnarLegal);
    overlay.addEventListener("keydown", event => { if (event.key === "Escape") { event.preventDefault(); closeMechnarLegal(); } });
    const frame = overlay.querySelector("iframe");
    frame.addEventListener("load", () => {
      try {
        const doc = frame.contentDocument;
        doc.querySelectorAll("[data-mechnar-legal-close]").forEach(link => link.addEventListener("click", event => { event.preventDefault(); closeMechnarLegal(); }));
      } catch (_) {}
    });
  }
  function bindMechnarLegalLinks() {
    if (document.documentElement.dataset.mechnarLegalBound === "true") return;
    document.documentElement.dataset.mechnarLegalBound = "true";
    document.addEventListener("click", event => {
      const link = event.target.closest('a[href*="legal/terms.html"],a[href*="legal/privacy.html"]');
      if (!link) return;
      event.preventDefault();
      const isTerms = link.href.includes("terms.html");
      const path = link.getAttribute("href");
      openMechnarLegal(path, isTerms ? "Terms of Service" : "Privacy Policy");
    }, true);
  }

  bindMechnarLegalLinks();

  function bindFooterHelp() {
    const footer = getElement("app-footer");
    const dialog = getElement("app-modal");
    if (!footer || footer.dataset.helpReady === "true") return;
    footer.dataset.helpReady = "true";
    const year = getElement("footer-year");
    if (year) year.textContent = String(new Date().getFullYear());

    footer.addEventListener("click", function (event) {
      const link = event.target.closest("[data-help-action]");
      if (!link) return;
      event.preventDefault();
      openFooterHelp(link.dataset.helpAction);
    });

    if (dialog && dialog.dataset.footerHelpReady !== "true") {
      dialog.dataset.footerHelpReady = "true";
      dialog.addEventListener("click", function (event) {
        if (event.target.closest("[data-action='close-modal']")) {
          dialog.close ? dialog.close() : dialog.removeAttribute("open");
          return;
        }
        const opener = event.target.closest("[data-help-open]");
        if (opener) {
          if (opener.dataset.helpOpen === "guide") {
            dialog.close ? dialog.close() : dialog.removeAttribute("open");
            const currentUser = auth.getCurrentUser();
            if (currentUser) {
              const currentPage = window.CleanTrackNavigation.getActivePage();
              const rolePages = window.CleanTrackNavigation.getMenu(currentUser.role);
              const currentIndex = rolePages.findIndex(item => item.id === currentPage);
              showSetupGuide(currentUser, Math.max(0, currentIndex));
            }
          } else openFooterHelp(opener.dataset.helpOpen);
        }
      });
    }
  }

  let pageFrameObserver = null;
  let pageFrameNode = null;
  let pageRenderSequence = 0;

  // Page navigation does not show an artificial loading skeleton.
  // Data-backed modules may still fetch their required records on first visit.
  function beginInstantPageFrame(container, pageId) {
    if (pageFrameObserver) {
      pageFrameObserver.disconnect();
      pageFrameObserver = null;
    }
    if (pageFrameNode) pageFrameNode.remove();
    pageFrameNode = null;
    return ++pageRenderSequence;
  }

  let settingsOverlay = null;
  let settingsOpenToken = 0;
  let settingsPreviousPage = null;

  function closeSettingsOverlay(){
    settingsOpenToken++;
    if(settingsOverlay)settingsOverlay.remove();
    settingsOverlay=null;
    settingsPreviousPage=null;
    const activeUser = auth.getCurrentUser && auth.getCurrentUser();
    if (activeUser) showPageLauncher(activeUser);
  }

  async function openSettingsOverlay(previousPage){
    // Reuse only a live Settings overlay. Remove detached/stale remnants before
    // creating a fresh screen so a leftover purple border cannot block opening.
    if(settingsOverlay && settingsOverlay.isConnected){
      settingsOverlay.focus();
      return;
    }
    if(settingsOverlay && !settingsOverlay.isConnected) settingsOverlay=null;
    const staleOverlay=document.getElementById("mechnar-settings-overlay");
    if(staleOverlay) staleOverlay.remove();
    settingsPreviousPage=previousPage&&previousPage!=="settings"?previousPage:"workspace";
    const token=++settingsOpenToken;
    if(!document.getElementById("mn-settings-overlay-style")){
      const style=document.createElement("style");
      style.id="mn-settings-overlay-style";
      style.textContent=`
        #mechnar-settings-overlay{position:fixed;inset:0;z-index:2147482500;display:flex;flex-direction:column;overflow:hidden;background:var(--bg,#101018);color:var(--text,#f4f1fa);padding:5px 8px;box-sizing:border-box}
        #mechnar-settings-overlay .mn-settings-top{width:100%;max-width:none;flex:0 0 27px;min-height:27px;height:27px;box-sizing:border-box;margin:0 0 5px;padding:0 0 4px;display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center;justify-content:flex-start;gap:9px;border-bottom:1px solid var(--border,rgba(255,255,255,.14))}
        #mechnar-settings-overlay .mn-settings-heading{display:flex;flex-direction:row;flex-wrap:nowrap;align-items:baseline;gap:5px;min-width:0;margin:0;padding:0;white-space:nowrap}
        #mechnar-settings-overlay .mn-settings-kicker{display:inline!important;flex:0 0 auto;font-size:11px;line-height:20px;letter-spacing:.08em;font-weight:750;color:var(--primary);margin:0!important;white-space:nowrap}
        #mechnar-settings-overlay .mn-settings-heading h1{display:inline!important;flex:0 0 auto;margin:0!important;padding:0!important;font-size:14px!important;line-height:20px!important;white-space:nowrap}
        #mechnar-settings-overlay .mn-settings-close{display:inline-flex;align-items:center;justify-content:center;width:23px;height:23px;min-width:23px;flex:0 0 23px;margin:0;padding:0;border:1px solid var(--border-strong,var(--border));border-radius:5px;background:var(--bg-elevated,var(--surface));color:var(--text);font-size:15px;line-height:1;cursor:pointer}
        #mechnar-settings-overlay .mn-settings-body{width:100%;max-width:none;margin:0;flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;scroll-behavior:auto}
        #mechnar-settings-overlay .ct-settings-page{width:100%;max-width:none;margin:0;padding:0 0 8px}
        #mechnar-settings-overlay .ct-settings-header{display:none}
        #mechnar-settings-overlay .ct-settings-layout{align-items:start}
        #mechnar-settings-overlay .ct-settings-nav{top:18px}
        #mechnar-settings-overlay .mn-settings-loading{padding:30px;text-align:center;color:var(--text-secondary)}
        @media(max-width:760px){#mechnar-settings-overlay{padding:12px}#mechnar-settings-overlay .ct-settings-layout{grid-template-columns:minmax(0,1fr);gap:14px}#mechnar-settings-overlay .ct-settings-nav{position:static;display:flex;overflow-x:auto;gap:6px}#mechnar-settings-overlay .ct-settings-nav-item{flex:0 0 auto;white-space:nowrap}#mechnar-settings-overlay .ct-settings-grid{grid-template-columns:minmax(0,1fr)}}

        /* Slightly increase the compact layout for comfortable reading. */
        #mechnar-settings-overlay .ct-settings-layout{grid-template-columns:180px minmax(0,1fr)!important;gap:8px!important}
        #mechnar-settings-overlay .ct-settings-nav{gap:3px!important;padding:4px!important}
        #mechnar-settings-overlay .ct-settings-nav-item{min-height:25px!important;height:25px!important;padding:3px 6px!important;font-size:11px!important}
        #mechnar-settings-overlay .ct-settings-nav-item .ct-settings-icon{flex-basis:18px!important;width:18px!important;height:18px!important;font-size:12px!important}
        #mechnar-settings-overlay .ct-settings-panel:not([hidden]){gap:7px!important}
        #mechnar-settings-overlay .ct-settings-card{padding:9px 11px!important}
        #mechnar-settings-overlay .ct-settings-card-header h2{font-size:15px!important}
        #mechnar-settings-overlay .ct-settings-card-header p{font-size:11.5px!important}
        #mechnar-settings-overlay .ct-settings-field{font-size:11.5px!important}
        #mechnar-settings-overlay .ct-settings-input{min-height:30px!important;padding:5px 8px!important;font-size:11.5px!important}
        #mechnar-settings-overlay .ct-settings-button{min-height:28px!important;padding:5px 9px!important;font-size:11.5px!important}
        #mechnar-settings-overlay .ct-settings-account-data{font-size:11.5px!important}
        @media(max-width:760px){#mechnar-settings-overlay .ct-settings-layout{grid-template-columns:minmax(0,1fr)!important;gap:7px!important}}
        /* Shared compact Settings layout for Admin, Supervisor and Staff. */
        #mechnar-settings-overlay{padding:4px 7px!important}
        #mechnar-settings-overlay .mn-settings-top{height:25px!important;min-height:25px!important;flex-basis:25px!important;margin:0 0 4px!important;padding:0 0 3px!important;gap:7px!important}
        #mechnar-settings-overlay .mn-settings-body{overflow-x:hidden!important;overflow-y:auto!important;padding:0!important;scroll-behavior:auto!important;overscroll-behavior:contain}
        #mechnar-settings-overlay .ct-settings-page{box-sizing:border-box!important;width:100%!important;max-width:none!important;margin:0!important;padding:0 0 5px!important}
        #mechnar-settings-overlay .ct-settings-layout{display:grid!important;grid-template-columns:164px minmax(0,1fr)!important;gap:6px!important;align-items:start!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important}
        #mechnar-settings-overlay .ct-settings-nav{position:static!important;top:auto!important;display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:2px!important;max-height:none!important;overflow:visible!important;padding:3px!important;margin:0!important;border-radius:8px!important}
        #mechnar-settings-overlay .ct-settings-nav-item{display:flex!important;min-width:0!important;min-height:23px!important;height:23px!important;gap:6px!important;padding:2px 5px!important;border-radius:5px!important;font-size:10px!important;line-height:1.1!important}
        #mechnar-settings-overlay .ct-settings-nav-item .ct-settings-icon{flex:0 0 17px!important;width:17px!important;height:17px!important;font-size:11px!important;border-radius:4px!important}
        #mechnar-settings-overlay .ct-settings-panels{width:100%!important;min-width:0!important;margin:0!important;padding:0!important}
        #mechnar-settings-overlay .ct-settings-panel:not([hidden]){display:grid!important;gap:6px!important;width:100%!important;min-width:0!important;margin:0!important}
        #mechnar-settings-overlay .ct-settings-card{min-width:0!important;padding:8px 10px!important;border-radius:8px!important}
        #mechnar-settings-overlay .ct-settings-card-header{gap:7px!important;margin:0 0 5px!important}
        #mechnar-settings-overlay .ct-settings-card-header h2{margin:0 0 2px!important;font-size:14px!important;line-height:1.2!important}
        #mechnar-settings-overlay .ct-settings-card-header p{font-size:11px!important;line-height:1.35!important}
        #mechnar-settings-overlay .ct-settings-form{gap:6px!important}
        #mechnar-settings-overlay .ct-settings-grid{gap:6px 8px!important}
        #mechnar-settings-overlay .ct-settings-field{gap:3px!important;font-size:11px!important}
        #mechnar-settings-overlay .ct-settings-field small{font-size:10px!important;line-height:1.25!important}
        #mechnar-settings-overlay .ct-settings-input{min-height:27px!important;padding:4px 7px!important;font-size:11px!important}
        #mechnar-settings-overlay .ct-settings-button{min-height:25px!important;padding:4px 8px!important;font-size:11px!important}
        #mechnar-settings-overlay .ct-settings-account-data{gap:4px 10px!important;font-size:11px!important}
        #mechnar-settings-overlay .ct-settings-scope-grid{gap:6px!important}
        #mechnar-settings-overlay .ct-settings-scope-group{padding:7px!important}
        #mechnar-settings-overlay .ct-settings-chip-list li{font-size:10px!important;padding:3px 5px!important}
        @media(max-width:760px){
          #mechnar-settings-overlay{padding:5px!important}
          #mechnar-settings-overlay .ct-settings-layout{grid-template-columns:minmax(0,1fr)!important;gap:6px!important}
          #mechnar-settings-overlay .ct-settings-nav{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;gap:3px!important;padding:3px!important}
          #mechnar-settings-overlay .ct-settings-nav-item{flex:0 0 auto!important;width:auto!important}
          #mechnar-settings-overlay .ct-settings-grid{grid-template-columns:minmax(0,1fr)!important}
        }
      `;
      document.head.appendChild(style);
    }
    const overlay=document.createElement("section");
    overlay.id="mechnar-settings-overlay";
    overlay.className="mn-settings-overlay";
    overlay.setAttribute("role","dialog");
    overlay.setAttribute("aria-modal","true");
    overlay.setAttribute("aria-label","Settings");
    overlay.innerHTML='<header class="mn-settings-top"><div class="mn-settings-heading"><span class="mn-settings-kicker">MECHNAR</span><h1>Settings</h1></div><button type="button" class="mn-settings-close" aria-label="Close Settings" title="Back to workspace">×</button></header><div class="mn-settings-body" id="mechnar-settings-content"><div class="mn-settings-loading" role="status">Opening settings…</div></div>';
    document.body.appendChild(overlay);
    settingsOverlay=overlay;
    const close=overlay.querySelector(".mn-settings-close");
    close.addEventListener("click",closeSettingsOverlay);
    overlay.addEventListener("keydown",function(event){if(event.key==="Escape"){event.preventDefault();closeSettingsOverlay();}});
    const content=overlay.querySelector("#mechnar-settings-content");
    try{
      if(window.CleanTrackSettings&&typeof window.CleanTrackSettings.render==="function"){
        await window.CleanTrackSettings.render(content);
      }else{
        content.textContent="Settings could not load. Refresh MECHNAR and try again.";
      }
      if(token!==settingsOpenToken||!overlay.isConnected)return;
      const inner=content.querySelector(".ct-settings-page");
      if(inner){
        const header=inner.querySelector(".ct-settings-header");
        if(header)header.hidden=true;
      }
    }catch(error){
      console.error("MECHNAR settings failed to open:",error);
      content.textContent="Settings could not load. Please try again.";
    }
  }


  let teamsOverlay = null;
  let teamsPreviousPage = null;
  let teamsOpenToken = 0;

  function closeTeamsOverlay() {
    teamsOpenToken++;
    // The Supervisor Teams workspace is mounted directly under <body>,
    // outside the teams overlay. Remove both layers when its × is clicked.
    document.querySelectorAll(".ct-team-fullscreen-shell").forEach(workspace => workspace.remove());
    document.documentElement.classList.remove("ct-team-workspace-open");
    document.body.classList.remove("ct-team-workspace-open");
    if (teamsOverlay) teamsOverlay.remove();
    teamsOverlay = null;
    // Return to the role-specific All Pages launcher. "workspace" is an
    // individual Supervisor route, not the page-selection screen.
    teamsPreviousPage = null;
    state.currentPage = null;
    window.dispatchEvent(new CustomEvent("mechnar:show-page-launcher"));
  }

  window.addEventListener("mechnar:close-teams", closeTeamsOverlay);

  async function openTeamsOverlay(previousPage) {
    if (teamsOverlay) teamsOverlay.remove();
    const token = ++teamsOpenToken;
    teamsPreviousPage = previousPage && previousPage !== "teams" ? previousPage : "workspace";
    if (!document.getElementById("mechnar-teams-overlay-style")) {
      const style = document.createElement("style");
      style.id = "mechnar-teams-overlay-style";
      style.textContent = '#mechnar-teams-overlay{position:fixed!important;inset:0!important;z-index:2147483002!important;display:flex!important;flex-direction:column!important;width:100vw!important;height:100dvh!important;min-width:0!important;min-height:0!important;background:#080709!important;color:#eeeeF2!important;overflow:hidden!important}#mechnar-teams-overlay .mn-teams-top{height:58px;min-height:58px;display:flex;align-items:center;justify-content:space-between;padding:0 22px;border-bottom:1px solid var(--border-color,rgba(160,140,190,.22));background:var(--surface-1,#111015)}#mechnar-teams-overlay .mn-teams-top>div{display:flex;flex-direction:column;gap:2px}#mechnar-teams-overlay .mn-teams-top span{font-size:10px;letter-spacing:.18em;color:#a98be8;font-weight:800}#mechnar-teams-overlay .mn-teams-top strong{font-size:16px}#mechnar-teams-overlay .mn-teams-close{width:38px;height:38px;border:1px solid var(--border-color,rgba(160,140,190,.3));border-radius:9px;background:transparent;color:inherit;font-size:27px;line-height:1;cursor:pointer}#mechnar-teams-overlay .mn-teams-content{display:block;flex:1 1 auto;min-width:0;min-height:0;width:100%;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:0}#mechnar-teams-overlay .mn-teams-content>*{max-width:none!important}#mechnar-teams-overlay .mn-teams-loading{height:100%;min-height:220px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:var(--text-primary,#f4f0f8)}#mechnar-teams-overlay .mn-teams-loading small{opacity:.65;font-size:12px}#mechnar-teams-overlay .mn-teams-spinner{width:30px;height:30px;border:3px solid rgba(169,139,232,.2);border-top-color:#a98be8;border-radius:50%;animation:mnTeamsSpin .8s linear infinite}@keyframes mnTeamsSpin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){#mechnar-teams-overlay .mn-teams-spinner{animation:none}}';
      document.head.appendChild(style);
    }
    const overlay = document.createElement("section");
    overlay.id = "mechnar-teams-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Teams");
    overlay.innerHTML = '<header class="mn-teams-top"><div><span>MECHNAR</span><strong>Teams</strong></div><button type="button" class="mn-teams-close" aria-label="Close Teams" title="Back to workspace">×</button></header><div class="mn-teams-content"><div class="mn-teams-loading" role="status" aria-live="polite"><span class="mn-teams-spinner" aria-hidden="true"></span><strong>Working on it</strong><small>Opening Teams</small></div></div>';
    document.body.appendChild(overlay);
    teamsOverlay = overlay;
    overlay.querySelector(".mn-teams-close").addEventListener("click", closeTeamsOverlay);
    overlay.addEventListener("keydown", event => {
      if (event.key === "Escape" && teamsOverlay === overlay) closeTeamsOverlay();
    });
    const content = overlay.querySelector(".mn-teams-content");
    // Let the full-screen panel paint before the Teams module starts its data requests.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (token !== teamsOpenToken || teamsOverlay !== overlay) return;
    try {
      if (window.CleanTrackTeams && typeof window.CleanTrackTeams.render === "function") {
        await window.CleanTrackTeams.render(content);
      } else {
        content.textContent = "Teams could not load. Refresh the application and try again.";
      }
    } catch (error) {
      console.error("MECHNAR Teams panel failed to load:", error);
      content.textContent = "Teams could not load. Refresh the application and try again.";
    }
    if (token === teamsOpenToken && teamsOverlay === overlay) overlay.querySelector(".mn-teams-close").focus();
  }

  let staffOverlay = null;
  let staffOpenToken = 0;
  let staffPreviousPage = null;

  function closeStaffOverlay() {
    staffOpenToken++;
    if (staffOverlay) staffOverlay.remove();
    staffOverlay = null;
    const previous = staffPreviousPage || "home";
    staffPreviousPage = null;
    if (window.CleanTrackNavigation && window.CleanTrackNavigation.getActivePage() === "staff") {
      window.CleanTrackNavigation.setActivePage(previous);
    }
  }

  async function openStaffOverlay(previousPage) {
    if (staffOverlay) staffOverlay.remove();
    const token = ++staffOpenToken;
    staffPreviousPage = previousPage && previousPage !== "staff" ? previousPage : "home";
    if (!document.getElementById("mechnar-staff-overlay-style")) {
      const style = document.createElement("style");
      style.id = "mechnar-staff-overlay-style";
      style.textContent = '#mechnar-staff-overlay{position:fixed!important;inset:0!important;z-index:2147483003!important;display:flex!important;flex-direction:column!important;width:100vw!important;height:100vh!important;height:100dvh!important;min-width:0!important;min-height:0!important;background:var(--app-bg,#0b0a0e)!important;color:var(--text-primary,#f4f0f8)!important;overflow:hidden!important}#mechnar-staff-overlay .mn-staff-top{height:56px;min-height:56px;display:flex;align-items:center;justify-content:space-between;padding:0 22px;border-bottom:1px solid var(--border-color,rgba(160,140,190,.22));background:var(--surface-1,#111015);font-size:15px;font-weight:650}#mechnar-staff-overlay .mn-staff-close{width:38px;height:38px;border:1px solid var(--border-color,rgba(160,140,190,.3));border-radius:9px;background:transparent;color:inherit;font-size:27px;line-height:1;cursor:pointer}#mechnar-staff-overlay .mn-staff-loading{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}#mechnar-staff-overlay .mn-staff-spinner{width:38px;height:38px;border:3px solid rgba(174,151,220,.2);border-top-color:#a98be8;border-right-color:#8060bd;border-radius:50%;animation:mnStaffSpin .82s linear infinite}#mechnar-staff-overlay .mn-staff-loading small{font-size:12px;opacity:.65}#mechnar-staff-overlay .mn-staff-content{display:block;flex:1 1 auto;min-width:0;min-height:0;width:100%;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:18px 22px 36px}#mechnar-staff-overlay .mn-staff-content>*{max-width:none!important}@keyframes mnStaffSpin{to{transform:rotate(360deg)}}@media(max-width:600px){#mechnar-staff-overlay .mn-staff-top{padding:0 14px}#mechnar-staff-overlay .mn-staff-content{padding:12px}}@media(prefers-reduced-motion:reduce){#mechnar-staff-overlay .mn-staff-spinner{animation:none}}';
      document.head.appendChild(style);
    }
    const overlay=document.createElement("section");
    overlay.id="mechnar-staff-overlay";
    overlay.setAttribute("role","dialog");
    overlay.setAttribute("aria-modal","true");
    overlay.setAttribute("aria-label","Staff");
    overlay.innerHTML='<header class="mn-staff-top"><span>Staff</span><button type="button" class="mn-staff-close" aria-label="Close Staff" title="Back to workspace">×</button></header><div class="mn-staff-loading" role="status" aria-live="polite"><span class="mn-staff-spinner" aria-hidden="true"></span><strong>Opening Staff</strong><small>Loading organisation records…</small></div><div class="mn-staff-content" hidden></div>';
    document.body.appendChild(overlay);
    staffOverlay=overlay;
    overlay.querySelector(".mn-staff-close").addEventListener("click",closeStaffOverlay);
    overlay.addEventListener("keydown",event=>{if(event.key==="Escape"&&staffOverlay===overlay)closeStaffOverlay();});
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(token!==staffOpenToken||staffOverlay!==overlay)return;
    const loading=overlay.querySelector(".mn-staff-loading");
    const content=overlay.querySelector(".mn-staff-content");
    try {
      const user=auth.getCurrentUser();
      if(String(user?.role||"").toLowerCase()!=="admin") {
        content.textContent="Staff administration is available to organization Admins only.";
      } else if(window.CleanTrackStaff&&typeof window.CleanTrackStaff.render==="function") {
        await window.CleanTrackStaff.render(content);
      } else {
        content.textContent="The Staff module could not load. Refresh MECHNAR and try again.";
      }
    } catch(error) {
      console.error("MECHNAR Staff panel failed to load:",error);
      content.textContent="Staff could not load. Check your connection and try again.";
    } finally {
      if(token===staffOpenToken&&staffOverlay===overlay) {
        loading.remove();
        content.hidden=false;
        overlay.querySelector(".mn-staff-close").focus();
      }
    }
  }

  // Keep recently visited workspaces mounted off-screen. Returning to a page
  // restores its live DOM, form state, scroll position and event handlers
  // instead of rebuilding the workspace and repeating its API requests.
  const pageViewCache = new Map();
  const pageScrollCache = new Map();
  const PAGE_VIEW_CACHE_LIMIT = 12;

  function cacheCurrentPage(pageId, pageContent) {
    if (!pageId || !pageContent || !pageContent.childNodes.length) return;
    // Never cache the Page Navigation launcher as the Workspace page. The
    // launcher temporarily occupies #page-content while the active route
    // remains unchanged, which otherwise causes it to reappear on next visit.
    if (pageContent.querySelector(".ct-page-launcher") || window.__mechnarPageLauncherVisible) return;
    const fragment = document.createDocumentFragment();
    while (pageContent.firstChild) fragment.appendChild(pageContent.firstChild);
    pageViewCache.delete(pageId);
    pageViewCache.set(pageId, fragment);
    pageScrollCache.set(pageId, {
      windowY: window.scrollY || 0,
      contentTop: pageContent.scrollTop || 0
    });
    while (pageViewCache.size > PAGE_VIEW_CACHE_LIMIT) {
      const oldest = pageViewCache.keys().next().value;
      pageViewCache.delete(oldest);
      pageScrollCache.delete(oldest);
    }
  }

  async function renderPageContent(pageId) {
    const currentUserForNavigation = auth.getCurrentUser();
    if (currentUserForNavigation) ensureAllPagesButton(currentUserForNavigation, pageId);
    const previousPage = state.currentPage;
    if (pageId === "org-settings") {
      const currentUser = auth.getCurrentUser();
      if (String(currentUser?.role || "").toLowerCase() !== "admin") return;
      if (window.CleanTrackOrganizationSettings?.openPanel) {
        await window.CleanTrackOrganizationSettings.openPanel();
      }
      return;
    }
    if(pageId==="settings"){
      state.currentPage="settings";
      const menuElement=getElement("workspace-navigation");
      if(menuElement&&window.CleanTrackNavigation)window.CleanTrackNavigation.renderMenu(menuElement);
      if(window.CleanTrackPreferences)window.CleanTrackPreferences.applyTheme();
      if(!settingsOverlay || !settingsOverlay.isConnected) await openSettingsOverlay(previousPage);
      return;
    }
    if(settingsOverlay){
      settingsOpenToken++;
      settingsOverlay.remove();
      settingsOverlay=null;
      settingsPreviousPage=null;
    }
    if (pageId === "teams" && ["admin", "supervisor"].includes(String(auth.getCurrentUser()?.role || "").toLowerCase())) {
      if (previousPage && previousPage !== "teams") teamsPreviousPage = previousPage;
      state.currentPage = pageId;
      const menuElement = getElement("workspace-navigation");
      if (menuElement && window.CleanTrackNavigation) window.CleanTrackNavigation.renderMenu(menuElement);
      if (window.CleanTrackPreferences) window.CleanTrackPreferences.applyTheme();
      await openTeamsOverlay(previousPage);
      return;
    }
    if (pageId !== "teams" && teamsOverlay) {
      teamsOpenToken++;
      teamsOverlay.remove();
      teamsOverlay = null;
      teamsPreviousPage = null;
    }
    state.currentPage = pageId;

    const pageTitle = getElement("page-title");
    const pageContent = getElement("page-content");
    const menuElement = getElement("workspace-navigation");

    const user = auth.getCurrentUser();
    const activeMenuItem = navigation
      .getMenu(user?.role)
      .find(function (item) {
        return item.id === pageId;
      });

    const title = activeMenuItem ? activeMenuItem.label : "CleanTrack";

    if (pageTitle) {
      pageTitle.textContent = title;
    }

    if (menuElement) {
      navigation.renderMenu(menuElement);
    }

    if (!pageContent) return;
    removeStaleRouteGuideButtons();

    // Save the workspace being left before changing the visible page.
    if (previousPage && previousPage !== pageId) {
      const supervisorRole = String(user?.role || "").toLowerCase() === "supervisor";
      const isOverlayRoute = supervisorRole && ["personnel", "performance"].includes(previousPage);
      if (!isOverlayRoute) cacheCurrentPage(previousPage, pageContent);
    }

    // Restore previously opened workspaces instantly without re-running
    // their render functions or their initial API requests.
    const cachedView = pageViewCache.get(pageId);
    if (cachedView) {
      pageViewCache.delete(pageId);
      pageContent.replaceChildren(cachedView);
      if (pageId === "workspace") removeStaleRouteGuideButtons();
      const savedScroll = pageScrollCache.get(pageId);
      requestAnimationFrame(() => {
        if (savedScroll) {
          window.scrollTo(0, savedScroll.windowY);
          pageContent.scrollTop = savedScroll.contentTop;
        }
      });
      if (window.CleanTrackPreferences) window.CleanTrackPreferences.applyTheme();
      return;
    }

    pageContent.replaceChildren();
    beginInstantPageFrame(pageContent, pageId);
    // Re-apply the signed-in user's display preference as routes change.
    if (window.CleanTrackPreferences) window.CleanTrackPreferences.applyTheme();

    if (pageId === "performance-analysis" && String(user?.role || "").toLowerCase() === "supervisor") {
      if (window.MechnarPerformanceAnalysis && typeof window.MechnarPerformanceAnalysis.render === "function") {
        await window.MechnarPerformanceAnalysis.render(pageContent);
      } else {
        pageContent.textContent = "Performance Analysis could not load. Refresh the application and try again.";
      }
      return;
    }

    if (["qr-scanner", "my-team", "my-performance"].includes(pageId) && ["staff", "employee"].includes(String(user?.role || "").toLowerCase())) {
      if (window.MechnarEmployeePages?.render) {
        window.MechnarEmployeePages.render(pageContent, pageId, user);
      } else {
        pageContent.textContent = "Employee page module could not load. Refresh the page and try again.";
      }
      return;
    }

    if (pageId === "meetings" && ["admin","supervisor","staff","employee"].includes(String(user?.role || "").toLowerCase())) {
      if (window.MechnarMeetings && typeof window.MechnarMeetings.render === "function") {
        await window.MechnarMeetings.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "Meetings could not load. Refresh the page and try again." }));
      }
      return;
    }

    if (pageId === "reviews" && String(user?.role || "").toLowerCase() === "supervisor") {
      if (window.MechnarSupervisorReviewQueue && typeof window.MechnarSupervisorReviewQueue.render === "function") {
        await window.MechnarSupervisorReviewQueue.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "Supervisor Review Queue could not load. Refresh the page and try again."
        }));
      }
      return;
    }

    if (pageId === "reviews" && String(user?.role || "").toLowerCase() === "admin") {
      if (window.CleanTrackLogs && typeof window.CleanTrackLogs.render === "function") {
        await window.CleanTrackLogs.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "Logs could not load. Refresh the page and try again."
        }));
      }
      return;
    }

    if (pageId === "audit") {
      if (window.CleanTrackAuditTrail && typeof window.CleanTrackAuditTrail.render === "function") {
        await window.CleanTrackAuditTrail.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "Audit Trail could not load. Refresh and try again." }));
      }
      return;
    }

    if (["staff", "employee"].includes(String(user?.role || "").toLowerCase()) && pageId === "incident-reports") {
      if (window.MechnarStaffIncidents && typeof window.MechnarStaffIncidents.render === "function") {
        window.MechnarStaffIncidents.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "Staff incident reporting could not load. Refresh the page and try again." }));
      }
      return;
    }

    if (pageId === "inspections" && ["staff", "employee"].includes(String(user?.role || "").toLowerCase())) {
      if (window.MechnarQualityInspections) await window.MechnarQualityInspections.render(pageContent, "staff");
      else pageContent.textContent = "Team Leader inspections could not load. Refresh the page and try again.";
      return;
    }
    if (pageId === "inspections" && String(user?.role || "").toLowerCase() === "admin") {
      if (window.MechnarQualityInspections) await window.MechnarQualityInspections.render(pageContent, "admin");
      else pageContent.textContent = "Quality reports could not load. Refresh the page and try again.";
      return;
    }
    if (pageId === "inspections" && String(user?.role || "").toLowerCase() === "supervisor") {
      if (window.MechnarQualityInspections) await window.MechnarQualityInspections.render(pageContent, "supervisor");
      else pageContent.textContent = "Inspections & Quality could not load. Refresh the page and try again.";
      return;
    }

    if (String(user?.role || "").toLowerCase() === "supervisor" && ["incidents", "handovers"].includes(pageId)) {
      if (window.MechnarSupervisorRecords && typeof window.MechnarSupervisorRecords.render === "function") {
        await window.MechnarSupervisorRecords.render(pageContent, pageId);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "This Supervisor module could not load. Refresh the page and try again." }));
      }
      return;
    }

    // Supervisor My Workspace is rendered from the live, team-scoped backend endpoint.
    if (String(user?.role || "").toLowerCase() === "supervisor" && pageId === "workspace") {
      if (window.MechnarSupervisorWorkspace && typeof window.MechnarSupervisorWorkspace.render === "function") {
        await window.MechnarSupervisorWorkspace.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "Supervisor workspace could not load. Refresh and try again." }));
      }
      return;
    }

    if (["staff", "employee"].includes(String(user?.role || "").toLowerCase()) && pageId === "personnel") {
      if (window.MechnarStaffPersonnel && typeof window.MechnarStaffPersonnel.render === "function") {
        await window.MechnarStaffPersonnel.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "Personnel could not load. Refresh and try again." }));
      }
      return;
    }

    if (String(user?.role || "").toLowerCase() === "supervisor" && pageId === "personnel") {
      if (window.MechnarPersonnel && typeof window.MechnarPersonnel.render === "function") {
        await window.MechnarPersonnel.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "Personnel could not load. Refresh and try again." }));
      }
      return;
    }

    if (String(user?.role || "").toLowerCase() === "supervisor" && pageId === "insights") {
      if (window.MechnarSupervisorInsights && typeof window.MechnarSupervisorInsights.render === "function") {
        await window.MechnarSupervisorInsights.render(pageContent);
      } else {
        pageContent.textContent = "Insights could not load. Refresh the application and try again.";
      }
      return;
    }

    if (String(user?.role || "").toLowerCase() === "supervisor" && pageId === "sites") {
      try {
        if (!window.MechnarSupervisorSitesZones?.render) {
          await new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "js/supervisor-sites-zones.js?v=20261210-pdf-live-twin-v12";
            script.onload = resolve;
            script.onerror = () => reject(new Error("The Sites & Zones module script could not be loaded."));
            document.head.appendChild(script);
          });
        }
        if (!window.MechnarSupervisorSitesZones?.render) {
          throw new Error("The Sites & Zones module did not initialise after loading.");
        }
        await window.MechnarSupervisorSitesZones.render(pageContent);
      } catch (error) {
        console.error("MECHNAR Supervisor Sites & Zones failed:", error);
        pageContent.textContent = "Sites & Zones could not load: " + (error?.message || "Unknown module error");
      }
      return;
    }

    if (String(user?.role || "").toLowerCase() === "supervisor" &&
        pageId === "reviews") {
      const descriptions = {
        personnel: ["Personnel", "Manage staff belonging to your assigned team, including profiles and work assignments."],
        teams: ["Teams", "Manage your own team and view other organization teams in read-only mode. Other teams' employee records and private operations remain inaccessible."],
        reviews: ["Review Queue", "Inspect submitted work and completion evidence, then approve or reject submissions with a recorded reason."],
        sites: ["Sites & Zones", "View the locations, floors and zones assigned to your team. Management actions will follow your permissions."],
        performance: ["Performance Arena", "View your team's position, an overall team ranking and separate rankings by performance measure. Comparisons will account for workload and operation difficulty."],
        reports: ["Reports", "Generate and access reports limited to your own team's authorized data."]
      };
      const details = descriptions[pageId];
      const heading = document.createElement("h1");
      heading.textContent = details[0];
      const description = document.createElement("p");
      description.textContent = details[1];
      description.style.cssText = "max-width:780px;line-height:1.7;opacity:.84;";
      const notice = document.createElement("section");
      notice.style.cssText = "margin-top:22px;padding:20px 22px;border:1px solid var(--border,#343944);border-radius:15px;background:var(--surface,#171a21);max-width:900px;";
      const noticeTitle = document.createElement("h2");
      noticeTitle.textContent = "Page structure added";
      const noticeText = document.createElement("p");
      noticeText.textContent = "The page is in the Supervisor workspace. Its data, controls and workflows will be implemented in the next feature stage.";
      noticeText.style.cssText = "line-height:1.65;opacity:.82;";
      notice.append(noticeTitle, noticeText);
      pageContent.append(heading, description, notice);
      return;
    }

    if (pageId === "billing") {
      if (String(user?.role || "").toLowerCase() !== "admin") {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "Billing is available to organization Admins only." }));
        return;
      }
      if (window.CleanTrackBilling && typeof window.CleanTrackBilling.render === "function") {
        await window.CleanTrackBilling.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "Billing could not load. Refresh and try again." }));
      }
      return;
    }

    if (pageId === "team-channel") {
      const role = String(user?.role || "").toLowerCase();
      if (role === "supervisor") {
        if (window.MechnarSupervisorTeamChannel && typeof window.MechnarSupervisorTeamChannel.render === "function") {
          await window.MechnarSupervisorTeamChannel.render(pageContent);
        } else {
          pageContent.appendChild(Object.assign(document.createElement("p"), {
            textContent: "Team Channel could not load. Refresh and try again."
          }));
        }
      } else if (role === "employee") {
        if (window.MechnarSupervisorTeamChannel && typeof window.MechnarSupervisorTeamChannel.render === "function") {
          await window.MechnarSupervisorTeamChannel.render(pageContent);
          if (window.MechnarOrgTools?.renderTeamPolicy) {
            const policySection = document.createElement("section");
            policySection.className = "ct-staff-team-policy";
            await window.MechnarOrgTools.renderTeamPolicy(policySection, true);
            pageContent.appendChild(policySection);
          }
        } else {
          pageContent.appendChild(Object.assign(document.createElement("p"), {
            textContent: "Team Channel could not load. Refresh and try again."
          }));
        }
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "The Team Channel is not available to this role."
        }));
      }
      return;
    }

    if (pageId === "announcements") {
      if (!["admin", "employee"].includes(String(user?.role || "").toLowerCase())) {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "Announcements are not available to this role."
        }));
        return;
      }
      if (window.CleanTrackAnnouncements && typeof window.CleanTrackAnnouncements.render === "function") {
        await window.CleanTrackAnnouncements.render(pageContent, "announcements");
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "Announcements could not load. Refresh and try again."
        }));
      }
      return;
    }


    if (pageId === "invitations") {
      if (String(user?.role || "").toLowerCase() !== "admin") {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "Invitations are available to organization Admins only." }));
        return;
      }
      if (window.CleanTrackInvitations && typeof window.CleanTrackInvitations.render === "function") {
        await window.CleanTrackInvitations.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "The Invitations module could not load. Refresh and try again." }));
      }
      return;
    }

    // Home is the admin landing/control page; Dashboard remains the deeper analytics page.
    if (pageId === "home" && String(user?.role || "").toLowerCase() === "admin") {
      if (window.CleanTrackAdminHome && typeof window.CleanTrackAdminHome.render === "function") {
        await window.CleanTrackAdminHome.render(pageContent);
      } else {
        const message = document.createElement("p");
        message.textContent = "Home could not load. Refresh the page and try again.";
        pageContent.appendChild(message);
      }
      return;
    }

    // Admin-only live operational dashboard. Other roles never render this page.
    if (pageId === "dashboard") {
      if (String(user?.role || "").toLowerCase() !== "admin") {
        const message = document.createElement("p");
        message.textContent = "The Dashboard is available to Admin users only.";
        pageContent.appendChild(message);
        return;
      }
      if (window.CleanTrackDashboard) {
        window.CleanTrackDashboard.render(pageContent);
      } else {
        const message = document.createElement("p");
        message.textContent = "The Admin Dashboard could not load. Refresh the page and try again.";
        pageContent.appendChild(message);
      }
      return;
    }

    // Organization Analytics is deliberately limited to team comparison and team rankings.
    if (pageId === "analytics") {
      if (String(user?.role || "").toLowerCase() !== "admin") {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "Analytics is available to organization Admins only."
        }));
        return;
      }
      if (window.CleanTrackAnalytics && typeof window.CleanTrackAnalytics.render === "function") {
        await window.CleanTrackAnalytics.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "Team Analytics could not load. Refresh the page and try again."
        }));
      }
      return;
    }

    if (pageId === "reports") {
      if (!["admin", "supervisor"].includes(String(user?.role || "").toLowerCase())) {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "Reports are not available to your role."
        }));
        return;
      }
      if (window.CleanTrackReports && typeof window.CleanTrackReports.render === "function") {
        await window.CleanTrackReports.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "Reports could not load. Refresh and try again."
        }));
      }
      return;
    }

    // Operations is the role-scoped work engine. Employee routes reuse the same
    // data-backed module but expose only operations assigned to the signed-in user.
    if (["operations", "my-tasks", "my-history"].includes(pageId)) {
      if (window.CleanTrackOperations && typeof window.CleanTrackOperations.render === "function") {
        const mode = pageId === "my-history" ? "history" : pageId === "my-tasks" ? "work" : "operations";
        await window.CleanTrackOperations.render(pageContent, mode);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "Operations could not load. Refresh and try again."
        }));
      }
      return;
    }

    // Render the landing page instead of the generic placeholder.
    if (["home", "workspace", "my-desk"].includes(pageId)) {
      const userName = user?.name || user?.email || "there";
      const greetingKey = "mechnar.workspace-greeting-shown." + String(user?.id ?? user?.email ?? "current").toLowerCase();
      let showWorkspaceGreeting = false;
      try {
        showWorkspaceGreeting = sessionStorage.getItem(greetingKey) !== "1";
        if (showWorkspaceGreeting) sessionStorage.setItem(greetingKey, "1");
      } catch (_) { showWorkspaceGreeting = true; }
      if (showWorkspaceGreeting) {
        const intro = document.createElement("p");
        intro.textContent = `Welcome back, ${userName}.`;
        intro.className = "workspace-login-greeting";
        pageContent.appendChild(intro);
      }

      const cards = [
        { id: "teams", title: "Teams", description: "View and manage teams." },
        { id: "operations", title: "Operations", description: "Review work and operational tasks." },
        { id: "reports", title: "Reports", description: "Review available reports." },
        { id: "my-tasks", title: "My Operations", description: "View your assigned operations." },
        { id: "my-history", title: "My Activity", description: "Review your work activity." }
      ];

      const allowedIds = navigation.getMenu(user?.role).map(item => item.id);
      const grid = document.createElement("div");
      grid.className = "content-grid";

      cards.filter(card => allowedIds.includes(card.id)).forEach(card => {
        const section = document.createElement("section");
        section.className = "span-4";
        section.style.cssText =
          "padding:20px;margin:8px 0;border:1px solid #2a3850;" +
          "border-radius:12px;background:#111a2b;color:#e7edf7;";

        const titleElement = document.createElement("h3");
        titleElement.textContent = card.title;

        const description = document.createElement("p");
        description.textContent = card.description;

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = `Open ${card.title}`;
        button.addEventListener("click", () => {
          navigation.setActivePage(card.id);
        });

        section.append(titleElement, description, button);
        grid.appendChild(section);
      });

      pageContent.appendChild(grid);
      if (pageId === "workspace") removeStaleRouteGuideButtons();
      return;
    }
    
    
    if (pageId === "locations") {
      if (String(user?.role || "").toLowerCase() !== "admin") {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "Location administration is available to organization Admins only."
        }));
        return;
      }
      if (window.CleanTrackLocations && typeof window.CleanTrackLocations.render === "function") {
        await window.CleanTrackLocations.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "The Locations map could not load. Refresh and try again."
        }));
      }
      return;
    }

    if (pageId === "zones") {
      if (String(user?.role || "").toLowerCase() !== "admin") {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "Zone administration is available to organization Admins only."
        }));
        return;
      }
      if (window.CleanTrackZones && typeof window.CleanTrackZones.render === "function") {
        await window.CleanTrackZones.render(pageContent);
      } else {
        pageContent.appendChild(Object.assign(document.createElement("p"), {
          textContent: "The Zones module could not load. Refresh and try again."
        }));
      }
      return;
    }

    if (pageId === "staff") {
      if (String(user?.role || "").toLowerCase() !== "admin") return;
      await openStaffOverlay(previousPage);
      return;
    }

    if (pageId === "teams" && ["staff", "employee"].includes(String(user?.role || "").toLowerCase())) {
      if (window.MechnarEmployeePages?.render) {
        window.MechnarEmployeePages.render(pageContent, "teams", user);
      } else {
        pageContent.textContent = "Your Teams page could not load. Refresh the application and try again.";
      }
      return;
    }

    if (pageId === "teams") {
      try {
        const role = String(user?.role || "").toLowerCase();
        if (role !== "admin" && role !== "supervisor") {
          const message = document.createElement("p");
          message.textContent = "Teams is available to Admin and Supervisor users.";
          pageContent.appendChild(message);
          return;
        }

        // Teams renders as its own full-screen workspace. Await its complete
        // role-specific render before dismissing the "Working on it" screen.
        if (window.CleanTrackTeams &&
            typeof window.CleanTrackTeams.render === "function") {
          await window.CleanTrackTeams.render(pageContent);
        } else {
          const message = document.createElement("p");
          message.textContent =
            "The Teams module has not loaded. Check the teams.js script path.";
          pageContent.appendChild(message);
        }
      } finally {
        window.dispatchEvent(new CustomEvent("mechnar:teams-ready"));
      }
      return;
    }

    if (pageId === "inventory") {
      const tools = window.MechnarOrgTools;
      if (!tools?.renderInventory) {
        pageContent.appendChild(Object.assign(document.createElement("p"), { textContent: "Inventory could not load. Refresh the page and try again." }));
        return;
      }
      await tools.renderInventory(pageContent);
      return;
    }

    const message = document.createElement("p");
    message.className = "page-placeholder";
    message.textContent =
      "This section will be connected as its feature is implemented.";
    pageContent.appendChild(message);
  }

  // Render each route off-screen and reveal its completed DOM in one paint.
  // This prevents headings, cards, charts and data panels from appearing in
  // separate waves while their async module renderers are still running.
  async function renderPage(pageId) {
    const content = getElement("page-content");
    if (!content) return renderPageContent(pageId);
    const previousVisibility = content.style.visibility;
    content.style.visibility = "hidden";
    try {
      await renderPageContent(pageId);
    } finally {
      if (state.currentPage === pageId || state.currentPage == null) {
        content.style.visibility = previousVisibility;
      }
    }
  }

  
  function setNotificationBellMotion(button, active) {
    if (!button) return;
    // CSS owns the visual treatment: a stationary bell with a vertical shimmer.
    // Never apply Web Animations or inline transforms here; those caused ringing.
    if (active) button.classList.add("has-unopened-notifications");
    else button.classList.remove("has-unopened-notifications");
    button.style.removeProperty("animation");
    button.style.removeProperty("filter");
    const icon = button.querySelector(".notification-bell-icon");
    const svg = icon && icon.querySelector("svg");
    [icon, svg].filter(Boolean).forEach(function (node) {
      ["animation", "transform", "transform-origin", "transform-box"].forEach(function (name) {
        node.style.removeProperty(name);
      });
    });
    const badge = getElement("notification-count");
    if (badge) badge.style.removeProperty("animation");
  }

  async function refreshNotificationBadge() {
    const badge = getElement("notification-count");
    if (!badge || !window.CleanTrackApi || !auth.isAuthenticated()) return;
    try {
      const data = await window.CleanTrackApi.get("notifications");
      const rows = Array.isArray(data.notifications) ? data.notifications : [];
      const unreadRows = rows.filter(item => item.is_read === false && item.id != null);
      const count = Number(data.unread_count ?? unreadRows.length);
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.hidden = count <= 0;
      const notificationButton = getElement("notifications-button");
      if (notificationButton) {
        notificationButton.dataset.notificationUnreadCount = String(count);
        let acknowledged = [];
        try { acknowledged = JSON.parse(notificationButton.dataset.notificationAcknowledgedIds || "[]"); } catch (_) {}
        const acknowledgedIds = new Set(acknowledged.map(String));
        const hasNewUnread = unreadRows.some(item => !acknowledgedIds.has(String(item.id))) || (count > 0 && unreadRows.length === 0 && notificationButton.dataset.notificationPanelOpen !== "true");
        const panelIsOpen = notificationButton.dataset.notificationPanelOpen === "true";
        setNotificationBellMotion(notificationButton, hasNewUnread && !panelIsOpen);
        notificationButton.setAttribute("aria-label", count ? "Open notifications, " + count + " unread" : "Open notifications");
        notificationButton.title = count ? count + " unread notification" + (count === 1 ? "" : "s") : "Notifications";
      }
    } catch (_) {
      // The badge remains hidden if notification retrieval is unavailable.
    }
  }

  async function refreshAnnouncementBadge() {
    if (!window.CleanTrackApi || !auth.isAuthenticated()) return;
    try {
      const data = await window.CleanTrackApi.get("announcements");
      const rows = Array.isArray(data.announcements) ? data.announcements : [];
      const user = auth.getCurrentUser() || {};
      const count = rows.filter(function (item) {
        const receipt = item.my_receipt || {};
        const receiptState = receipt.state || (Number(item.created_by_id) === Number(user.id) ? "issued" : "unread");
        return item.status === "published" && !item.archived_at &&
          receiptState === "unread" && (item.can_mark_read || item.can_acknowledge);
      }).length;
      if (navigation && typeof navigation.setAnnouncementUnreadCount === "function") navigation.setAnnouncementUnreadCount(count);
    } catch (_) {}
  }

  function bindNotificationsButton() {
    const button = getElement("notifications-button");
    if (!button || button.dataset.notificationsReady === "true") return;
    button.dataset.notificationsReady = "true";
    button.addEventListener("click", async function () {
      // Stop the bell immediately when the user opens the notification panel.
      // The unread state itself is not changed by opening the panel.
      button.dataset.notificationPanelOpen = "true";
      setNotificationBellMotion(button, false);
      // Acknowledge exact unread notification IDs, not the count.
      try {
        const current = await window.CleanTrackApi.get("notifications");
        const currentRows = Array.isArray(current.notifications) ? current.notifications : [];
        const ids = currentRows.filter(item => !item.is_read && item.id != null).map(item => String(item.id)).slice(0, 300);
        button.dataset.notificationAcknowledgedIds = JSON.stringify(ids);
      } catch (_) {}
      const dialog = getElement("app-modal");
      const title = getElement("modal-title");
      const content = getElement("modal-content");
      if (!dialog || !title || !content || !window.CleanTrackApi) return;
      title.textContent = "Notifications";
      content.replaceChildren();
      const loading = document.createElement("p");
      loading.textContent = "Loading notifications…";
      content.appendChild(loading);
      if (typeof dialog.showModal === "function") {
        if (!dialog.open) dialog.showModal();
      } else dialog.setAttribute("open", "");
      if (dialog.dataset.notificationCloseBound !== "true") {
        dialog.dataset.notificationCloseBound = "true";
        dialog.addEventListener("close", function () {
          button.dataset.notificationPanelOpen = "false";
          refreshNotificationBadge();
        });
      }
      try {
        const data = await window.CleanTrackApi.get("notifications");
        const rows = Array.isArray(data.notifications) ? data.notifications : [];
        content.replaceChildren();
        const toolbar = document.createElement("div");
        toolbar.className = "ct-notifications-toolbar";
        const summary = document.createElement("p");
        summary.textContent = Number(data.unread_count || 0) + " unread";
        toolbar.appendChild(summary);
        const readAll = document.createElement("button");
        readAll.type = "button";
        readAll.className = "ct-help-secondary-button";
        readAll.textContent = "Mark all as read";
        readAll.addEventListener("click", async function () {
          try {
            await window.CleanTrackApi.post("notifications/read-all", {});
            await refreshNotificationBadge();
            button.click();
          } catch (error) {
            summary.textContent = error.message || "Could not mark notifications as read.";
          }
        });
        toolbar.appendChild(readAll);
        content.appendChild(toolbar);
        if (!rows.length) {
          const empty = document.createElement("p");
          empty.textContent = "No notifications have been recorded for your account.";
          content.appendChild(empty);
        }
        rows.forEach(function (item) {
          const row = document.createElement("article");
          row.className = "ct-notification-item" + (item.is_read ? "" : " is-unread");
          const heading = document.createElement("strong");
          heading.textContent = item.title || "Notification";
          const message = document.createElement("p");
          message.textContent = item.message || "";
          const meta = document.createElement("small");
          meta.textContent = item.created_at ? (window.CleanTrackPreferences?.formatDate ? window.CleanTrackPreferences.formatDate(item.created_at) + " " + window.CleanTrackPreferences.formatTime(item.created_at) : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.created_at))) : "";
          row.append(heading, message, meta);
          const actions = document.createElement("div");
          actions.className = "ct-notification-actions";
          if (!item.is_read) {
            const mark = document.createElement("button");
            mark.type = "button";
            mark.className = "ct-help-secondary-button";
            mark.textContent = "Mark read";
            mark.addEventListener("click", async function () {
              try {
                await window.CleanTrackApi.patch("notifications/" + item.id + "/read", {});
                await refreshNotificationBadge();
                row.classList.remove("is-unread");
                mark.remove();
              } catch (error) {
                message.textContent = error.message || "Could not update notification.";
              }
            });
            actions.appendChild(mark);
          }
          if (item.resource_type === "MembershipRequest" && String(auth.getCurrentUser()?.role || "").toLowerCase() === "admin") {
            const open = document.createElement("button");
            open.type = "button";
            open.className = "ct-help-action-button";
            open.textContent = "Open join requests";
            open.addEventListener("click", async function () {
              if (!item.is_read) {
                try { await window.CleanTrackApi.patch("notifications/" + item.id + "/read", {}); } catch (_) {}
              }
              if (dialog.close) dialog.close(); else dialog.removeAttribute("open");
              navigation.setActivePage("invitations");
              refreshNotificationBadge();
            });
            actions.appendChild(open);
          }
          if (item.resource_type === "Announcement") {
            const openAnnouncement = document.createElement("button");
            openAnnouncement.type = "button";
            openAnnouncement.className = "ct-help-action-button";
            openAnnouncement.textContent = "Open announcements";
            openAnnouncement.addEventListener("click", async function () {
              if (!item.is_read) {
                try {
                  await window.CleanTrackApi.patch("notifications/" + item.id + "/read", {});
                } catch (_) {}
              }
              if (dialog.close) dialog.close(); else dialog.removeAttribute("open");
              const role = String(auth.getCurrentUser()?.role || "").toLowerCase();
              navigation.setActivePage(role === "admin" ? "announcements" : "team-channel");
              refreshNotificationBadge();
            });
            actions.appendChild(openAnnouncement);
          }
          if (actions.childNodes.length) row.appendChild(actions);
          content.appendChild(row);
        });
        await refreshNotificationBadge();
      } catch (error) {
        content.replaceChildren();
        const message = document.createElement("p");
        message.textContent = error.message || "Notifications could not be loaded.";
        content.appendChild(message);
      }
    });
  }

  function bindLogoutButton() {
    const button = getElement("logout-button");

    if (!button) {
      return;
    }

    button.addEventListener("click", async function () {
      setLoading(true);

      try {
        await auth.logout();
        try {
          const user = auth.getCurrentUser?.();
          const greetingKey = "mechnar.workspace-greeting-shown." + String(user?.id ?? user?.email ?? "current").toLowerCase();
          sessionStorage.removeItem(greetingKey);
        } catch (_) {}
      } catch (error) {
        showMessage(
          error.message || "There was a problem signing out.",
          "error"
        );
      } finally {
        // A voluntary logout is an in-app account switch, not a fresh app
        // launch. Permanently dismiss any launch layer before showing login;
        // the MECHNAR welcome/Tap to Begin experience is reserved for a
        // genuine document/application start.
        const launchSplash = document.getElementById("cleantrack-launch-splash");
        if (launchSplash) launchSplash.remove();
        window.__MECHNAR_LAUNCH_AUTHORIZED__ = true;
        window.__MECHNAR_BEGIN_PENDING__ = false;
        state.started = false;
        showUnauthenticatedLayout();
        clearMessage();
        setLoading(false);
      }
    });
  }

function bindAvatarEditProfile() {
  if (window.__cleanTrackAvatarEditProfileBound) return;
  window.__cleanTrackAvatarEditProfileBound = true;

  const menu = getElement("profile-menu");
  const menuButton = getElement("profile-menu-button");

  function closeMenu() {
    if (menu) menu.hidden = true;
    if (menuButton) menuButton.setAttribute("aria-expanded", "false");
  }
  function openOrCloseMenu(event) {
    if (!menu || !menuButton) return;
    event.preventDefault();
    event.stopPropagation();
    const opening = menu.hidden;
    menu.hidden = !opening;
    menuButton.setAttribute("aria-expanded", opening ? "true" : "false");
  }
  async function openEditProfile(event) {
    event.preventDefault();
    event.stopPropagation();
    closeMenu();
    // Settings renders the Account panel by default; set the explicit hash before
    // navigating so the account owner lands directly on their editable profile.
    try { window.history.replaceState(null, "", "#settings-account"); } catch (_) {
      window.location.hash = "settings-account";
    }
    const nav = window.CleanTrackNavigation || navigation;
    if (!nav || typeof nav.setActivePage !== "function" || !nav.setActivePage("settings")) {
      window.location.hash = "settings-account";
      return;
    }
    window.setTimeout(function () {
      const settings = document.querySelector(".ct-settings-page");
      const accountPanel = settings && settings.querySelector('[data-settings-panel="account"]');
      if (accountPanel) {
        accountPanel.hidden = false;
        settings.querySelectorAll("[data-settings-panel]").forEach(function (panel) {
          if (panel !== accountPanel) panel.hidden = true;
        });
        settings.querySelectorAll("[data-settings-nav]").forEach(function (item) {
          const active = item.dataset.settingsNav === "account";
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-current", active ? "page" : "false");
        });
      }
    }, 0);
  }

  if (menuButton) menuButton.addEventListener("click", openOrCloseMenu);
  document.addEventListener("click", function(event) {
    const editButton = event.target.closest('[data-action="edit-profile"]');
    if (editButton) {
      openEditProfile(event);
      return;
    }
    if (menu && menuButton && !menu.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
  });
  document.addEventListener("keydown", function(event) {
    if (event.key === "Escape") closeMenu();
  });
}

function bindNavigation() {
  // App startup can run again after authentication transitions. Bind navigation
  // handlers only once so a single Settings click cannot trigger duplicate renders.
  if (window.__cleanTrackNavigationBound) return;
  window.__cleanTrackNavigationBound = true;
  window.addEventListener("cleantrack:navigate", function (event) {
    if (!event.detail || !event.detail.page) return;
    const pageId = event.detail.page;
    Promise.resolve().then(function () {
      return renderPage(pageId);
    }).catch(function (error) {
      console.error("MECHNAR page render failed:", pageId, error);
      const content = getElement("page-content");
      if (!content) return;
      content.replaceChildren();
      const panel = document.createElement("section");
      panel.className = "ct-page-render-recovery";
      panel.setAttribute("role", "alert");
      panel.innerHTML = '<h2></h2><p class="ct-page-render-error-copy"></p><button type="button" class="ct-page-render-retry">Retry page</button>';
      panel.querySelector("h2").textContent = (getElement("page-title") && getElement("page-title").textContent) || "Workspace";
      panel.querySelector(".ct-page-render-error-copy").textContent = "This page failed while rendering: " + String(error && error.message || error || "Unknown rendering error") + ". Your account and other pages remain available.";
      panel.querySelector(".ct-page-render-retry").addEventListener("click", function () {
        renderPage(pageId).catch(function (retryError) {
          console.error("MECHNAR page retry failed:", pageId, retryError);
        });
      });
      content.appendChild(panel);
    });
  });

  document.addEventListener("click", function (event) {
    const button = event.target.closest("[data-view]");
    if (!button) return;

    const view = button.dataset.view;
    const views = {
      "login": "login-view",
      "register": "register-view",
      "forgot-password": "forgot-password-view"
    };

    const targetId = views[view];
    if (!targetId) return;

    const authViews = [
      "login-view",
      "register-view",
      "forgot-password-view",
      "organization-view"
    ];

    authViews.forEach(function (id) {
      const element = document.getElementById(id);
      if (element) element.hidden = id !== targetId;
    });
  });
}

  function bindRegistrationForm() {
    const form = getElement("register-form");
    if (!form || form.dataset.bound === "true") return;
    form.dataset.bound = "true";

    const nameGroup = getElement("organization-name-group");
    const codeGroup = getElement("organization-code-group");
    const organizationName = getElement("register-organization-name");
    const organizationCode = getElement("register-organization-code");
    const invitationTokenInput = getElement("register-invitation-token");
    const invitationNotice = getElement("register-invitation-notice");
    const membershipMessageGroup = getElement("membership-message-group");
    const joinMessage = getElement("register-join-message");
    const emailInput = getElement("register-email");
    const phoneInput = getElement("register-phone");
    const message = getElement("register-message");
    const submit = getElement("register-submit");
    const roleInputs = Array.from(form.querySelectorAll('input[name="role"]'));
    let invitationRole = "";

    function clearInvitationContext() {
      invitationRole = "";
      roleInputs.forEach(input => { input.disabled = false; });
      if (invitationTokenInput) invitationTokenInput.value = "";
      if (emailInput) emailInput.readOnly = false;
      if (invitationNotice) invitationNotice.hidden = true;
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("invite");
        url.searchParams.delete("join");
        url.searchParams.delete("role");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      } catch (_) {}
    }

    function updateRoleFields() {
      const selected = form.querySelector('input[name="role"]:checked');
      const role = selected ? selected.value : "";
      const hasInvitation = Boolean(invitationTokenInput && invitationTokenInput.value);
      const isAdmin = role === "admin";
      const isJoining = role === "supervisor" || role === "staff" || role === "employee";
      if (nameGroup) nameGroup.hidden = !isAdmin;
      if (codeGroup) codeGroup.hidden = !isJoining || hasInvitation;
      if (membershipMessageGroup) membershipMessageGroup.hidden = !isJoining;
      if (organizationName) organizationName.required = isAdmin;
      if (organizationCode) organizationCode.required = isJoining && !hasInvitation;
      if (invitationNotice && hasInvitation) invitationNotice.hidden = false;
      if (submit) submit.textContent = isAdmin ? "Create organization" : hasInvitation ? "Submit join request" : "Request to join";
    }

    roleInputs.forEach(input => input.addEventListener("change", updateRoleFields));
    updateRoleFields();

    async function prefillInvitationFromUrl() {
      const params = new URLSearchParams(window.location.search);
      const token = params.get("invite");
      if (!invitationTokenInput) return;
      const loginView = getElement("login-view");
      const registerView = getElement("register-view");
      const forgotView = getElement("forgot-password-view");
      const organizationView = getElement("organization-view");
      const showRegistration = function () {
        if (loginView) loginView.hidden = true;
        if (registerView) registerView.hidden = false;
        if (forgotView) forgotView.hidden = true;
        if (organizationView) organizationView.hidden = true;
      };
      if (!token) {
        const joinCode = params.get("join");
        if (!joinCode || !organizationCode) return;
        organizationCode.value = joinCode;
        const requestedRoleRaw = String(params.get("role") || "").toLowerCase();
        const requestedRole = requestedRoleRaw === "employee" ? "staff" :
          (["supervisor", "staff"].includes(requestedRoleRaw) ? requestedRoleRaw : "supervisor");
        roleInputs.forEach(input => { input.checked = input.value === requestedRole; input.disabled = false; });
        if (invitationNotice) {
          invitationNotice.hidden = false;
          invitationNotice.textContent = "Organization join code loaded. This creates a pending request; an Admin must approve it before you can sign in.";
        }
        showRegistration();
        updateRoleFields();
        return;
      }
      invitationTokenInput.value = token;
      if (invitationNotice) {
        invitationNotice.hidden = false;
        invitationNotice.textContent = "Checking this invitation link…";
      }
      showRegistration();
      updateRoleFields();

      try {
        const response = await window.CleanTrackApi.get("invitations/resolve?token=" + encodeURIComponent(token));
        const invite = response.invitation || {};
        if (emailInput) {
          emailInput.value = invite.email || "";
          emailInput.readOnly = true;
        }
        invitationRole = String(invite.role || "").toLowerCase();
        roleInputs.forEach(input => { input.checked = input.value === invitationRole; input.disabled = input.value !== invitationRole; });
        if (invitationNotice) invitationNotice.textContent =
          "Invitation for " + (invite.organization_name || "your organization") +
          " · Requested role: " + (invite.role || "not specified") +
          ". " + (response.message || "An Admin must approve the join request.");
        updateRoleFields();
      } catch (error) {
        if (invitationTokenInput) invitationTokenInput.value = "";
        invitationRole = "";
        roleInputs.forEach(input => { input.disabled = false; });
        if (emailInput) emailInput.readOnly = false;
        if (invitationNotice) {
          invitationNotice.hidden = false;
          invitationNotice.textContent = (error.message || "This invitation link could not be verified.") +
            " You can still request to join using an organization code.";
        }
        updateRoleFields();
      }
    }
    prefillInvitationFromUrl();

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (message) {
        message.textContent = "";
        message.className = "form-message";
      }
      if (!form.reportValidity()) return;

      const data = new FormData(form);
      const role = String(data.get("role") || "").toLowerCase();
      if (!role) {
        if (message) {
          message.textContent = "Choose the role you are registering for.";
          message.className = "form-message error";
        }
        return;
      }

      if (submit) {
        submit.disabled = true;
        submit.textContent = role === "admin" ? "Creating organization…" : "Sending request…";
      }
      setLoading(true);
      try {
        const result = await auth.register({
          name: data.get("name"),
          email: data.get("email"),
          phone: data.get("phone"),
          membership_message: data.get("membership_message"),
          password: data.get("password"),
          role,
          organization_name: data.get("organization_name"),
          organization_code: data.get("organization_code"),
          invitation_token: data.get("invitation_token"),
          accept_terms: data.get("accept_terms") === "on"
        });

        clearInvitationContext();
        if (result.user && result.membershipStatus !== "pending") {
          try { localStorage.setItem(setupKey(result.user, "pending"), "1"); } catch (_) {}
          showAuthenticatedLayout(result.user);
          maybeShowFirstSetup(result.user);
          navigation.setActivePage(navigation.getDefaultPage(result.user.role) || "home");
          if (message) message.textContent = "";
          form.reset();
          updateRoleFields();
          return;
        }

        if (message) {
          message.textContent = result.message || "Your request was submitted.";
          message.className = "form-message success";
        }
        form.reset();
        updateRoleFields();
      } catch (error) {
        if (message) {
          message.textContent = error.message || "Unable to create the account. Please check the details and try again.";
          message.className = "form-message error";
        }
      } finally {
        setLoading(false);
        if (submit) {
          submit.disabled = false;
          updateRoleFields();
        }
      }
    });
  }

  function bindLoginForm() {
    const form = getElement("login-form");
    if (!form) return;

    // Two-stage recovery: request emailed code, then validate code and set a new password.
    const recoveryForm = getElement("forgot-password-form");
    if (recoveryForm && recoveryForm.dataset.bound !== "true") {
      recoveryForm.dataset.bound = "true";
      let recoveryStage = "request";
      recoveryForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const message = getElement("forgot-password-message");
        const submit = getElement("forgot-password-submit");
        const email = String(getElement("forgot-password-email")?.value || "").trim().toLowerCase();
        const codeField = getElement("reset-code-field");
        const newField = getElement("reset-new-password-field");
        const confirmField = getElement("reset-confirm-password-field");
        const codeInput = getElement("forgot-password-code");
        const newPasswordInput = getElement("forgot-password-new-password");
        const confirmPasswordInput = getElement("forgot-password-confirm-password");
        const setMessage = (text, kind) => {
          if (message) { message.textContent = text; message.className = "form-message " + (kind || ""); }
        };
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          setMessage("Enter a valid registered email address.", "error");
          return;
        }
        if (submit) { submit.disabled = true; submit.textContent = recoveryStage === "request" ? "Sending code…" : "Resetting password…"; }
        try {
          if (recoveryStage === "request") {
            await window.CleanTrackApi.post("auth/forgot-password", { email });
            recoveryStage = "reset";
            if (codeField) codeField.hidden = false;
            if (newField) newField.hidden = false;
            if (confirmField) confirmField.hidden = false;
            if (codeInput) { codeInput.required = true; codeInput.focus(); }
            if (newPasswordInput) newPasswordInput.required = true;
            if (confirmPasswordInput) confirmPasswordInput.required = true;
            if (submit) submit.textContent = "Reset password";
            setMessage("If an account exists for that email, a reset code has been sent. Check your inbox and spam folder. The code expires in 10 minutes.", "success");
          } else {
            const code = String(codeInput?.value || "").trim();
            const newPassword = String(newPasswordInput?.value || "");
            const confirmPassword = String(confirmPasswordInput?.value || "");
            if (!/^\d{6}$/.test(code)) throw new Error("Enter the six-digit code sent to your email.");
            if (newPassword.length < 8 || newPassword.length > 128) throw new Error("Your new password must be 8 to 128 characters.");
            if (newPassword !== confirmPassword) throw new Error("The passwords do not match.");
            const result = await window.CleanTrackApi.post("auth/reset-password", {
              email, code, new_password: newPassword
            });
            setMessage(result.message || "Password updated. You can now sign in.", "success");
            recoveryForm.reset();
            recoveryStage = "request";
            [codeField, newField, confirmField].forEach(el => { if (el) el.hidden = true; });
            [codeInput, newPasswordInput, confirmPasswordInput].forEach(el => { if (el) el.required = false; });
            if (submit) submit.textContent = "Send reset code";
            window.setTimeout(() => {
              const back = document.querySelector('[data-view="login"]');
              if (back) back.click();
            }, 1800);
          }
        } catch (error) {
          setMessage(error.message || "Password recovery failed. Please try again.", "error");
        } finally {
          if (submit) submit.disabled = false;
          if (submit && recoveryStage === "request") submit.textContent = "Send reset code";
          else if (submit && recoveryStage === "reset") submit.textContent = "Reset password";
        }
      });
    }

    if (form.dataset.loginBound === "true") return;
    form.dataset.loginBound = "true";
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      clearMessage();
      setLoading(true);

      const formData = new FormData(form);

      try {
        const user = await auth.login({
          email: formData.get("email"),
          password: formData.get("password")
        });

        state.started = true;
        try {
          const greetingIdentity = String(user?.id ?? user?.email ?? "current").toLowerCase();
          sessionStorage.setItem("mechnar.workspace-greeting-pending." + greetingIdentity, "1");
          sessionStorage.removeItem("mechnar.workspace-greeting-shown." + greetingIdentity);
        } catch (_) {}
        showAuthenticatedLayout(user);
        showMessage("You are now signed in.", "success");
        maybeShowFirstSetup(user);
      } catch (error) {
        // Give an actionable result for authentication failures instead of
        // collapsing rejected credentials, account restrictions and outages
        // into the same generic "login not working" message.
        const status = Number(error && error.status || 0);
        let message = error && error.message || "Unable to sign in. Please try again.";
        if (status === 401 || /invalid credentials/i.test(message)) {
          message = "Incorrect email or password. Check both details and try again.";
        } else if (status === 403 && /waiting for admin approval/i.test(message)) {
          message = "This staff account is awaiting Admin approval. Ask your workspace Admin to approve it.";
        } else if (status === 403 && /inactive/i.test(message)) {
          message = "This staff account is inactive. Ask your workspace Admin to reactivate it.";
        } else if (status === 0) {
          message = /timed out/i.test(message)
            ? "The server is taking too long to respond. It may be waking up; please retry."
            : "MECHNAR could not reach the login server. Check your connection and retry.";
        }
        showMessage(message, "error");
      } finally {
        setLoading(false);
      }
    });
  }

  async function start() {
    if (state.started) {
      return;
    }

    state.started = true;

    // A signed-in session is valid only for the local calendar day on which
    // the user authenticated. If MECHNAR remains open across midnight, reload
    // into the launch screen; auth.restoreSession() will reject yesterday's
    // token and show the login view after Tap to Begin.
    if(!window.__MECHNAR_DAY_ROLLOVER_GUARD__){
      window.__MECHNAR_DAY_ROLLOVER_GUARD__=true;
      const localDay=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
      const openedDay=localDay();
      let rolloverReloading=false;
      const reloadAtDayChange=()=>{
        if(rolloverReloading||localDay()===openedDay)return;
        rolloverReloading=true;
        window.location.reload();
      };
      const scheduleMidnightCheck=()=>{
        const now=new Date();
        const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,0,1,0);
        window.setTimeout(()=>{
          reloadAtDayChange();
          scheduleMidnightCheck();
        },Math.max(1000,midnight.getTime()-now.getTime()));
      };
      scheduleMidnightCheck();
      document.addEventListener("visibilitychange",()=>{if(!document.hidden)reloadAtDayChange();});
      window.addEventListener("focus",reloadAtDayChange);
      window.addEventListener("pageshow",reloadAtDayChange);
    }

    // Keep optional page/UI initializers from aborting the launch flow.
    [
      bindFooterHelp,
      bindNotificationsButton,
      bindLoginForm,
      bindRegistrationForm,
      bindLogoutButton,
      bindNavigation,
      bindAvatarEditProfile
    ].forEach(function (initializer) {
      if (typeof initializer !== "function") return;
      try { initializer(); } catch (error) {
        console.error("MECHNAR initializer failed:", error);
      }
    });
    if (!state.notificationPollingStarted) {
      state.notificationPollingStarted = true;
      window.setInterval(function () {
        try { refreshNotificationBadge(); refreshAnnouncementBadge(); }
        catch (error) { console.warn("MECHNAR notification refresh failed:", error); }
      }, 30000);
    }

    // Resolve authentication behind the interactive title screen. Entry is
    // user-controlled: tap/click anywhere or press Enter.
    const splash = document.getElementById("cleantrack-launch-splash");
    let launchUser = (auth.getCurrentUser && auth.getCurrentUser()) || null;
    let launchReady = false;
    let launchDelayElapsed = false;
    let launchEntryPending = false;
    let launchFinished = false;
    const finishLaunch = function () {
      if (launchFinished || !splash || !splash.isConnected || !launchReady || !launchDelayElapsed || window.__MECHNAR_LAUNCH_AUTHORIZED__ !== true) return;
      launchFinished = true;

      // Resolve the latest same-day identity once, prepare exactly one target
      // screen underneath the splash, then reveal it in the same frame.
      const currentUser = (auth.getCurrentUser && auth.getCurrentUser()) || launchUser || null;
      try {
        if (currentUser) {
          setVisible(getElement("auth-view"), false);
          showAuthenticatedLayout(currentUser, true);
        } else {
          setVisible(getElement("workspace-view"), false);
          showUnauthenticatedLayout();
        }
      } catch (layoutError) {
        console.error("MECHNAR could not finish launch routing:", layoutError);
        const workspace = getElement("workspace-view");
        const authView = getElement("auth-view");
        if (currentUser && workspace) {
          setVisible(authView, false);
          showAuthenticatedLayout(currentUser, true);
        } else {
          setVisible(workspace, false);
          setVisible(authView, true);
          setVisible(getElement("login-view"), true);
        }
      }

      // The destination is now ready behind the launch layer. Fade only the
      // launch layer; never expose an intermediate login/workspace frame.
      splash.classList.add("ct-launch-exiting");
      const removeSplash = function () {
        if (splash.isConnected) splash.remove();
      };
      splash.addEventListener("transitionend", function (event) {
        if (event.target === splash && event.propertyName === "opacity") removeSplash();
      }, { once: true });
      window.setTimeout(removeSplash, 560);
    };
    // Create audio only after a real user gesture. Some browsers keep an
    // AudioContext created during page load permanently suspended on first play.
    let launchAudioContext = null;
    const playLaunchChime = function () {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        if (!launchAudioContext || launchAudioContext.state === "closed") {
          launchAudioContext = window.__MECHNAR_LAUNCH_AUDIO_CONTEXT__ || new AudioContextClass({ latencyHint: "interactive" });
          window.__MECHNAR_LAUNCH_AUDIO_CONTEXT__ = launchAudioContext;
        }
        const context = launchAudioContext;
        const play = function () {
          // Do not wait for state === running: that check was dropping the
          // first tap's sound while resume() was still resolving. Nodes can be
          // scheduled on the suspended audio clock and play as it resumes.
          const now = context.currentTime;
          const master = context.createGain();
          const compressor = context.createDynamicsCompressor();
          master.gain.setValueAtTime(0.24, now);
          master.gain.setTargetAtTime(0.0001, now + 1.05, 0.24);
          compressor.threshold.setValueAtTime(-20, now);
          compressor.knee.setValueAtTime(18, now);
          compressor.ratio.setValueAtTime(4, now);
          master.connect(compressor);
          compressor.connect(context.destination);
          [
            { hz: 174.61, delay: 0, duration: 1.20, level: 0.22, type: "sine" },
            { hz: 261.63, delay: 0, duration: 1.05, level: 0.13, type: "sine" },
            { hz: 349.23, delay: 0, duration: 0.90, level: 0.075, type: "triangle" },
            { hz: 233.08, delay: 0, duration: 0.85, level: 0.045, type: "sine" }
          ].forEach(function (tone) {
            const oscillator = context.createOscillator();
            const envelope = context.createGain();
            const startAt = now + tone.delay;
            oscillator.type = tone.type;
            oscillator.frequency.setValueAtTime(tone.hz, startAt);
            envelope.gain.setValueAtTime(0.0001, startAt);
            envelope.gain.exponentialRampToValueAtTime(tone.level, startAt + 0.006);
            envelope.gain.setTargetAtTime(0.0001, startAt + tone.duration * 0.55, 0.22);
            oscillator.connect(envelope);
            envelope.connect(master);
            oscillator.start(startAt);
            oscillator.stop(startAt + tone.duration);
          });
          window.setTimeout(function () {
            try { master.disconnect(); compressor.disconnect(); } catch (_) {}
          }, 1900);
        };
        // Schedule the sound synchronously inside pointerdown/keydown.
        // If the context is suspended, the nodes wait on its audio clock and
        // begin as soon as resume() is accepted; we do not wait for its promise.
        if (context.state !== "running") {
          const resumeResult = context.resume();
          if (resumeResult && typeof resumeResult.catch === "function") {
            resumeResult.catch(function (error) {
              console.warn("MECHNAR launch audio could not resume:", error);
            });
          }
        }
        play();
      } catch (error) {
        console.warn("MECHNAR launch audio is unavailable:", error);
      }
    };
    const enterApplication = function () {
      if (launchEntryPending || !splash || !splash.isConnected || window.__MECHNAR_LAUNCH_AUTHORIZED__ !== true || !splash.classList.contains("ct-launch-title-active")) return;
      // The visible CTA is the authority to begin. Do not block entry on an
      // animation class: reduced-motion, slow rendering or CSS timing must not
      // leave the user trapped on the launch screen.
      launchEntryPending = true;
      splash.classList.add("ct-launch-preparing");
      const beginButton = splash.querySelector(".ct-launch-begin");
      if (beginButton) {
        beginButton.textContent = "PREPARING MECHNAR";
        beginButton.setAttribute("aria-label", "Preparing MECHNAR");
      }
      window.setTimeout(function () {
        if (!splash.isConnected) return;
        launchDelayElapsed = true;
        finishLaunch();
      }, 1800);
    };
    window.__MECHNAR_BEGIN_HANDLER__ = function () {
      if (window.__MECHNAR_LAUNCH_AUTHORIZED__ !== true || !splash || !splash.isConnected || !splash.classList.contains("ct-launch-title-active")) return;
      if (window.__MECHNAR_TAP_SOUND_PLAYED__) {
        window.__MECHNAR_TAP_SOUND_PLAYED__ = false;
      } else {
        playLaunchChime();
      }
      enterApplication();
    };
    if (window.__MECHNAR_BEGIN_PENDING__ && window.__MECHNAR_LAUNCH_AUTHORIZED__ === true) {
      window.__MECHNAR_BEGIN_PENDING__ = false;
      window.__MECHNAR_BEGIN_HANDLER__();
    }
    if (splash) {
      document.addEventListener("keydown", function (event) {
        if ((event.key === "Enter" || event.key === " ") && !event.altKey && !event.ctrlKey && !event.metaKey && splash.isConnected) {
          event.preventDefault();
          window.__MECHNAR_BEGIN_HANDLER__();
        }
      });
    }
    setLoading(false);

    // Resolve today's session behind the welcome screen. This never opens the
    // workspace by itself; finishLaunch() still requires the user's Tap to Begin.
    let restoreTimer = null;
    let sessionRestorePromise = null;
    try {
      sessionRestorePromise = auth.restoreSession();
      const restoredUser = await Promise.race([
        sessionRestorePromise,
        new Promise(function (resolve) {
          restoreTimer = window.setTimeout(function () { resolve(null); }, 7000);
        })
      ]);
      launchUser = (auth.getCurrentUser && auth.getCurrentUser()) || restoredUser || null;
    } catch (restoreError) {
      console.warn("MECHNAR same-day session check failed:", restoreError);
      launchUser = (auth.getCurrentUser && auth.getCurrentUser()) || null;
    } finally {
      if (restoreTimer) window.clearTimeout(restoreTimer);
      launchReady = true;
      // Resolve authentication behind the title screen, but keep entry
      // explicitly user-controlled through Tap to Begin.
      // A valid same-day session authorizes the handoff without skipping it.
      window.__MECHNAR_LAUNCH_AUTHORIZED__ = true;
      if (launchDelayElapsed) finishLaunch();

      // If the server check finishes after the fallback, update the pending
      // session decision without opening or changing screens before Tap to Begin.
      if (sessionRestorePromise) {
        sessionRestorePromise.then(function (restoredUser) {
          if (!launchFinished) {
            launchUser = (auth.getCurrentUser && auth.getCurrentUser()) || restoredUser || null;
          }
        }).catch(function (restoreError) {
          console.warn("MECHNAR delayed session check failed:", restoreError);
        });
      }
    }
  }

  (function installPageRecoveryStyles(){
    if(document.getElementById("ct-page-render-recovery-style"))return;
    const style=document.createElement("style");style.id="ct-page-render-recovery-style";
    style.textContent=".ct-page-render-recovery{max-width:760px;margin:42px auto;padding:28px 30px;border:1px solid var(--border-color,#34445d);border-radius:14px;background:var(--panel-bg,#101d30);color:var(--text-color,#edf2fa)}.ct-page-render-recovery h2{margin:0 0 10px}.ct-page-render-recovery p{color:var(--muted-text,#aab7c9);line-height:1.6}.ct-page-render-retry{margin-top:12px;padding:10px 18px;border:1px solid #5279a6;border-radius:8px;background:#17385c;color:#fff;font-weight:650;cursor:pointer}";
    document.head.appendChild(style);
  })();

  window.CleanTrackApp = Object.freeze({
    start: start,
    renderPage: renderPage,
    showMessage: showMessage,
    getState: function () {
      return { ...state };
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, {
      once: true
    });
  } else {
    start();
  }
})();