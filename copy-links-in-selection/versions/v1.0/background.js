// Background script: adds a context-menu entry for selections and copies all
// links found inside the current selection to the clipboard.

browser.menus.create({
  id: "copy-links-in-selection",
  title: "Copy all links in selection",
  contexts: ["selection"]
});

browser.menus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "copy-links-in-selection") return;

  const results = await browser.tabs.executeScript(tab.id, {
    code: `
      (() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed) return [];
        const ranges = [];
        for (let i = 0; i < sel.rangeCount; i++) ranges.push(sel.getRangeAt(i));

        // Collect every anchor whose content intersects the selection.
        const anchors = new Set();
        const add = (node) => {
          let el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
          while (el) {
            if (el.tagName === "A" && el.href) anchors.add(el);
            el = el.parentElement;
          }
        };
        for (const range of ranges) {
          const frag = range.cloneContents();
          frag.querySelectorAll("a[href]").forEach(a => anchors.add(a));
          const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_ALL);
          let n;
          while ((n = walker.nextNode())) {
            if (range.intersectsNode(n)) add(n);
          }
          // Also catch anchors that only partially overlap the range.
          document.querySelectorAll("a[href]").forEach(a => {
            if (range.intersectsNode(a)) anchors.add(a);
          });
        }
        return [...anchors].map(a => a.href);
      })();
    `
  });

  const links = [...new Set((results[0] || []).filter(Boolean))];

  if (links.length === 0) {
    browser.notifications && browser.notifications.create({
      type: "basic",
      title: "Copy Links in Selection",
      message: "No links found in the selection."
    });
    return;
  }

  const text = links.join("\\n");
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    // Fallback for clipboard restrictions in background context.
    await browser.tabs.executeScript(tab.id, {
      code: `navigator.clipboard.writeText(${JSON.stringify(text)});`
    });
  }
});
