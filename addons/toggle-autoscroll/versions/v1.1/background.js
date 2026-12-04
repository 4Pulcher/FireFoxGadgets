// Toggle Autoscroll v1.1 - background
let defaultConfig = { speed: 1.0 };
let config = Object.assign({}, defaultConfig);
let running = false;

browser.storage.local.get("config").then(r => {
  if (r && r.config) config = Object.assign({}, defaultConfig, r.config);
});

async function inject(tabId) {
  const cfg = JSON.stringify(config);
  await browser.tabs.executeScript(tabId, { code: `
    (function() {
      if (window.__autoscrollCleanup) window.__autoscrollCleanup();
      const cfg = ${cfg};
      window.__autoscrollCleanup = function() {
        if (window.__autoscrollRAF) cancelAnimationFrame(window.__autoscrollRAF);
        window.__autoscrollRAF = null;
        window.__autoscrollCleanup = null;
      };
      const step = (window.innerHeight * cfg.speed) / 60; // px per frame at ~60fps
      function tick() {
        window.scrollBy(0, step);
        if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
          window.__autoscrollCleanup();
          browser.runtime.sendMessage({ type: "stoppedAtBottom" }).catch(() => {});
          return;
        }
        window.__autoscrollRAF = requestAnimationFrame(tick);
      }
      window.__autoscrollRAF = requestAnimationFrame(tick);
    })();
  ` });
}

async function start(tabId) {
  await inject(tabId);
  running = true;
  browser.browserAction.setBadgeText({ text: "\u25B6" });
  browser.browserAction.setBadgeBackgroundColor({ color: "#3949ab" });
}

async function stop(tabId) {
  try {
    await browser.tabs.executeScript(tabId, { code: `
      if (window.__autoscrollCleanup) window.__autoscrollCleanup();
    ` });
  } catch (e) { /* tab may be gone */ }
  running = false;
  browser.browserAction.setBadgeText({ text: "" });
}

browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === "getConfig") {
      sendResponse(config);
    } else if (msg.type === "saveConfig") {
      config = Object.assign({}, config, msg.config);
      await browser.storage.local.set({ config });
      sendResponse({ ok: true });
      if (running) {
        // re-inject with new speed in the active tab
        const tabs = await browser.tabs.query({ active: true, currentWindow: true });
        if (tabs[0]) await inject(tabs[0].id);
      }
    } else if (msg.type === "start") {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      if (tabs[0]) { await start(tabs[0].id); sendResponse({ ok: true, running: true }); }
      else sendResponse({ error: "no active tab" });
    } else if (msg.type === "stop") {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      if (tabs[0]) await stop(tabs[0].id);
      running = false;
      browser.browserAction.setBadgeText({ text: "" });
      sendResponse({ ok: true, running: false });
    } else if (msg.type === "status") {
      sendResponse({ running });
    }
  })();
  return true;
});

browser.runtime.onMessage.addListener(msg => {
  if (msg && msg.type === "stoppedAtBottom") {
    running = false;
    browser.browserAction.setBadgeText({ text: "" });
  }
});
