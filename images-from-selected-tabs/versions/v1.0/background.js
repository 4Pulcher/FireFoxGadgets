// Downloads all images (embedded + linked) from the tabs the user has
// selected (Ctrl+click / Shift+click in the tab strip). Non-blocking, with
// live progress and a configurable delay between downloads.

const DEFAULTS = { delay: 2, linkedImages: true, sameFolder: true };

let state = {
  running: false,
  cancelRequested: false,
  scanned: 0,       // tabs scanned so far
  totalTabs: 0,
  found: 0,         // unique images found
  downloaded: 0,
  errors: 0,
  lastError: "",
  text: "Idle"
};

const IMG_EXT = /\.(jpe?g|png|gif|webp|svg|bmp|avif|ico)(\?|#|$)/i;

function sanitizeName(s) {
  return (s || "image").replace(/[\\/:*?"<>|\0]+/g, "_").replace(/^\.+/, "").slice(0, 120);
}

function guessName(url) {
  let name = "";
  try { name = new URL(url).pathname.split("/").filter(Boolean).pop() || ""; } catch (e) {}
  if (!IMG_EXT.test(name)) name = name.replace(/\.[a-z0-9]+$/i, "") || "image";
  return sanitizeName(name);
}

async function getSelectedTabs() {
  // Tabs the user selected with Ctrl/Shift+click (highlighted), plus the
  // active tab if it is not part of a multi-selection.
  const highlighted = await browser.tabs.query({ highlighted: true, currentWindow: true });
  if (highlighted.length > 1) return highlighted;
  const active = await browser.tabs.query({ active: true, currentWindow: true });
  return active;
}

async function collectFromTab(tab, opts) {
  let result = { images: [], linked: [] };
  try {
    try {
      result = await browser.tabs.sendMessage(tab.id, { type: "getImages" });
    } catch (e) {
      await browser.tabs.executeScript(tab.id, { file: "content.js" });
      result = await browser.tabs.sendMessage(tab.id, { type: "getImages" });
    }
  } catch (e) {
    console.warn("Cannot read tab", tab.url, e.message);
  }
  return result;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function runHarvest(tabs, opts) {
  state.running = true;
  state.cancelRequested = false;
  state.scanned = 0;
  state.totalTabs = tabs.length;
  state.found = 0;
  state.downloaded = 0;
  state.errors = 0;
  state.lastError = "";
  state.text = "Scanning 0/" + tabs.length + " tabs";

  // Gather images from every selected tab, keyed by site.
  const perHost = new Map();   // host -> Set of image urls
  for (const tab of tabs) {
    if (state.cancelRequested) break;
    if (!/^https?:/.test(tab.url || "")) { state.scanned++; continue; }
    const r = await collectFromTab(tab, opts);
    state.scanned++;
    let host = "site";
    try { host = sanitizeName(new URL(tab.url).hostname); } catch (e) {}
    if (!perHost.has(host)) perHost.set(host, new Set());
    const bucket = perHost.get(host);
    r.images.forEach(u => bucket.add(u));
    if (opts.linkedImages) r.linked.forEach(u => bucket.add(u));
    state.text = "Scanning " + state.scanned + "/" + tabs.length + " tabs, " + state.found + " images so far";
    state.found = [...perHost.values()].reduce((a, s) => a + s.size, 0);
    await browser.browserAction.setBadgeText({ text: state.scanned + "/" + tabs.length });
  }

  // Download everything found, with the configured delay between downloads.
  const delayMs = Math.max(0, opts.delay) * 1000;
  const globalSeen = new Set();  // same image on several sites: download once
  for (const [host, urls] of perHost) {
    const folder = (opts.sameFolder ? "SelectedTabsImages/" : "SelectedTabsImages/" + host + "/");
    const list = [...urls];
    const used = new Map();
    for (const url of list) {
      if (state.cancelRequested) break;
      if (globalSeen.has(url)) continue;
      globalSeen.add(url);
      let name = guessName(url);
      const c = used.get(name) || 0;
      used.set(name, c + 1);
      if (c > 0) name = c + "-" + name;
      const filename = folder + name;
      try {
        await browser.downloads.download({
          url, filename, conflictAction: "uniquify", saveAs: false
        });
        state.downloaded++;
      } catch (e) {
        state.errors++;
        state.lastError = String(e && e.message ? e.message : e);
        console.warn("Download failed", url, e);
      }
      state.text = "Downloading " + state.downloaded + "/" + list.length + " (" + host + ")"
        + (state.errors ? ", " + state.errors + " errors" : "");
      await browser.browserAction.setBadgeText({ text: state.downloaded + "/" + state.found });
      if (!state.cancelRequested && delayMs > 0) await sleep(delayMs);
    }
  }

  state.running = false;
  state.text = state.cancelRequested
    ? "Stopped: " + state.downloaded + " downloaded."
    : "Done: " + state.downloaded + " images downloaded"
      + (state.errors ? " (" + state.errors + " errors)" : "")
      + " from " + state.scanned + " tabs.";
  await browser.browserAction.setBadgeText({ text: state.cancelRequested ? "x" : String(state.downloaded) });
  setTimeout(async () => {
    if (!state.running) { try { await browser.browserAction.setBadgeText({ text: "" }); } catch (e) {} }
  }, 6000);
}

async function startHarvest() {
  if (state.running) return { error: "already-running" };
  const tabs = await getSelectedTabs();
  if (!tabs.length) return { error: "no-tabs" };
  const opts = Object.assign({}, DEFAULTS, await browser.storage.local.get(DEFAULTS));
  runHarvest(tabs, opts);
  return { started: true, tabs: tabs.length };
}

browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "getConfig") {
    return browser.storage.local.get(DEFAULTS).then(o => Object.assign({}, DEFAULTS, o));
  }
  if (msg.type === "saveConfig") {
    const c = msg.config;
    return browser.storage.local.set({
      delay: Math.max(0, Math.min(60, parseFloat(c.delay))),
      linkedImages: !!c.linkedImages,
      sameFolder: !!c.sameFolder
    });
  }
  if (msg.type === "start") return startHarvest();
  if (msg.type === "stop") { state.cancelRequested = true; return Promise.resolve({ stopped: true }); }
  if (msg.type === "status") {
    return Promise.resolve({
      running: state.running,
      text: state.text,
      scanned: state.scanned,
      totalTabs: state.totalTabs,
      found: state.found,
      downloaded: state.downloaded,
      errors: state.errors,
      lastError: state.lastError
    });
  }
  if (msg.type === "countTabs") {
    return getSelectedTabs().then(tabs => ({ count: tabs.length }));
  }
  return undefined;
});
