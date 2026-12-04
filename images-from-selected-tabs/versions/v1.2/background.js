// Images from Selected Tabs v1.2 - background with queue + hardened error handling
const defaultConfig = { delay: 1, linkedImages: true, sameFolder: false };
let config = Object.assign({}, defaultConfig);
let state = {
  running: false,
  queue: [],
  current: null,
  globalSeen: new Set(),
  stopRequested: false,
  lastError: "",
  errors: 0
};

browser.storage.local.get("config").then(r => {
  if (r && r.config) config = Object.assign({}, defaultConfig, r.config);
});

function badge(text, color) {
  try {
    browser.browserAction.setBadgeText({ text });
    if (color) browser.browserAction.setBadgeBackgroundColor({ color });
  } catch (e) {}
}

function safeFilename(url) {
  let name = url.split("/").pop().split("?")[0].split("#")[0];
  name = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_");
  if (!name || name.length > 150) name = "image-" + Date.now() + ".jpg";
  return name;
}

// Collect images in a tab. Falls back to injecting a collector if the
// content script is not present (e.g. page loaded before install).
async function collectFromTab(tabId) {
  const COLLECTOR = function() {
    const urls = new Set();
    for (const img of document.images) {
      if (img.src) urls.add(img.src);
      if (img.currentSrc) urls.add(img.currentSrc);
      if (img.srcset) {
        for (const part of img.srcset.split(",")) {
          const u = (part.trim().split(/\s+/)[0] || "");
          try { if (u) urls.add(new URL(u, location.href).href); } catch (e) {}
        }
      }
    }
    const imgExt = /\.(jpe?g|png|gif|webp|bmp|svg|avif)(\?|#|$)/i;
    for (const a of document.links) {
      try {
        const href = new URL(a.href, location.href).href;
        if (imgExt.test(href)) urls.add(href);
      } catch (e) {}
    }
    return [...urls];
  };
  try {
    const results = await browser.tabs.sendMessage(tabId, { type: "collectImages" });
    if (results && results.ok) return results.images;
  } catch (e) { /* fall through to executeScript */ }
  try {
    const res = await browser.tabs.executeScript(tabId, {
      code: "(" + COLLECTOR.toString() + ")()"
    });
    if (res && res[0]) return res[0];
  } catch (e) {
    state.errors++;
    state.lastError = "tab " + tabId + ": " + (e.message || e);
  }
  return [];
}

async function processTab(tabId) {
  const images = await collectFromTab(tabId);
  let n = 0;
  for (const url of images) {
    if (state.stopRequested) return n;
    if (state.globalSeen.has(url)) continue;
    state.globalSeen.add(url);
    try {
      await browser.downloads.download({
        url,
        filename: config.sameFolder ? "tab-images/" + safeFilename(url) : undefined,
        conflictAction: "uniquify"
      });
      n++;
    } catch (err) {
      state.errors++;
      state.lastError = String((err && err.message) || err).slice(0, 120);
    }
    badge(String(state.current.downloadCount + n), "#00897b");
    await new Promise(res => setTimeout(res, Math.max(0, config.delay * 1000)));
  }
  return n;
}

async function pump() {
  if (state.running) return;
  state.running = true;
  state.stopRequested = false;
  badge("...", "#00897b");
  try {
    while (state.queue.length > 0 && !state.stopRequested) {
      const run = state.queue.shift();
      state.current = { tabIds: run.tabIds.slice(), tabIndex: 0, downloadCount: 0, tabFail: 0 };
      for (let i = 0; i < run.tabIds.length && !state.stopRequested; i++) {
        state.current.tabIndex = i;
        try {
          const tab = await browser.tabs.get(run.tabIds[i]);
          if (!tab.url || /^(about|chrome|resource|moz-extension):/i.test(tab.url)) continue;
          const n = await processTab(run.tabIds[i]);
          state.current.downloadCount += n;
        } catch (e) {
          state.current.tabFail++;
          state.errors++;
          state.lastError = "tab " + run.tabIds[i] + " gone: " + (e.message || e);
        }
      }
    }
  } catch (e) {
    state.lastError = "queue: " + (e.message || String(e));
  }
  state.current = null;
  state.running = false;
  badge("", null);
}

browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    let out;
    try {
      if (msg.type === "getConfig") {
        out = Object.assign({}, config);
      } else if (msg.type === "saveConfig") {
        config = Object.assign({}, config, msg.config);
        await browser.storage.local.set({ config });
        out = { ok: true };
      } else if (msg.type === "start") {
        const tabs = await browser.tabs.query({ highlighted: true, currentWindow: true });
        const tabIds = tabs.map(t => t.id);
        if (tabIds.length === 0) {
          out = { error: "no-selected-tabs" };
        } else {
          state.queue.push({ tabIds });
          out = { ok: true, tabIds, queuedRuns: state.queue.length };
          pump(); // no-op if already running
        }
      } else if (msg.type === "stop") {
        state.stopRequested = true;
        state.queue = [];
        out = { ok: true };
      } else if (msg.type === "clearQueue") {
        const n = state.queue.length;
        state.queue = [];
        out = { ok: true, cleared: n };
      } else if (msg.type === "resetSeen") {
        state.globalSeen.clear();
        out = { ok: true, seen: 0 };
      } else if (msg.type === "status") {
        out = {
          running: state.running,
          queuedRuns: state.queue.length,
          queuedTabs: state.queue.reduce((a, r) => a + r.tabIds.length, 0),
          current: state.current ? {
            tabsTotal: state.current.tabIds.length,
            tabIndex: state.current.tabIndex + 1,
            downloaded: state.current.downloadCount,
            tabFail: state.current.tabFail
          } : null,
          errors: state.errors,
          lastError: state.lastError,
          seenCount: state.globalSeen.size
        };
      } else if (msg.type === "countTabs") {
        const tabs = await browser.tabs.query({ highlighted: true, currentWindow: true });
        out = { count: tabs.length, ids: tabs.map(t => t.id) };
      } else {
        out = { error: "unknown-message " + (msg && msg.type) };
      }
    } catch (e) {
      out = { error: "background: " + (e.message || String(e)) };
    }
    try { sendResponse(out); } catch (e) {}
  })();
  return true;
});
