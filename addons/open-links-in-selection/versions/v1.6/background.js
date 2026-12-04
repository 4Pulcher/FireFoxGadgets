// Open every page link inside the page selection in new background tabs,
// spaced out by a configurable delay, with live progress and ETA reporting.

const DEFAULTS = { delay: 2, maxTabs: 9999 };

let state = { running: false, cancelRequested: false, opened: 0, total: 0, nextIn: 0 };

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
      return null;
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
    if (i > 0 && delayMs > 0) {
      const steps = Math.ceil(delayMs / 1000);
      for (let s = steps; s > 0; s--) {
        if (state.cancelRequested) break;
        state.nextIn = s;
        try { await browser.browserAction.setBadgeText({ text: state.opened + "/" + state.total }); } catch (e) {}
        await sleep(Math.min(1000, delayMs - (steps - s) * 1000) || 1000);
      }
      state.nextIn = 0;
    }
    try { await browser.browserAction.setBadgeText({ text: state.opened + "/" + state.total }); } catch (e) {}
  }
  state.running = false;
  try {
    await browser.browserAction.setBadgeText({ text: state.cancelRequested ? "x" : String(state.total) });
    setTimeout(async () => { if (!state.running) { try { await browser.browserAction.setBadgeText({ text: "" }); } catch (e) {} } }, 5000);
  } catch (e) {}
}

async function startOpen() {
  if (state.running) return { error: "already-running", total: state.total, opened: state.opened };
  const tab = await activeTab();
  if (!tab) return { error: "no-tab" };
  const opts = Object.assign({}, DEFAULTS, await browser.storage.local.get(DEFAULTS));
  const links = await getLinks(tab);
  if (links === null) return { error: "cannot-script" };
  const urls = [...new Set(links.filter(Boolean))].slice(0, opts.maxTabs);
  if (urls.length === 0) return { total: 0, opened: 0 };
  const delayMs = Math.max(0, opts.delay) * 1000;
  runOpenLoop(urls, tab, delayMs);
  return { total: urls.length, started: true };
}

async function runDiagnostics() {
  const report = {};
  report.extension = "Open Links in Selection v" + browser.runtime.getManifest().version;
  try { report.browser = (await browser.runtime.getBrowserInfo()).version; } catch (e) {}
  try {
    const tab = await activeTab();
    report.activeTab = tab ? (tab.url || "?") : "none";
    if (!tab) return report;
    try {
      const info = await browser.tabs.sendMessage(tab.id, { type: "getSelInfo" });
      report.contentScript = "loaded";
      report.selection = info.collapsed
        ? "collapsed/empty (selected text length: " + info.selectedTextLength + ")"
        : "active, " + info.selectedTextLength + " chars selected";
      report.linksInLiveSelection = info.liveLinks;
      report.linksInSnapshot = info.snapshotLinks;
      report.anchorsOnPage = info.anchorCount;
    } catch (e) {
      report.contentScript = "NOT RESPONDING: " + e.message;
      try {
        await browser.tabs.executeScript(tab.id, { file: "content.js" });
        report.contentScript += " (injected on demand: OK)";
      } catch (e2) {
        report.contentScript += " (inject failed: " + e2.message + ")";
      }
    }
    const links = await getLinks(tab);
    report.linksFound = links === null ? "page not scriptable" : links.length;
    if (links && links.length) report.sample = links.slice(0, 3);
    const cfg = Object.assign({}, DEFAULTS, await browser.storage.local.get(DEFAULTS));
    report.config = "delay=" + cfg.delay + "s, maxTabs=" + cfg.maxTabs;
    report.loopState = state.running ? "running " + state.opened + "/" + state.total : "idle";
    try {
      const t = await browser.tabs.create({ url: "about:blank", active: false });
      report.testTab = "created OK (will close)";
      await browser.tabs.remove(t.id);
    } catch (e) {
      report.testTab = "FAILED: " + e.message;
    }
  } catch (e) {
    report.fatal = e.message;
  }
  return report;
}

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
  } catch (e) {}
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
  if (msg.type === "stop") { state.cancelRequested = true; return Promise.resolve({ stopped: true }); }
  if (msg.type === "status") {
    return browser.storage.local.get(DEFAULTS).then(o => {
      const delay = Object.assign({}, DEFAULTS, o).delay;
      const remaining = Math.max(0, state.total - state.opened);
      return {
        running: state.running,
        opened: state.opened,
        total: state.total,
        nextIn: state.nextIn,
        etaSeconds: state.running ? Math.round(remaining * delay) : 0
      };
    });
  }
  if (msg.type === "diagnose") return runDiagnostics();
  return undefined;
});
