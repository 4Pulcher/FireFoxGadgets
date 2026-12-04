// Images from Selected Tabs v1.1 - content script
(() => {
  if (window.__imagesFromTabsInjected) return;
  window.__imagesFromTabsInjected = true;

  browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.type === "collectImages") {
      try {
        const urls = new Set();
        // embedded images
        for (const img of document.images) {
          if (img.src) urls.add(img.src);
          if (img.currentSrc) urls.add(img.currentSrc);
        }
        // srcset variants
        for (const img of document.images) {
          if (img.srcset) {
            for (const part of img.srcset.split(",")) {
              const u = (part.trim().split(/\s+/)[0] || "");
              try { if (u) urls.add(new URL(u, location.href).href); } catch (e) {}
            }
          }
        }
        // linked full-size images (anchors pointing at image files)
        const imgExt = /\.(jpe?g|png|gif|webp|bmp|svg|avif)(\?|#|$)/i;
        for (const a of document.links) {
          try {
            const href = new URL(a.href, location.href).href;
            if (imgExt.test(href)) urls.add(href);
          } catch (e) {}
        }
        // CSS background images
        for (const el of document.querySelectorAll("*")) {
          const bg = getComputedStyle(el).backgroundImage;
          if (bg && bg !== "none") {
            const re = /url\(["']?(.*?)["']?\)/g;
            let m;
            while ((m = re.exec(bg))) {
              try { urls.add(new URL(m[1], location.href).href); } catch (e) {}
            }
          }
        }
        sendResponse({ ok: true, url: location.href, images: [...urls] });
      } catch (e) {
        sendResponse({ ok: false, error: e.message });
      }
    }
    return false;
  });
})();
