// Open every page link inside the page selection in new background tabs,
// spaced by a configurable delay. Each new tab is placed directly after the
// previous one, in the same window - even if the user switches to another
// window while the run is in progress.

const DEFAULTS = { delay: 2, maxTabs: 9999 };

let state = {
  running: false,
  cancelRequested: false,
  opened: 0,
  errors: 0,
  total: 0,
  nextIn: 0,
  lastError: "",
  createdIds: []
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
      return null;
    }
  }
  return [];
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function openOneTab(url, anchor) {
  let createOpts = { url, active: false };
  if (anchor) {
    createOpts.index = anchor.index + 1;
    createOpts.windowId = anchor.windowId;
  }
  try {
    const t = await browser.tabs.create(createOpts);
    state.opened++;
    state.createdIds.push(t.id);
    if (state.createdIds.length > 100) state.createdIds.shift();
    return { index: t.index, windowId: t.windowId };
  } catch (e) {
    try {
      const t = await browser.tabs.create({ url, active: false });
      state.opened++;
      state.createdIds.push(t.id);
      if (state.createdIds.length > 100) state.createdIds.shift();
      return { index: t.index, windowId: t.windowId };
    } catch (e2) {
      state.errors++;
      state.lastError = String(e2 && e2.message ? e2.message : e2);
      console.error("tabs.create failed for", url, e2);
      return anchor;
    }
  }
}

async function runOpenLoop(urls, startTab, delayMs) {
  state.running = true;
  state.cancelRequested = false;
  state.opened = 0;
  state.errors = 0;
  state.total = urls.length;

  let anchor = null;
  if (startTab) anchor = { index: startTab.index, windowId: startTab.windowId };

  for (let i = urls.length - 1; i >= 0; i--) {
    if (state.cancelRequested) break;
    anchor = await openOneTab(urls[i], anchor) || anchor;
    try { await browser.browserAction.setBadgeText({ text: state.opened + "/" + state.total }); } catch (e) {}
    if (i > 0 && delayMs > 0) {
      const steps = Math.ceil(delayMs / 1000);
      for (let s = steps; s > 0; s--) {
        if (state.cancelRequested) break;
        state.nextIn = s;
        await sleep(Math.min(1000, delayMs - (steps - s) * 1000) || 1000);
      }
      state.nextIn = 0;
    }
  }

  state.running = false;
  try {
    await browser.browserAction.setBadgeText({
      text: state.cancelRequested ? "x" : state.opened + (state.errors ? "!" : "")
    });
    setTimeout(async () => {
      if (!state.running) { try { await browser.browserAction.setBadgeText({ text: "" }); } catch (e) {} }
    }, 5000);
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
    if (tab) {
      try {
        const info = await browser.tabs.sendMessage(tab.id, { type: "getSelInfo" });
        report.contentScript = "loaded";
        report.selection = info.collapsed ? "collapsed/empty" : "active, " + info.selectedTextLength + " chars";
        report.linksInLiveSelection = info.liveLinks;
      } catch (e) {
        report.contentScript = "NOT RESPONDING: " + e.message;
      }
      const links = await getLinks(tab);
      report.linksFound = links === null ? "page not scriptable" : links.length;

      if (state.createdIds.length) {
        try {
          const found = await browser.tabs.query({});
          const foundIds = new Set(found.map(t => t.id));
          const alive = state.createdIds.filter(id => foundIds.has(id));
          report.createdTabs = state.createdIds.length + " created recently, " + alive.length + " still exist";
          const sample = found.filter(t => state.createdIds.includes(t.id)).slice(0, 3);
          report.whereAreThey = sample.map(t => "win " + t.windowId + ", idx " + t.index + ", " + (t.title || t.url).slice(0, 40));
        } catch (e) {
          report.createdTabs = "check failed: " + e.message;
        }
      } else {
        report.createdTabs = "none created yet this session";
      }
      report.loopState = state.running
        ? "running " + state.opened + "/" + state.total + (state.errors ? " (" + state.errors + " ERRORS)" : "")
        : "idle (last run: " + state.opened + " ok, " + state.errors + " errors)";
      if (state.lastError) report.lastCreateError = state.lastError;
    }
    const cfg = Object.assign({}, DEFAULTS, await browser.storage.local.get(DEFAULTS));
    report.config = "delay=" + cfg.delay + "s, maxTabs=" + cfg.maxTabs;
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
      const remaining = Math.max(0, state.total - state.opened - state.errors);
      return {
        running: state.running,
        opened: state.opened,
        errors: state.errors,
        lastError: state.lastError,
        total: state.total,
        nextIn: state.nextIn,
        etaSeconds: state.running ? Math.round(remaining * delay) : 0
      };
    });
  }
  if (msg.type === "diagnose") return runDiagnostics();
  return undefined;
});
