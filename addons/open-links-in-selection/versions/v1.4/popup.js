const $ = id => document.getElementById(id);
let pollTimer = null;

function save() {
  browser.runtime.sendMessage({
    type: "saveConfig",
    config: {
      delay: parseFloat($("delay").value || "2"),
      maxTabs: parseInt($("maxTabs").value || "9999", 10)
    }
  });
}

async function refreshStatus() {
  const s = await browser.runtime.sendMessage({ type: "status" });
  if (s && s.running) {
    $("open").disabled = true;
    $("stop").disabled = false;
    $("status").textContent = s.nextIn > 0
      ? "Opening... " + s.opened + "/" + s.total + " done, next tab in " + s.nextIn + "s."
      : "Opening... " + s.opened + "/" + s.total + " done.";
    if (!pollTimer) pollTimer = setInterval(refreshStatus, 1000);
  } else {
    $("open").disabled = false;
    $("stop").disabled = true;
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }
}

async function load() {
  const cfg = await browser.runtime.sendMessage({ type: "getConfig" });
  $("delay").value = cfg.delay;
  $("maxTabs").value = cfg.maxTabs;
  const r = await browser.runtime.sendMessage({ type: "count" });
  if (r && r.error === "cannot-script") {
    $("detected").textContent = "This page cannot be read (browser-internal page?).";
  } else {
    const n = r ? r.count : 0;
    $("detected").textContent = n > 0
      ? "Detected " + n + " link" + (n === 1 ? "" : "s") + " in your selection."
      : "No selection with links yet - select an area on the page first.";
  }
  await refreshStatus();
}

$("delay").addEventListener("change", save);
$("maxTabs").addEventListener("change", save);

$("open").addEventListener("click", async () => {
  save();
  const r = await browser.runtime.sendMessage({ type: "open" });
  if (!r) { $("status").textContent = "Error."; return; }
  if (r.error === "cannot-script") {
    $("status").textContent = "This page cannot be read (browser-internal page?).";
  } else if (r.error === "already-running") {
    $("status").textContent = "Already running (" + r.opened + "/" + r.total + ").";
  } else if (r.total === 0) {
    $("status").textContent = "No links found in the selection.";
  } else {
    $("status").textContent = "Starting: " + r.total + " links queued.";
  }
  await refreshStatus();
});

$("stop").addEventListener("click", async () => {
  await browser.runtime.sendMessage({ type: "stop" });
  $("status").textContent = "Stopping...";
  setTimeout(refreshStatus, 200);
});

load();
