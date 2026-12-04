// Image Harvester v1.3 - queued runs: every Start click captures the
// current tab + settings and runs sequentially after the previous one.

const DEFAULTS = { depth: 2, maxPages: 25, sameOrigin: true, linkedImages: true, downloadDelay: 2 };
const IMG_EXT = /\.(jpe?g|png|gif|webp|svg|bmp|avif|ico)(\?|#|$)/i;

let runs = [];          // waiting runs
let current = null;     // { startUrl, opts, folder, progress, cancelled }
let pumping = false;

function sanitizeName(s) {
  return (s || "image").replace(/[\\/:*?\"<>|\0]+/g, "_").replace(/^\.+/, "").slice(0, 120);
}

function guessName(url) {
  let name = "";
  try { name = new URL(url).pathname.split("/").filter(Boolean).pop() || ""; } catch (e) {}
  if (!IMG_EXT.test(name)) name = name.replace(/\.[a-z0-9]+$/i, "") || "image";
  return sanitizeName(name);
}

async function setBadge(text) {
  try { await browser.browserAction.setBadgeText({ text: text || "" }); } catch (e) {}
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function harvestFromDoc(doc, base, opts) {
  const images = new Set();
  const links = new Set();
  const pageLinks = new Set();

  doc.querySelectorAll("img, source").forEach(el => {
    const candidates = [];
    if (el.tagName === "IMG") {
      if (el.currentSrc) candidates.push(el.currentSrc);
      if (el.src) candidates.push(el.src);
      if (el.srcset) candidates.push(...el.srcset.split(",").map(s => s.trim().split(/\s+/)[0]));
    } else if (el.srcset) {
      candidates.push(...el.srcset.split(",").map(s => s.trim().split(/\s+/)[0]));
    }
    for (const c of candidates) {
      try { images.add(new URL(c, base).href); } catch (e) {}
    }
  });

  doc.querySelectorAll("a[href]").forEach(a => {
    let href;
    try { href = new URL(a.getAttribute("href"), base); } catch (e) { return; }
    if (href.protocol !== "http:" && href.protocol !== "https:") return;
    href.hash = "";
    const u = href.href;
    if (IMG_EXT.test(u)) {
      links.add(u);
      if (opts.linkedImages) images.add(u);
    } else {
      pageLinks.add(u);
    }
  });

  return { images: [...images], links: [...links], pageLinks: [...pageLinks] };
}

async function fetchPage(url) {
  try {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (ct && !/html|xml/.test(ct)) return null;
    const html = await res.text();
    return new DOMParser().parseFromString(html, "text/html");
  } catch (e) {
    return null;
  }
}

async function crawl(startUrl, opts, run) {
  const allImages = new Set();
  const allLinked = new Set();
  const seenPages = new Set([startUrl]);
  const origin = new URL(startUrl).origin;
  let queue = [startUrl];
  let level = 0;
  let pagesScanned = 0;

  while (queue.length && level <= opts.depth && !run.cancelled) {
    const batch = queue.slice(0, opts.maxPages);
    const results = await Promise.all(batch.map(async url => {
      const doc = await fetchPage(url);
      pagesScanned++;
      run.progress.text = "Scanning level " + level + ": " + pagesScanned + " pages";
      if (!doc) return { pageLinks: [] };
      const r = harvestFromDoc(doc, url, opts);
      r.images.forEach(i => allImages.add(i));
      r.links.forEach(i => allLinked.add(i));
      return { pageLinks: r.pageLinks };
    }));

    if (level < opts.depth) {
      const next = [];
      for (const r of results) {
        for (const pl of r.pageLinks) {
          if (seenPages.has(pl)) continue;
          if (opts.sameOrigin && new URL(pl).origin !== origin) continue;
          seenPages.add(pl);
          next.push(pl);
        }
      }
      queue = next;
    } else {
      queue = [];
    }
    level++;
  }
  return { images: [...allImages], linked: [...allLinked], pagesScanned };
}

async function downloadAll(urls, folder, delayMs, run) {
  const used = new Map();
  let n = 0;
  for (const url of urls) {
    if (run.cancelled) break;
    let name = guessName(url);
    const c = used.get(name) || 0;
    used.set(name, c + 1);
    if (c > 0) name = c + "-" + name;
    try {
      await browser.downloads.download({
        url, filename: folder + "/" + name, conflictAction: "uniquify", saveAs: false
      });
      n++;
      run.progress.text = "Downloading " + n + "/" + urls.length;
      run.progress.count = n;
    } catch (e) { console.warn("Could not download", url, e); }
    if (!run.cancelled && n < urls.length && delayMs > 0) await sleep(delayMs);
  }
  return n;
}

async function runOne(run) {
  const opts = run.opts;
  run.progress = { text: "Starting...", count: 0 };
  await setBadge("...");

  const { images, linked } = await crawl(run.startUrl, opts, run);
  const merged = [...new Set([...images, ...linked])];
  const n = await downloadAll(merged, run.folder, Math.max(0, opts.downloadDelay) * 1000, run);

  run.progress.text = (run.cancelled ? "Stopped" : "Done") + ": " + n + " images from " + run.label;
  await setBadge(run.cancelled ? "" : String(n));
}

async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    while (runs.length > 0) {
      current = runs.shift();
      try { await runOne(current); }
      catch (e) { current.progress.text = "Run failed: " + (e.message || e); }
      current = null;
      if (runs.length === 0) { await setBadge(""); break; }
    }
  } finally {
    pumping = false;
  }
}

async function startQueued() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab || !/^https?:/.test(tab.url)) return { error: "not-a-webpage" };

  const opts = Object.assign({}, DEFAULTS, await browser.storage.local.get(DEFAULTS));
  let host = "site";
  try { host = sanitizeName(new URL(tab.url).hostname); } catch (e) {}
  const label = host + (tab.url.length > 40 ? "..." : "");
  runs.push({
    startUrl: tab.url,
    opts: Object.assign({}, opts),
    folder: "ImageHarvester/" + host,
    label,
    progress: { text: "Waiting in queue...", count: 0 },
    cancelled: false
  });
  const idx = runs.length; // runs waiting after this one
  pump(); // no-op if already running
  return { ok: true, queued: idx, running: pumping };
}

function statusObject() {
  return {
    running: !!current || pumping,
    waiting: runs.length,
    waitingLabels: runs.map(r => r.label),
    current: current ? {
      label: current.label,
      text: current.progress.text,
      count: current.progress.count
    } : null
  };
}

browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "getConfig") {
    return browser.storage.local.get(DEFAULTS).then(o => Object.assign({}, DEFAULTS, o));
  }
  if (msg.type === "saveConfig") {
    const o = msg.config;
    return browser.storage.local.set({
      depth: Math.max(0, Math.min(4, parseInt(o.depth, 10) || 0)),
      maxPages: Math.max(1, Math.min(200, parseInt(o.maxPages, 10) || 25)),
      sameOrigin: !!o.sameOrigin,
      linkedImages: !!o.linkedImages,
      downloadDelay: Math.max(0, Math.min(60, parseFloat(o.downloadDelay) || 0))
    });
  }
  if (msg.type === "start") return startQueued();
  if (msg.type === "stop") {
    // stop current run AND clear the waiting queue
    if (current) current.cancelled = true;
    const cleared = runs.length;
    runs = [];
    return Promise.resolve({ stopped: true, clearedWaiting: cleared });
  }
  if (msg.type === "clearQueue") {
    const cleared = runs.length;
    runs = [];
    return Promise.resolve({ cleared });
  }
  if (msg.type === "status") return Promise.resolve(statusObject());
  return null;
});
