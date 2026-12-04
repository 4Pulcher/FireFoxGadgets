const $ = id => document.getElementById(id);
let pollTimer = null;

function save() {
  browser.runtime.sendMessage({
    type: "saveConfig",
    config: {
      delay: parseFloat($("delay").value || "1"),
      linkedImages: $("linkedImages").checked,
      sameFolder: $("sameFolder").checked
    }
  }).catch(() => {});
}

async function refresh() {
  let s;
  try {
    s = await browser.runtime.sendMessage({ type: "status" });
  } catch (e) {
    $("status").textContent = "Background error: " + (e.message || e);
    return;
  }
  if (!s) { $("status").textContent = "No response from background. Reload the addon."; return; }
  let txt = "";
  if (s.running && s.current) {
    txt = "Running: tab " + s.current.tabIndex + "/" + s.current.tabsTotal
      + ", downloaded " + s.current.downloaded + " images";
    if (s.current.tabFail) txt += " (" + s.current.tabFail + " tabs failed)";
    txt += ".";
  } else if (s.running) txt = "Running...";
  else txt = "Idle.";
  if (s.queuedRuns > 0) txt += " Queue: " + s.queuedRuns + " run(s), " + s.queuedTabs + " tab(s).";
  if (s.errors > 0) txt += " Errors: " + s.errors + (s.lastError ? " [" + s.lastError + "]" : "");
  $("status").textContent = txt;
  if (!pollTimer && (s.running || s.queuedRuns > 0)) {
    pollTimer = setInterval(refresh, 1000);
  } else if (pollTimer && !s.running && s.queuedRuns === 0) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function load() {
  let cfg;
  try { cfg = await browser.runtime.sendMessage({ type: "getConfig" }); } catch (e) {}
  if (cfg) {
    $("delay").value = cfg.delay;
    $("linkedImages").checked = cfg.linkedImages;
    $("sameFolder").checked = cfg.sameFolder;
  }
  try {
    const r = await browser.runtime.sendMessage({ type: "countTabs" });
    $("selinfo").textContent = "Selected tabs in this window: " + (r ? r.count : "?")
      + ". (Ctrl+click tabs to select, then Start.)";
  } catch (e) {
    $("selinfo").textContent = "Could not read tab selection.";
  }
  await refresh();
}

$("delay").addEventListener("change", save);
$("linkedImages").addEventListener("change", save);
$("sameFolder").addEventListener("change", save);

$("start").addEventListener("click", async () => {
  save();
  $("status").textContent = "Starting...";
  let r;
  try {
    r = await browser.runtime.sendMessage({ type: "start" });
  } catch (e) {
    $("status").textContent = "Start failed: " + (e.message || e);
    return;
  }
  if (!r) { $("status").textContent = "No response from background. Reload the addon."; return; }
  if (r.error === "no-selected-tabs") {
    $("status").textContent = "No tabs selected in this window. Ctrl+click tabs first.";
  } else if (r.error) {
    $("status").textContent = "Error: " + r.error;
  } else if (r.ok) {
    $("status").textContent = "Queued run for " + r.tabIds.length + " tab(s).";
  }
  await refresh();
});

$("stop").addEventListener("click", async () => {
  await browser.runtime.sendMessage({ type: "stop" }).catch(() => {});
  $("status").textContent = "Stopping...";
  setTimeout(refresh, 300);
});

$("clearq").addEventListener("click", async () => {
  const r = await browser.runtime.sendMessage({ type: "clearQueue" }).catch(() => null);
  $("status").textContent = "Cleared " + (r ? r.cleared : 0) + " waiting run(s).";
  await refresh();
});

$("resetseen").addEventListener("click", async () => {
  await browser.runtime.sendMessage({ type: "resetSeen" }).catch(() => {});
  $("status").textContent = "Deduplication memory cleared.";
  await refresh();
});

load();
