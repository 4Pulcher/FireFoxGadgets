// Open every page link inside the page selection in new background tabs,
// spaced out by a configurable delay. Uses a content script that keeps a
// snapshot of the last selection, so it still works after the popup takes
// the focus, with a direct-injection fallback.

const DEFAULTS = { delay: 2, maxTabs: 25 };
let cancelOpening = false;

async function activeTab() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function getLinks(tab) {
  // Preferred: ask the content script (has a selection snapshot).
  try {
    const r = await browser.tabs.sendMessage(tab.id, { type: "getLinks" });
    if (r && r.links) return r.links;
  } catch (e) {
    // Content script not loaded (e.g. page opened before install) - inject it.
    try {
      await browser.tabs.executeScript(tab.id, { file: "content.js" });
      const r = await browser.tabs.sendMessage(tab.id, { type: "getLinks" });
      if (r && r.links) return r.links;
    } catch (e2) {
      return null;  // page not scriptable
    }
  }
  return [];
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function openSelectionLinks() {
  const tab = await activeTab();
  if (!tab) return { error: "no-tab" };
  const opts = Object.assign({}, DEFAULTS, await browser.storage.local.get(DEFAULTS));
  const links = await getLinks(tab);
  if (links === null) return { error: "cannot-script" };
  const urls = [...new Set(links.filter(Boolean))].slice(0, opts.maxTabs);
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

// ---- Context menu ----
browser.menus.create({
  id: "open-links-in-selection",
  title: "Open all links in selection",
  contexts: ["selection"]
});

// Update the label with the live count. The content script needs no extra
// grant for this (unlike script injection, which only works after a click).
browser.menus.onShown.addListener(async (info, tab) => {
  if (!info.contexts.includes("selection")) return;
  let count = null;
  try {
    const r = await browser.tabs.sendMessage(tab.id, { type: "getLinks" });
    if (r && r.links) count = r.links.length;
  } catch (e) { /* content script not available; keep generic label */ }
  browser.menus.update("open-links-in-selection", {
    title: count === null || count === 0
      ? "Open all links in selection"
      : "Open all " + count + " link" + (count === 1 ? "" : "s") + " in selection"
  });
  browser.menus.refresh();
});

browser.menus.onClicked.addListener(async (info) => {
  if (info.menuItemId === "open-links-in-selection") await openSelectionLinks();
});

// ---- Popup messaging ----
browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "getConfig") {
    return browser.storage.local.get(DEFAULTS).then(o => Object.assign({}, DEFAULTS, o));
  }
  if (msg.type === "saveConfig") {
    return browser.storage.local.set({
      delay: Math.max(0, Math.min(60, parseFloat(msg.config.delay))),
      maxTabs: Math.max(1, Math.min(100, parseInt(msg.config.maxTabs, 10) || 25))
    });
  }
  if (msg.type === "count") {
    return activeTab().then(async tab => {
      if (!tab) return { count: 0, error: "no-tab" };
      const links = await getLinks(tab);
      if (links === null) return { count: 0, error: "cannot-script" };
      return { count: links.length };
    });
  }
  if (msg.type === "open") return openSelectionLinks();
  if (msg.type === "stop") { cancelOpening = true; return Promise.resolve({ stopped: true }); }
  return undefined;
});
