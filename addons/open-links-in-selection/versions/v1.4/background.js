// Open every page link inside the page selection in new background tabs,
// spaced out by a configurable delay. The open loop runs in the background
// (non-blocking) with live progress reporting, so long delays and large
// selections keep the popup responsive.

const DEFAULTS = { delay: 2, maxTabs: 9999 };

let state = {
  running: false,
  cancelRequested: false,
  opened: 0,
  total: 0,
  nextIn: 0  // seconds until the next tab opens
};

async function activeTab() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function getLinks(tab) {
  try {
    const r = await browser.tabs.sendMessage(tab.id, { type: "getLinks" });
    if (r && r.links) return r.links;
  } catch (e) {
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

async function runOpenLoop(urls, tab, delayMs) {
  state.running = true;
  state.cancelRequested = false;
  state.opened = 0;
  state.total = urls.length;

  // Open in reverse so the tabs appear in the tab bar in reading order.
  for (let i = urls.length - 1; i >= 0; i--) {
    if (state.cancelRequested) break;
    try {
      await browser.tabs.create({
        url: urls[i],
        active: false,
        index: tab.index + 1,
        cookieStoreId: tab.cookieStoreId || undefined
      });
    } catch (e) { console.warn("Could not open", urls[i], e); }
    state.opened++;

    // Show progress on the toolbar badge and track the wait countdown.
    if (i > 0 && delayMs > 0) {
      const steps = Math.ceil(delayMs / 1000);
      for (let s = steps; s > 0; s--) {
        if (state.cancelRequested) break;
        state.nextIn = s;
        await browser.browserAction.setBadgeText({ text: state.opened + "/" + state.total });
        await sleep(Math.min(1000, delayMs - (steps - s) * 1000) || 1000);
      }
      state.nextIn = 0;
      await browser.browserAction.setBadgeText({ text: state.opened + "/" + state.total });
    } else {
      await browser.browserAction.setBadgeText({ text: state.opened + "/" + state.total });
    }
  }

  state.running = false;
  await browser.browserAction.setBadgeText({
    text: state.cancelRequested ? "x" : String(state.total)
  });
  setTimeout(async () => {
    if (!state.running) await browser.browserAction.setBadgeText({ text: "" });
  }, 5000);
}

async function startOpen() {
  if (state.running) {
    return { error: "already-running", total: state.total, opened: state.opened };
  }
  const tab = await activeTab();
  if (!tab) return { error: "no-tab" };
  const opts = Object.assign({}, DEFAULTS, await browser.storage.local.get(DEFAULTS));
  const links = await getLinks(tab);
  if (links === null) return { error: "cannot-script" };
  const urls = [...new Set(links.filter(Boolean))].slice(0, opts.maxTabs);
  if (urls.length === 0) return { total: 0, opened: 0 };

  // Kick off the loop WITHOUT waiting for it: the popup gets an immediate
  // answer and polls for progress, so long delays never freeze anything.
  const delayMs = Math.max(0, opts.delay) * 1000;
  runOpenLoop(urls, tab, delayMs);
  return { total: urls.length, started: true };
}

// ---- Context menu ----
browser.menus.create({
  id: "open-links-in-selection",
  title: "Open all links in selection",
  contexts: ["selection"]
});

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
  if (info.menuItemId === "open-links-in-selection") await startOpen();
});

// ---- Popup messaging ----
browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "getConfig") {
    return browser.storage.local.get(DEFAULTS).then(o => Object.assign({}, DEFAULTS, o));
  }
  if (msg.type === "saveConfig") {
    return browser.storage.local.set({
      delay: Math.max(0, Math.min(300, parseFloat(msg.config.delay))),
      maxTabs: Math.max(1, Math.min(9999, parseInt(msg.config.maxTabs, 10) || 9999))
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
  if (msg.type === "open") return startOpen();
  if (msg.type === "stop") {
    state.cancelRequested = true;
    return Promise.resolve({ stopped: true });
  }
  if (msg.type === "status") {
    return Promise.resolve({
      running: state.running,
      opened: state.opened,
      total: state.total,
      nextIn: state.nextIn
    });
  }
  return undefined;
});
