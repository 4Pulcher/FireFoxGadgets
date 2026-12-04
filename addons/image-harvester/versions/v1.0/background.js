// Image Harvester - click the toolbar icon to download all images found on:
//  - the current page
//  - the pages the current page links to
//  - the pages those link to (up to "depth" levels)
// Images that appear as links (e.g. thumbnails pointing to full-size files)
// are downloaded too.

const DEFAULTS = { depth: 2, maxPages: 25, sameOrigin: true, linkedImages: true };
const IMG_EXT = /\.(jpe?g|png|gif|webp|svg|bmp|avif|ico)(\?|#|$)/i;
const PAGE_EXT = /\.(html?|php|aspx?|jsp|cgi)(\?|#|$)/i;

function sanitizeName(s) {
  return (s || "image").replace(/[\\/:*?"<>|\0]+/g, "_").replace(/^\.+/, "").slice(0, 120);
}

function guessName(url) {
  let name = "";
  try {
    name = new URL(url).pathname.split("/").filter(Boolean).pop() || "";
  } catch (e) {}
  if (!IMG_EXT.test(name)) name = name.replace(/\.[a-z0-9]+$/i, "") || "image";
  return sanitizeName(name);
}

async function setBadge(text, color) {
  await browser.browserAction.setBadgeBackgroundColor({ color: color || "#4a90d9" });
  await browser.browserAction.setBadgeText({ text: text || "" });
}

// Collect image URLs and page links from a document (object URL, pre-parsed).
function harvestFromDoc(doc, base, opts) {
  const images = new Set();
  const links = new Set();
  const pageLinks = new Set();

  doc.querySelectorAll("img, source").forEach(el => {
    const candidates = [];
    if (el.tagName === "IMG") {
      if (el.currentSrc) candidates.push(el.currentSrc);
      if (el.src) candidates.push(el.src);
      if (el.srcset) {
        const best = el.srcset.split(",").map(s => s.trim().split(/\s+/)[0]);
        candidates.push(...best);
      }
    } else if (el.srcset) {
      candidates.push(...el.srcset.split(",").map(s => s.trim().split(/\s+/)[0]));
    }
    for (const c of candidates) {
      try { images.add(new URL(c, base).href); } catch (e) {}
    }
  });

  // CSS background images
  doc.querySelectorAll("*").forEach(el => {
    const bg = el.style && el.style.backgroundImage;
    if (bg) {
      const m = bg.matchAll(/url\(["']?([^"')]+)["']?\)/g);
      for (const x of m) { try { images.add(new URL(x[1], base).href); } catch (e) {} }
    }
  });

  // <a href> targets: either image links (downloads) or page links (to crawl)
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

// Fetch a page and parse it. Returns null on failure.
async function fetchPage(url) {
  try {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (ct && !/html|xml/.test(ct) && !PAGE_EXT.test(url)) return null;
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    return doc;
  } catch (e) {
    return null;
  }
}

async function crawl(startUrl, opts) {
  const allImages = new Set();     // images embedded in pages
  const allLinked = new Set();     // images that are link targets
  const seenPages = new Set([startUrl]);
  let queue = [startUrl];
  const origin = new URL(startUrl).origin;

  let level = 0;
  while (queue.length && level <= opts.depth) {
    const next = [];
    const batch = queue.slice(0, opts.maxPages);
    let done = 0;
    const results = await Promise.all(batch.map(async url => {
      const doc = await fetchPage(url);
      done++;
      await setBadge("L" + level + ":" + done + "/" + batch.length);
      if (!doc) return { pageLinks: [] };
      const r = harvestFromDoc(doc, url, opts);
      r.images.forEach(i => allImages.add(i));
      r.links.forEach(i => allLinked.add(i));
      return { pageLinks: r.pageLinks };
    }));
    if (level < opts.depth) {
      for (const r of results) {
        for (const pl of r.pageLinks) {
          if (seenPages.has(pl)) continue;
          if (opts.sameOrigin && new URL(pl).origin !== origin) continue;
          seenPages.add(pl);
          next.push(pl);
        }
      }
    }
    queue = next;
    level++;
  }
  return { images: [...allImages], linked: [...allLinked] };
}

async function downloadAll(urls, folder) {
  const used = new Map();
  let n = 0;
  for (const url of urls) {
    let name = guessName(url);
    const c = used.get(name) || 0;
    used.set(name, c + 1);
    if (c > 0) name = c + "-" + name;
    try {
      await browser.downloads.download({
        url,
        filename: folder + "/" + name,
        conflictAction: "uniquify",
        saveAs: false
      });
      n++;
    } catch (e) {
      console.warn("Could not download", url, e);
    }
  }
  return n;
}

browser.browserAction.onClicked.addListener(async tab => {
  if (!tab.url || !/^https?:/.test(tab.url)) {
    await setBadge("!", "#d94a4a");
    setTimeout(() => setBadge(""), 2000);
    return;
  }
  const opts = Object.assign({}, DEFAULTS, await browser.storage.local.get(DEFAULTS));

  await setBadge("...", "#4a90d9");
  let host = "site";
  try { host = sanitizeName(new URL(tab.url).hostname); } catch (e) {}
  const folder = "ImageHarvester/" + host;

  const { images, linked } = await crawl(tab.url, opts);

  // Linked (full-size) images win over duplicates of embedded ones.
  const merged = [...new Set([...images, ...linked])];
  const n = await downloadAll(merged, folder);

  await setBadge(String(n), "#3aa757");
  setTimeout(() => setBadge(""), 5000);
});
