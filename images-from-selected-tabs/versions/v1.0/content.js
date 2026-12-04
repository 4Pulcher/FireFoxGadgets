// Collects every image URL on this page: embedded ones (img/source/srcset)
// plus images that appear as link targets (thumbnails -> full-size files).

const IMG_EXT = /\.(jpe?g|png|gif|webp|svg|bmp|avif|ico)(\?|#|$)/i;

function collectImages() {
  const images = new Set();
  const linked = new Set();

  document.querySelectorAll("img, source").forEach(el => {
    const candidates = [];
    if (el.tagName === "IMG") {
      if (el.currentSrc) candidates.push(el.currentSrc);
      if (el.src) candidates.push(el.src);
      if (el.srcset) candidates.push(...el.srcset.split(",").map(s => s.trim().split(/\s+/)[0]));
    } else if (el.srcset) {
      candidates.push(...el.srcset.split(",").map(s => s.trim().split(/\s+/)[0]));
    }
    for (const c of candidates) {
      try { images.add(new URL(c, location.href).href); } catch (e) {}
    }
  });

  // CSS background images
  document.querySelectorAll("*").forEach(el => {
    const bg = el.style && el.style.backgroundImage;
    if (bg) {
      for (const m of bg.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
        try { images.add(new URL(m[1], location.href).href); } catch (e) {}
      }
    }
  });

  // <a href> pointing straight at an image file (full-size versions)
  document.querySelectorAll("a[href]").forEach(a => {
    let u;
    try { u = new URL(a.getAttribute("href"), location.href); } catch (e) { return; }
    if (u.protocol !== "http:" && u.protocol !== "https:") return;
    if (IMG_EXT.test(u.pathname) || IMG_EXT.test(u.href)) linked.add(u.href);
  });

  return {
    images: [...images].filter(u => /^https?:/.test(u)),
    linked: [...linked]
  };
}

browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "getImages") return Promise.resolve(collectImages());
  return undefined;
});
