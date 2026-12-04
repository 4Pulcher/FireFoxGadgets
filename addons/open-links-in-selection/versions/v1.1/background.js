// Right-click on a selection -> open every page link inside it in new
// background tabs, spaced out by a configurable delay (default 2 seconds).

const DEFAULTS = { delay: 2, maxTabs: 25 };

browser.menus.create({
  id: "open-links-in-selection",
  title: "Open all links in selection",
  contexts: ["selection"]
});

const COLLECT = `
  (() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return [];
    const anchors = new Set();
    for (let i = 0; i < sel.rangeCount; i++) {
      const range = sel.getRangeAt(i);
      range.cloneContents().querySelectorAll("a[href]").forEach(a => anchors.add(a));
      document.querySelectorAll("a[href]").forEach(a => {
        if (range.intersectsNode(a)) anchors.add(a);
      });
    }
    const urls = [];
    for (const a of anchors) {
      let u;
      try { u = new URL(a.getAttribute("href"), location.href); } catch (e) { continue; }
      if (u.protocol !== "http:" && u.protocol !== "https:") continue;
      if (/\\.(jpe?g|png|gif|webp|svg|bmp|avif|ico|pdf|zip|rar|7z|gz|tar|mp[34]|m4a|wav|ogg|webm|mov|docx?|xlsx?|pptx?|csv|txt|epub|exe|dmg|apk)(\\?|#|$)/i.test(u.pathname)) continue;
      u.hash = "";
      urls.push(u.href);
    }
    return [...new Set(urls)];
  })();
`;

async function countLinks(tab) {
  try {
    const r = await browser.tabs.executeScript(tab.id, { code: COLLECT });
    return (r[0] || []).length;
  } catch (e) { return 0; }
}

browser.menus.onShown.addListener(async (info, tab) => {
  if (!info.contexts.includes("selection")) return;
  const count = await countLinks(tab);
  browser.menus.update("open-links-in-selection", {
    title: count === 0
      ? "Open all links in selection (none found)"
      : "Open all " + count + " link" + (count === 1 ? "" : "s") + " in selection"
  });
  browser.menus.refresh();
});

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

browser.menus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "open-links-in-selection") return;
  const opts = Object.assign({}, DEFAULTS, await browser.storage.local.get(DEFAULTS));
  const results = await browser.tabs.executeScript(tab.id, { code: COLLECT });
  const urls = [...new Set((results[0] || []).filter(Boolean))].slice(0, opts.maxTabs);
  if (urls.length === 0) return;

  const delayMs = Math.max(0, opts.delay) * 1000;

  // Open in reverse so they appear in the tab bar in reading order.
  for (let i = urls.length - 1; i >= 0; i--) {
    await browser.tabs.create({
      url: urls[i],
      active: false,
      index: tab.index + 1,
      cookieStoreId: tab.cookieStoreId || undefined
    });
    // Wait between tabs (skip the wait after the last one).
    if (i > 0 && delayMs > 0) await sleep(delayMs);
  }
});
