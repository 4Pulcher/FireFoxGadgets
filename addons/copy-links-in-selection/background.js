// Context menu + popup-driven copying of all links inside the page selection.
// Format is configurable in the popup: plain URLs or Markdown links.

const DEFAULTS = { format: "plain", sort: true };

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
    const seen = new Set();
    const out = [];
    for (const a of anchors) {
      let u;
      try { u = new URL(a.getAttribute("href"), location.href); } catch (e) { continue; }
      if (u.protocol !== "http:" && u.protocol !== "https:") continue;
      u.hash = "";
      if (seen.has(u.href)) continue;
      seen.add(u.href);
      out.push({ href: u.href, text: (a.textContent || "").trim().replace(/\\s+/g, " ") || u.href });
    }
    return out;
  })();
`;

async function getConfig() {
  return Object.assign({}, DEFAULTS, await browser.storage.local.get(DEFAULTS));
}

async function collectFromActiveTab() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tabs[0]) return [];
  const results = await browser.tabs.executeScript(tabs[0].id, { code: COLLECT });
  return results[0] || [];
}

function formatLinks(links, cfg) {
  let lines;
  if (cfg.format === "markdown") {
    lines = links.map(l => "[" + l.text.replace(/([\\[\\]])/g, "\\$1") + "](" + l.href + ")");
  } else {
    lines = links.map(l => l.href);
  }
  if (cfg.sort) lines.sort();
  return lines.join("\n");
}

async function copySelection() {
  const links = await collectFromActiveTab();
  if (!links.length) return 0;
  const cfg = await getConfig();
  const text = formatLinks(links, cfg);
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    await browser.tabs.executeScript(tabs[0].id, {
      code: "navigator.clipboard.writeText(" + JSON.stringify(text) + ");"
    });
  }
  return links.length;
}

browser.menus.create({
  id: "copy-links-in-selection",
  title: "Copy all links in selection",
  contexts: ["selection"]
});

browser.menus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== "copy-links-in-selection") return;
  await copySelection();
});

browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "copySelection") return copySelection().then(count => ({ count }));
  if (msg.type === "getConfig") return getConfig();
  return null;
});
