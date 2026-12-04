// Keeps a snapshot of the links in the most recent non-collapsed selection.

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
let lastSelected = false;
let snapshotTimer = null;

document.addEventListener("selectionchange", () => {
  clearTimeout(snapshotTimer);
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed && sel.toString().trim()) lastSelected = true;
  snapshotTimer = setTimeout(() => {
    const links = collectLinks();
    if (links.length) snapshot = links;
  }, 200);
});

browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "getLinks") {
    const live = collectLinks();
    if (live.length) return Promise.resolve({ links: live, live: true });
    if (snapshot.length && lastSelected) return Promise.resolve({ links: snapshot, live: false });
    return Promise.resolve({ links: [], live: false });
  }
  if (msg.type === "getSelInfo") {
    const sel = window.getSelection();
    return Promise.resolve({
      collapsed: !sel || sel.isCollapsed,
      selectedTextLength: sel ? sel.toString().length : 0,
      liveLinks: collectLinks().length,
      snapshotLinks: snapshot.length,
      pageUrl: location.href,
      anchorCount: document.querySelectorAll("a[href]").length
    });
  }
  return undefined;
});
