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
  });
}

async function refresh() {
  const s = await browser.runtime.sendMessage({ type: "status" });
  let txt = "";
  if (s.running && s.current) {
    txt = "Running: tab " + s.current.tabIndex + "/" + s.current.tabsTotal
      + ", downloaded " + s.current.downloaded + " images.";
  } else if (s.running) {
    txt = "Running...";
  } else {
    txt = "Idle.";
  }
  if (s.queuedRuns > 0) {
    txt += " Waiting in queue: " + s.queuedRuns + " run(s), " + s.queuedTabs + " tab(s).";
  }
  $("status").textContent = txt;
  if (!pollTimer && (s.running || s.queuedRuns > 0)) {
    pollTimer = setInterval(refresh, 1000);
  } else if (pollTimer && !s.running && s.queuedRuns === 0) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function load() {
  const cfg = await browser.runtime.sendMessage({ type: "getConfig" });
  $("delay").value = cfg.delay;
  $("linkedImages").checked = cfg.linkedImages;
  $("sameFolder").checked = cfg.sameFolder;
  const r = await browser.runtime.sendMessage({ type: "countTabs" });
  $("selinfo").textContent = "Currently selected tabs in this window: " + (r ? r.count : 0)
    + ". (Ctrl+click tabs to select them, then press Start.)";
  await refresh();
}

$("delay").addEventListener("change", save);
$("linkedImages").addEventListener("change", save);
$("sameFolder").addEventListener("change", save);

$("start").addEventListener("click", async () => {
  save();
  const r = await browser.runtime.sendMessage({ type: "start" });
  if (r && r.error === "no-selected-tabs") {
    $("status").textContent = "No tabs selected in this window. Ctrl+click tabs first.";
  } else if (r && r.ok) {
    $("status").textContent = "Queued run for " + r.tabIds.length + " tab(s).";
  }
  await refresh();
});

$("stop").addEventListener("click", async () => {
  await browser.runtime.sendMessage({ type: "stop" });
  $("status").textContent = "Stopping...";
  setTimeout(refresh, 300);
});

$("clearq").addEventListener("click", async () => {
  const r = await browser.runtime.sendMessage({ type: "clearQueue" });
  $("status").textContent = "Cleared " + (r ? r.cleared : 0) + " waiting run(s).";
  await refresh();
});

load();
