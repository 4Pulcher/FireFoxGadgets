const $ = id => document.getElementById(id);
let pollTimer = null;

function save() {
  browser.runtime.sendMessage({
    type: "saveConfig",
    config: {
      delay: parseFloat($("delay").value || "2"),
      linkedImages: $("linkedImages").checked,
      sameFolder: $("sameFolder").checked
    }
  });
}

async function refreshStatus() {
  const s = await browser.runtime.sendMessage({ type: "status" });
  $("progress").textContent = s.text + (s.lastError ? " [last error: " + s.lastError + "]" : "");
  $("start").disabled = s.running;
  $("stop").disabled = !s.running;
  if (s.running && !pollTimer) pollTimer = setInterval(refreshStatus, 1000);
  if (!s.running && pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}

async function load() {
  const cfg = await browser.runtime.sendMessage({ type: "getConfig" });
  $("delay").value = cfg.delay;
  $("linkedImages").checked = cfg.linkedImages;
  $("sameFolder").checked = cfg.sameFolder;
  const t = await browser.runtime.sendMessage({ type: "countTabs" });
  const n = t ? t.count : 0;
  $("tabs").textContent = n > 1
    ? n + " tabs selected (Ctrl+click tabs to change selection)."
    : "1 tab selected. Ctrl+click more tabs to harvest several at once.";
  await refreshStatus();
}

["delay", "linkedImages", "sameFolder"].forEach(id =>
  $(id).addEventListener("change", save));

$("start").addEventListener("click", async () => {
  save();
  const r = await browser.runtime.sendMessage({ type: "start" });
  if (!r) { $("progress").textContent = "Error."; return; }
  if (r.error === "already-running") {
    $("progress").textContent = "Already running.";
  } else if (r.started) {
    $("progress").textContent = "Starting on " + r.tabs + " tab(s)...";
  }
  await refreshStatus();
});

$("stop").addEventListener("click", async () => {
  await browser.runtime.sendMessage({ type: "stop" });
  $("progress").textContent = "Stopping...";
});

load();
