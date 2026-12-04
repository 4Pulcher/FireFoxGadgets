const $ = id => document.getElementById(id);
let pollTimer = null;

function configFromUI() {
  return {
    depth: parseInt($("depth").value || "2", 10),
    maxPages: parseInt($("maxPages").value || "25", 10),
    sameOrigin: $("sameOrigin").checked,
    linkedImages: $("linkedImages").checked,
    downloadDelay: parseFloat($("downloadDelay").value || "2")
  };
}

async function refreshStatus() {
  let s;
  try { s = await browser.runtime.sendMessage({ type: "status" }); }
  catch (e) { $("progress").textContent = "No response from background. Reload the addon."; return; }
  if (!s) { $("progress").textContent = "No response from background. Reload the addon."; return; }

  let txt = "";
  if (s.running && s.current) {
    txt = "[" + s.current.label + "] " + s.current.text;
  } else if (s.running) {
    txt = "Running...";
  } else {
    txt = "Idle.";
  }
  if (s.waiting > 0) {
    txt += " Waiting in queue: " + s.waiting
      + (s.waitingLabels && s.waitingLabels.length ? " (" + s.waitingLabels.join(", ") + ")" : "") + ".";
  }
  $("progress").textContent = txt;

  $("start").textContent = s.running ? "Start (add to queue)" : "Start";
  $("stop").disabled = !s.running;
  $("clearq").disabled = s.waiting === 0;

  if ((s.running || s.waiting > 0) && !pollTimer) {
    pollTimer = setInterval(refreshStatus, 1000);
  } else if (!s.running && s.waiting === 0 && pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function load() {
  try {
    const cfg = await browser.runtime.sendMessage({ type: "getConfig" });
    $("depth").value = cfg.depth;
    $("maxPages").value = cfg.maxPages;
    $("sameOrigin").checked = cfg.sameOrigin;
    $("linkedImages").checked = cfg.linkedImages;
    $("downloadDelay").value = cfg.downloadDelay;
  } catch (e) {}
  await refreshStatus();
}

["depth", "maxPages", "sameOrigin", "linkedImages", "downloadDelay"].forEach(id => {
  $(id).addEventListener("change", async () => {
    await browser.runtime.sendMessage({ type: "saveConfig", config: configFromUI() }).catch(() => {});
  });
});

$("start").addEventListener("click", async () => {
  await browser.runtime.sendMessage({ type: "saveConfig", config: configFromUI() }).catch(() => {});
  let r;
  try { r = await browser.runtime.sendMessage({ type: "start" }); }
  catch (e) { $("progress").textContent = "Start failed: " + (e.message || e); return; }
  if (!r) { $("progress").textContent = "No response from background. Reload the addon."; return; }
  if (r.error === "not-a-webpage") {
    $("progress").textContent = "Open a normal web page first, then press Start.";
    return;
  }
  if (r.error) { $("progress").textContent = "Error: " + r.error; return; }
  $("progress").textContent = r.queued > 0
    ? "Queued (position " + r.queued + "): runs one after the previous one."
    : "Starting...";
  await refreshStatus();
});

$("stop").addEventListener("click", async () => {
  await browser.runtime.sendMessage({ type: "stop" }).catch(() => {});
  $("progress").textContent = "Stopping current run and clearing queue...";
  setTimeout(refreshStatus, 400);
});

$("clearq").addEventListener("click", async () => {
  const r = await browser.runtime.sendMessage({ type: "clearQueue" }).catch(() => null);
  $("progress").textContent = "Cleared " + (r ? r.cleared : 0) + " waiting run(s).";
  await refreshStatus();
});

load();
