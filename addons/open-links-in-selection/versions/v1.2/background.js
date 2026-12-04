// Open every page link inside the page selection in new background tabs,
// spaced out by a configurable delay. Configurable via popup or right-click menu.

const DEFAULTS = { delay: 2, maxTabs: 25 };
let cancelOpening = false;

const COLLECT = `
  (() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return [];
    const anchors = new Set();
    for (let i = 0; i < sel.rangeCount; i++) {
      const range = sel.getRangeAt(i);
      range.cloneContents().querySelectorAll("a[href]").forEach(a => anchors.add(a));
      document.querySelectorAll("a[href]").forEach(a => {
        if (range.intersectsNode(a)) anchors.add(a);
      });
    }
    const urls = [];
    for (const a of anchors) {
      let u;
      try { u = new URL(a.getAttribute("href"), location.href); } catch (e) { continue; }
      if (u.protocol !== "http:" && u.protocol !== "https:") continue;
      if (/\\.(jpe?g|png|gif|webp|svg|bmp|avif|ico|pdf|zip|rar|7z|gz|tar|mp[34]|m4a|wav|ogg|webm|mov|docx?|xlsx?|pptx?|csv|txt|epub|exe|dmg|apk)(\\?|#|$)/i.test(u.pathname)) continue;
      u.hash = "";
      urls.push(u.href);
    }
    return [...new Set(urls)];
  })();
`;

async function getConfig() {
  return Object.assign({}, DEFAULTS, await browser.storage.local.get(DEFAULTS));
}

async function countLinks(tab) {
  try {
    const r = await browser.tabs.executeScript(tab.id, { code: COLLECT });
    return (r[0] || []).length;
  } catch (e) { return 0; }
}

browser.menus.create({
  id: "open-links-in-selection",
  title: "Open all links in selection",
  contexts: ["selection"]
});

browser.menus.onShown.addListener(async (info, tab) => {
  if (!info.contexts.includes("selection")) return;
  const count = await countLinks(tab);
  browser.menus.update("open-links-in-selection", {
    title: count === 0
      ? "Open all links in selection (none found)"
      : "Open all " + count + " link" + (count === 1 ? "" : "s") + " in selection"
  });
  browser.menus.refresh();
});

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function openSelectionLinks() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab) return { opened: 0, total: 0 };
  const opts = await getConfig();
  const results = await browser.tabs.executeScript(tab.id, { code: COLLECT });
  const urls = [...new Set((results[0] || []).filter(Boolean))].slice(0, opts.maxTabs);
  if (urls.length === 0) return { opened: 0, total: 0 };

  const delayMs = Math.max(0, opts.delay) * 1000;
  cancelOpening = false;
  let opened = 0;

  // Open in reverse so they appear in the tab bar in reading order.
  for (let i = urls.length - 1; i >= 0; i--) {
    if (cancelOpening) break;
    await browser.tabs.create({
      url: urls[i],
      active: false,
      index: tab.index + 1,
      cookieStoreId: tab.cookieStoreId || undefined
    });
    opened++;
    if (i > 0 && delayMs > 0) await sleep(delayMs);
  }
  return { opened, total: urls.length, cancelled: cancelOpening };
}

browser.menus.onClicked.addListener(async (info) => {
  if (info.menuItemId === "open-links-in-selection") await openSelectionLinks();
});

browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "getConfig") return getConfig();
  if (msg.type === "saveConfig") {
    return browser.storage.local.set({
      delay: Math.max(0, Math.min(60, parseFloat(msg.config.delay))),
      maxTabs: Math.max(1, Math.min(100, parseInt(msg.config.maxTabs, 10) || 25))
    });
  }
  if (msg.type === "open") return openSelectionLinks();
  if (msg.type === "stop") { cancelOpening = true; return Promise.resolve({ stopped: true }); }
  return null;
});
