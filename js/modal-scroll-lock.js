(function () {
  "use strict";
  const selectors = [
    ".mt-overlay", ".modal-backdrop", "#app-modal[open]", ".app-modal[open]",
    ".filter-modal:not([hidden])", '[role="dialog"][aria-modal="true"]'
  ];
  let locked = false, previous = null, frame = 0;
  function visible(el) {
    if (!el || !el.isConnected) return false;
    const cs = getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden" &&
      Number(cs.opacity || 1) !== 0 &&
      (el.getClientRects().length > 0 || el.matches("dialog[open]"));
  }
  function hasPanel() {
    return selectors.some(sel => [...document.querySelectorAll(sel)].some(visible));
  }
  function lock() {
    if (locked || !document.body) return;
    locked = true;
    const b = document.body, h = document.documentElement;
    previous = { bodyOverflow:b.style.overflow, htmlOverflow:h.style.overflow,
      bodyOverscroll:b.style.overscrollBehavior, htmlOverscroll:h.style.overscrollBehavior };
    h.style.overflow = "hidden";
    b.style.overflow = "hidden";
    h.style.overscrollBehavior = "none";
    b.style.overscrollBehavior = "none";
  }
  function unlock() {
    if (!locked || !previous) return;
    const b = document.body, h = document.documentElement, p = previous;
    b.style.overflow=p.bodyOverflow; h.style.overflow=p.htmlOverflow;
    b.style.overscrollBehavior=p.bodyOverscroll; h.style.overscrollBehavior=p.htmlOverscroll;
    locked = false; previous = null;
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => hasPanel() ? lock() : unlock());
  }
  function start() {
    new MutationObserver(sync).observe(document.body, {
      subtree:true, childList:true, attributes:true,
      attributeFilter:["class","style","open","hidden","aria-hidden"]
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") setTimeout(sync, 0);
    }, true);
    document.addEventListener("click", e => {
      if (e.target.closest(".mt-close,[data-action='close-modal'],[data-modal-close],.modal-close,.close-modal,[data-summary-close],[data-close],[data-mw-activity-close]"))
        setTimeout(sync, 0);
    }, true);
    sync();
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", start, {once:true});
  else start();
})();
