// Images from Selected Tabs v1.1 - background with queue
const defaultConfig = {
  delay: 1,
  linkedImages: true,
  sameFolder: false,
  minSize: 0
};
let config = Object.assign({}, defaultConfig);
let state = {
  running: false,
  queue: [],        // waiting runs: [{ tabIds: [] }]
  current: null,    // { tabIds, tabIndex, downloadCount }
  globalSeen: new Set(),
  stopRequested: false
};
let pollTimer = null;

browser.storage.local.get("config").then(r => {
  if (r && r.config) config = Object.assign({}, defaultConfig, r.config);
});

function badge(text, color) {
  browser.browserAction.setBadgeText({ text });
  if (color) browser.browserAction.setBadgeBackgroundColor({ color });
}

async function processTab(tabId) {
  let images = [];
  try {
    const results = await browser.tabs.sendMessage(tabId, { type: "collectImages" });
    if (results && results.ok) images = results.images;
  } catch (e) {
    // content script not loaded (e.g. privileged page); fall back to nothing
    return 0;
  }
  let n = 0;
  for (const url of images) {
    if (state.stopRequested) return n;
    if (state.globalSeen.has(url)) continue;
    state.globalSeen.add(url);
    try {
      await browser.downloads.download({
        url,
        filename: config.sameFolder ? "tab-images/" + url.split("/").pop().split("?")[0] : undefined,
        conflictAction: "uniquify"
      });
      n++;
      badge(String(state.current.downloadCount + n), "#00897b");
      await new Promise(res => setTimeout(res, Math.max(0, config.delay * 1000)));
    } catch (err) {
      // skip failures silently, count nothing
    }
  }
  return n;
}

async function pump() {
  if (state.running) return;
  state.running = true;
  state.stopRequested = false;
  badge("...", "#00897b");
  while (state.queue.length > 0 && !state.stopRequested) {
    const run = state.queue.shift();
    state.current = { tabIds: run.tabIds.slice(), tabIndex: 0, downloadCount: 0 };
    for (let i = 0; i < run.tabIds.length && !state.stopRequested; i++) {
      state.current.tabIndex = i;
      try {
        const n = await processTab(run.tabIds[i]);
        state.current.downloadCount += n;
      } catch (e) { /* tab gone */ }
    }
  }
  state.current = null;
  state.running = false;
  badge("", null);
}

browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === "getConfig") {
      sendResponse(config);
    } else if (msg.type === "saveConfig") {
      config = Object.assign({}, config, msg.config);
      await browser.storage.local.set({ config });
      sendResponse({ ok: true });
    } else if (msg.type === "start") {
      // capture currently selected (highlighted) tabs
      const tabs = await browser.tabs.query({ highlighted: true, currentWindow: true });
      const tabIds = tabs.map(t => t.id);
      if (tabIds.length === 0) {
        sendResponse({ error: "no-selected-tabs" });
      } else {
        state.queue.push({ tabIds });
        sendResponse({ ok: true, queuedRuns: state.queue.length, tabIds });
        pump(); // no-op if already running
      }
    } else if (msg.type === "stop") {
      state.stopRequested = true;
      state.queue = [];
      sendResponse({ ok: true });
    } else if (msg.type === "clearQueue") {
      const n = state.queue.length;
      state.queue = [];
      sendResponse({ ok: true, cleared: n });
    } else if (msg.type === "status") {
      sendResponse({
        running: state.running,
        queuedRuns: state.queue.length,
        queuedTabs: state.queue.reduce((a, r) => a + r.tabIds.length, 0),
        current: state.current ? {
          tabsTotal: state.current.tabIds.length,
          tabIndex: state.current.tabIndex + 1,
          downloaded: state.current.downloadCount
        } : null
      });
    } else if (msg.type === "countTabs") {
      const tabs = await browser.tabs.query({ highlighted: true, currentWindow: true });
      sendResponse({ count: tabs.length });
    }
  })();
  return true;
});
