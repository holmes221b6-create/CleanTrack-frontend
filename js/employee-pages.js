/* MECHNAR Employee page shells.
   These establish the Employee navigation destinations and visual page frame.
   Page-specific data and workflows will be connected in the next implementation pass. */
(function () {
  "use strict";

  const pages = {
    "my-desk": {
      title: "My Desk",
      eyebrow: "EMPLOYEE HOME",
      description: "Your personal starting point for assigned work, updates and information that needs your attention."
    },
    "qr-scanner": {
      title: "QR Scanner",
      eyebrow: "WORK VERIFICATION",
      description: "Scan an authorized operation, location or zone code. Scanning and validation behavior will be configured next."
    },
    "my-team": {
      title: "My Team",
      eyebrow: "TEAM DIRECTORY",
      description: "Your assigned team, Supervisor, permitted team contacts and shared coordination information."
    },
    "my-performance": {
      title: "My Performance",
      eyebrow: "PERSONAL PERFORMANCE",
      description: "Your own evidence-based work metrics, review outcomes and performance history."
    }
  };

  function render(root, pageId, user) {
    if (!root) return;
    const config = pages[pageId];
    if (!config) return false;

    const page = document.createElement("section");
    page.className = "ct-employee-page";
    page.dataset.employeePage = pageId;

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
    description.textContent = config.description;

    copy.append(eyebrow, title, description);
    header.appendChild(copy);

    if (pageId === "my-desk" && user) {
      const identity = document.createElement("div");
      identity.className = "ct-employee-desk-identity";
      identity.textContent = user.name || user.email || "Employee";
      header.appendChild(identity);
    }

    const canvas = document.createElement("div");
    canvas.className = "ct-employee-page-canvas";
    canvas.setAttribute("aria-label", config.title + " content area");

    if (pageId === "my-desk") {
      canvas.classList.add("ct-employee-desk-canvas");
      const note = document.createElement("p");
      note.className = "ct-employee-build-note";
      note.textContent = "My Desk is the Employee home. Its dashboard sections and live data will be defined next.";
      canvas.appendChild(note);
    } else {
      const note = document.createElement("p");
      note.className = "ct-employee-build-note";
      note.textContent = "Page structure is in place. Its sections, data and actions will be defined next.";
      canvas.appendChild(note);
    }

    page.append(header, canvas);
    root.replaceChildren(page);
    return true;
  }

  window.MechnarEmployeePages = Object.freeze({ render });
})();
