// Keeps a snapshot of the links in the most recent non-collapsed selection,
// so the extension can still act on it after focus moved to a popup, and
// answers link requests from the background script.

const PAGE_EXT = /\.(jpe?g|png|gif|webp|svg|bmp|avif|ico|pdf|zip|rar|7z|gz|tar|mp[34]|m4a|wav|ogg|webm|mov|docx?|xlsx?|pptx?|csv|txt|epub|exe|dmg|apk)(\?|#|$)/i;

function collectLinks() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed) return [];
  const anchors = new Set();
  for (let i = 0; i < sel.rangeCount; i++) {
    const range = sel.getRangeAt(i);
    const frag = range.cloneContents();
    if (frag.querySelectorAll) frag.querySelectorAll("a[href]").forEach(a => anchors.add(a));
    document.querySelectorAll("a[href]").forEach(a => {
      if (range.intersectsNode(a)) anchors.add(a);
    });
  }
  const urls = new Set();
  for (const a of anchors) {
    let u;
    try { u = new URL(a.getAttribute("href"), location.href); } catch (e) { continue; }
    if (u.protocol !== "http:" && u.protocol !== "https:") continue;
    if (PAGE_EXT.test(u.pathname)) continue;
    u.hash = "";
    urls.add(u.href);
  }
  return [...urls];
}

let snapshot = [];

// Remember the links of the last real (non-collapsed) selection.
let snapshotTimer = null;
document.addEventListener("selectionchange", () => {
  clearTimeout(snapshotTimer);
  snapshotTimer = setTimeout(() => {
    const links = collectLinks();
    if (links.length) snapshot = links;
  }, 200);
});

// Remember the last plain selection position too, for pages without links.
let lastSelected = false;
document.addEventListener("selectionchange", () => {
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed && sel.toString().trim()) lastSelected = true;
});

browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "getLinks") {
    const live = collectLinks();
    if (live.length) return Promise.resolve({ links: live, live: true });
    if (snapshot.length && lastSelected) return Promise.resolve({ links: snapshot, live: false });
    return Promise.resolve({ links: [], live: false });
  }
  return undefined;
});
