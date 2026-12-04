// Click the toolbar icon to toggle smooth auto-scrolling:
// half the viewport height per second. Scrolls the scrolling
// container under the middle of the viewport (works on pages
// that scroll in an inner element too).

const TOGGLE = `
  (() => {
    if (window.__autoScroll) {
      cancelAnimationFrame(window.__autoScroll.raf);
      window.__autoScroll = null;
      return { running: false };
    }
    const speedFactor = 0.5;  // viewport heights per second

    const findScroller = () => {
      const doc = document.scrollingElement || document.documentElement;
      if (doc.scrollHeight > doc.clientHeight + 2) return doc;
      const els = document.querySelectorAll("*");
      for (const el of els) {
        const s = getComputedStyle(el);
        if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 2) return el;
      }
      return doc;
    };

    let scroller = findScroller();
    const state = window.__autoScroll = { raf: 0 };
    let last = performance.now();

    const step = (now) => {
      if (window.__autoScroll !== state) return;  // stopped
      // Re-detect scroller if the layout changed (SPA navigation etc.)
      if (scroller.scrollHeight <= scroller.clientHeight + 2) scroller = findScroller();
      const perSecond = window.innerHeight * speedFactor;
      const dt = Math.min(now - last, 250) / 1000;
      last = now;
      scroller.scrollBy({ top: perSecond * dt, left: 0, behavior: "auto" });
      // Stop automatically at the bottom of the page.
      const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
      if (atBottom) {
        window.__autoScroll = null;
        return;
      }
      state.raf = requestAnimationFrame(step);
    };
    state.raf = requestAnimationFrame(step);
    return { running: true };
  })();
`;

browser.browserAction.onClicked.addListener(async tab => {
  try {
    const results = await browser.tabs.executeScript(tab.id, { code: TOGGLE });
    const running = results[0] && results[0].running;
    await browser.browserAction.setBadgeText({ text: running ? "\u25B6" : "" });
    await browser.browserAction.setBadgeBackgroundColor({ color: "#3aa757" });
  } catch (e) {
    // Page may not allow scripts; reset badge.
    await browser.browserAction.setBadgeText({ text: "!" });
    await browser.browserAction.setBadgeBackgroundColor({ color: "#d94a4a" });
    setTimeout(async () => browser.browserAction.setBadgeText({ text: "" }), 1500);
  }
});
