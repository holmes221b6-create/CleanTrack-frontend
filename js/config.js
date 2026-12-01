
/* CleanTrack frontend configuration */
(function () {
  "use strict";

  const DEFAULT_API_URL = "https://cleantrack-1-bpy6.onrender.com/api";

  const apiBaseUrl = (
    window.CLEANTRACK_API_URL || DEFAULT_API_URL
  ).replace(/\/+$/, "");

  window.CleanTrackConfig = Object.freeze({
    appName: "CleanTrack",
    appVersion: "1.0.0",
    apiBaseUrl: apiBaseUrl,
    requestTimeoutMs: 60000,
    defaultLanguage: "en",
    supportedLanguages: ["en", "es", "ar", "hi", "ur", "zh"],
    roles: {
      ADMIN: "admin",
      SUPERVISOR: "supervisor",
      STAFF: "staff"
    },
    operationStatuses: [
      "Created",
      "Assigned",
      "Pending",
      "In Progress",
      "Submitted",
      "Approved",
      "Rejected",
      "Cancelled",
      "Overdue"
    ],
    isProduction: window.location.protocol === "https:"
  });
})();