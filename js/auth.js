
/* =========================================
   CleanTrack - Authentication Client
   File: js/auth.js
   ========================================= */

(function () {
  "use strict";

  const api = window.CleanTrackApi;

  if (!api) {
    throw new Error(
      "CleanTrackApi is missing. Load js/api.js before js/auth.js."
    );
  }

  let currentUser = null;
  // Prevent a slow startup session check from overwriting a newer sign-in.
  let authStateVersion = 0;
  let authToken = "";
  let refreshToken = "";

  function persistToken(token) {
    authToken = String(token || "");
    try {
      if (authToken) window.localStorage.setItem("cleantrack_token", authToken);
      else window.localStorage.removeItem("cleantrack_token");
    } catch (error) {
      // Keep the in-memory token for the current page when storage is unavailable.
    }
  }

  function persistRefreshToken(token) {
    refreshToken = String(token || "");
    try {
      if (refreshToken) window.localStorage.setItem("cleantrack_refresh_token", refreshToken);
      else window.localStorage.removeItem("cleantrack_refresh_token");
    } catch (error) {
      // Keep the in-memory refresh token for the current page if storage is unavailable.
    }
  }

  function getRefreshToken() {
    if (refreshToken) return refreshToken;
    try {
      refreshToken = window.localStorage.getItem("cleantrack_refresh_token") || "";
    } catch (error) {
      refreshToken = "";
    }
    return refreshToken;
  }

  function setAuthToken(token) {
    persistToken(token);
  }

  function getAuthToken() {
    if (authToken) return authToken;
    try {
      authToken = window.localStorage.getItem("cleantrack_token") || "";
    } catch (error) {
      authToken = "";
    }
    return authToken;
  }

function normalizeUser(user) {
  if (!user || typeof user !== "object") {
    return null;
  }

  const organization =
    user.organization ??
    user.organization_name ??
    user.organizationName ??
    user.data?.organization ??
    null;

  const organizationName =
    user.organization_name ||
    user.organizationName ||
    (typeof organization === "object"
      ? organization?.name
      : organization) ||
    "";

  return {
    id: user.id ?? user.user_id ?? user.userId ?? null,
    name: user.name || user.full_name || "",
    email: user.email || "",
    phone: user.phone || "",
    preferences: user.preferences && typeof user.preferences === "object" ? user.preferences : {},
    account_status: user.account_status || "",
    created_at: user.created_at || null,
    email_verified: Boolean(user.email_verified ?? user.emailVerified),
    role: (String(user.role || "").trim().toLowerCase() === "staff" ? "employee" : String(user.role || "").trim().toLowerCase()),

    organizationId:
      user.organization_id ??
      user.organizationId ??
      (typeof organization === "object"
        ? organization?.id
        : null) ??
      null,

    organization_name: String(organizationName).trim(),
    organizationName: String(organizationName).trim(),
    organization:
      typeof organization === "object"
        ? organization
        : organizationName || null,

    teamId: user.team_id ?? user.teamId ?? null,
    avatarUrl: user.avatar_url || user.avatarUrl || null,
    emailVerified: Boolean(
      user.email_verified ?? user.emailVerified
    )
  };
}

  async function login(credentials) {
    validateCredentials(credentials);
    const loginVersion = ++authStateVersion;

    const response = await api.post("auth/login", {
      email: credentials.email.trim().toLowerCase(),
      password: credentials.password
    });
    if (loginVersion !== authStateVersion) {
      throw new Error("This sign-in attempt was superseded. Please sign in again.");
    }

    persistToken(response.token || response.data?.token || "");
    persistRefreshToken(response.refresh_token || response.data?.refresh_token || "");
    currentUser = normalizeUser(
      response.user || response.data?.user
    );

    if (currentUser) {
      try { window.localStorage.setItem("mechnar.cached-user.v1", JSON.stringify(currentUser)); } catch (_) {}
      currentUser.first_login = Boolean(response.first_login ?? response.data?.first_login);
      try {
        const firstKey = "mechnar.first-login." + String(currentUser.id || "").toLowerCase();
        if (currentUser.first_login) window.sessionStorage.setItem(firstKey, "1");
        else window.sessionStorage.removeItem(firstKey);
      } catch (_) {}
    }

    if (!currentUser) {
      throw new Error(
        "The server response did not include a valid user."
      );
    }

    // Load this user's saved theme and locale as soon as authentication succeeds.
    if (typeof window.CleanTrackPreferences?.setUser === "function") { window.CleanTrackPreferences.setUser(currentUser.id); }
    markLoginDay();
    markActive();
    emitAuthEvent("cleantrack:login", currentUser);
    return currentUser;
  }

  async function register(details) {
    const registerVersion = ++authStateVersion;
    if (!details || typeof details !== "object") {
      throw new Error("Registration details are required.");
    }

    const name = String(
  details.name || details.full_name || details.fullName || ""
).trim();
    const email = String(details.email || "").trim().toLowerCase();
    const password = String(details.password || "");
    const role = String(details.role || "").toLowerCase();

    if (!name) {
      throw new Error("Please enter your full name.");
    }

    if (!isValidEmail(email)) {
      throw new Error("Please enter a valid email address.");
    }

    if (password.length < 8) {
      throw new Error(
        "Your password must contain at least 8 characters."
      );
    }

    if (!["admin", "supervisor", "staff"].includes(role)) {
      throw new Error("Please select a valid registration role.");
    }
    
    const payload = {
  full_name: name,
  email: email,
  password: password,
  role: role,
  accept_terms: details.accept_terms === true
};
 

    if (details.phone) {
      payload.phone = String(details.phone).trim();
    }

    if (details.invitation_token) {
      payload.invitation_token = String(details.invitation_token).trim();
    }

    if (details.membership_message) {
      payload.message = String(details.membership_message).trim();
    }

    if (details.organization_name) {
      payload.organization_name =
        String(details.organization_name).trim();
    }

    if (details.organization_code) {
      payload.organization_code =
        String(details.organization_code).trim();
    }

    const response = await api.post("auth/register", payload);
    if (registerVersion !== authStateVersion) {
      throw new Error("This registration attempt was superseded. Please try again.");
    }
    const user = response.user || response.data?.user || null;
    const token = response.token || response.data?.token || "";

    if (token) {
      persistToken(token);
      currentUser = normalizeUser(user);
      markLoginDay();
      if (currentUser) {
        const firstKey = "mechnar.first-login." + String(currentUser.id || "").toLowerCase();
        try { currentUser.first_login = window.sessionStorage.getItem(firstKey) === "1"; } catch (_) { currentUser.first_login = false; }
      }
      emitAuthEvent("cleantrack:register", currentUser);
    } else {
      // Supervisors and employees stay signed out until their membership is approved.
      currentUser = null;
      persistToken("");
    }

    return {
      user: currentUser,
      pendingUser: token ? null : user,
      membershipStatus: response.membership_status || user?.membership_status || (token ? "approved" : "pending"),
      organization: response.organization || null,
      message: response.message || "Registration request received."
    };
  }

  async function logout() {
    ++authStateVersion;
    try {
      await api.post("auth/logout", {});
    } finally {
      currentUser = null;
      persistToken("");
      persistRefreshToken("");
      try { window.localStorage.removeItem(SESSION_LAST_ACTIVE_KEY); window.localStorage.removeItem(SESSION_AUTH_DAY_KEY); window.localStorage.removeItem("mechnar.cached-user.v1"); } catch (_) {}
      emitAuthEvent("cleantrack:logout", null);
    }
  }

  const SESSION_LAST_ACTIVE_KEY = "cleantrack_last_active_at";
  const SESSION_AUTH_DAY_KEY = "mechnar.authenticated-day.v1";
  function localCalendarDay(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
  function markLoginDay(){try{window.localStorage.setItem(SESSION_AUTH_DAY_KEY,localCalendarDay());}catch(_){}}


  function markActive() {
    if (!getAuthToken()) return;
    try { window.localStorage.setItem(SESSION_LAST_ACTIVE_KEY, String(Date.now())); } catch (_) {}
  }

  let lastActivityWrite = 0;
  function recordUserActivity() {
    if (!getAuthToken()) return;
    const now = Date.now();
    if (now - lastActivityWrite < 60000) return;
    lastActivityWrite = now;
    markActive();
  }
  ["click", "keydown", "pointerdown", "touchstart", "input"].forEach(function (eventName) {
    document.addEventListener(eventName, recordUserActivity, { passive: true });
  });

  async function restoreSession() {
    const restoreVersion = authStateVersion;
    try {
      const token = getAuthToken();
      if (token) {
        let authenticatedDay = "";
        try { authenticatedDay = window.localStorage.getItem(SESSION_AUTH_DAY_KEY) || ""; } catch (_) {}
        // Existing sessions without a day marker are grandfathered for today.
        if (!authenticatedDay) markLoginDay();
        else if (authenticatedDay !== localCalendarDay()) {
          currentUser = null;
          persistToken("");
          persistRefreshToken("");
          try { window.localStorage.removeItem(SESSION_LAST_ACTIVE_KEY); window.localStorage.removeItem(SESSION_AUTH_DAY_KEY); } catch (_) {}
          emitAuthEvent("cleantrack:session-expired", null);
          return null;
        }
      }
      const response = await api.get("auth/me");
      // A login/register/logout started while this request was in flight.
      // Its result is newer and must win over this stale startup response.
      if (restoreVersion !== authStateVersion) return currentUser;
      const user = response.user || response.data?.user || null;

      currentUser = normalizeUser(user);
      if (currentUser) {
        try { window.localStorage.setItem("mechnar.cached-user.v1", JSON.stringify(currentUser)); } catch (_) {}
      }

      // Apply the signed-in user's saved preferences on every restored session.
      if (currentUser) {
        if (typeof window.CleanTrackPreferences?.setUser === "function") window.CleanTrackPreferences.setUser(currentUser.id);
        markActive();
      }
      emitAuthEvent("cleantrack:session-restored", currentUser);
      return currentUser;
    } catch (error) {
      // Never let a stale restore failure clear a successful newer login.
      if (restoreVersion !== authStateVersion) return currentUser;
      if (error.status === 401) {
        // A same-day sign-in remains valid for the user's local calendar day.
        // If the API cannot restore the access token on app startup, retain the
        // cached identity and credentials instead of unexpectedly showing the
        // login form. The next protected API request can still attempt refresh.
        try {
          const authenticatedDay = window.localStorage.getItem(SESSION_AUTH_DAY_KEY) || "";
          const cached = JSON.parse(window.localStorage.getItem("mechnar.cached-user.v1") || "null");
          if (authenticatedDay === localCalendarDay() && getAuthToken() && cached) {
            currentUser = normalizeUser(cached);
          } else {
            currentUser = null;
            persistToken("");
            persistRefreshToken("");
          }
        } catch (_) { currentUser = null; }
      } else if (error.status === 403) {
        currentUser = null;
        persistToken("");
        persistRefreshToken("");
      } else {
        // A temporary network/API outage must not turn a valid same-day
        // authenticated session into a login screen.
        try {
          const cached = JSON.parse(window.localStorage.getItem("mechnar.cached-user.v1") || "null");
          currentUser = normalizeUser(cached);
        } catch (_) { currentUser = null; }
      }

      if (error.status !== 401 && error.status !== 403) {
        console.warn(
          "CleanTrack session could not be checked:",
          error.message
        );
      }

      return null;
    }
  }

  function getCurrentUser() {
    return currentUser;
  }

  function isAuthenticated() {
    return currentUser !== null;
  }

  function hasRole(...roles) {
    if (!currentUser) {
      return false;
    }

    return roles
      .map(function (role) {
        return String(role).toLowerCase();
      })
      .includes(currentUser.role);
  }

  function validateCredentials(credentials) {
    if (!credentials || typeof credentials !== "object") {
      throw new Error("Please enter your login details.");
    }

    if (!isValidEmail(String(credentials.email || "").trim())) {
      throw new Error("Please enter a valid email address.");
    }

    if (!credentials.password) {
      throw new Error("Please enter your password.");
    }
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function emitAuthEvent(name, user) {
    window.dispatchEvent(
      new CustomEvent(name, {
        detail: { user: user }
      })
    );
  }

  window.CleanTrackAuth = Object.freeze({
    login: login,
    register: register,
    logout: logout,
    restoreSession: restoreSession,
    getCurrentUser: getCurrentUser,
    getAuthToken: getAuthToken,
    getRefreshToken: getRefreshToken,
    setAuthToken: setAuthToken,
    isAuthenticated: isAuthenticated,
    hasRole: hasRole
  });
})();
