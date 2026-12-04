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

async function load() {
  const cfg = await browser.runtime.sendMessage({ type: "getConfig" });
  $("depth").value = cfg.depth;
  $("maxPages").value = cfg.maxPages;
  $("sameOrigin").checked = cfg.sameOrigin;
  $("linkedImages").checked = cfg.linkedImages;
  $("downloadDelay").value = cfg.downloadDelay;
  await refreshStatus();
}

async function refreshStatus() {
  const s = await browser.runtime.sendMessage({ type: "status" });
  $("progress").textContent = s.progress.text;
  $("start").disabled = s.running;
  $("stop").disabled = !s.running;
  if (s.running && !pollTimer) {
    pollTimer = setInterval(refreshStatus, 1000);
  } else if (!s.running && pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

["depth", "maxPages", "sameOrigin", "linkedImages", "downloadDelay"].forEach(id => {
  $(id).addEventListener("change", async () => {
    await browser.runtime.sendMessage({ type: "saveConfig", config: configFromUI() });
  });
});

$("start").addEventListener("click", async () => {
  await browser.runtime.sendMessage({ type: "saveConfig", config: configFromUI() });
  $("progress").textContent = "Starting...";
  browser.runtime.sendMessage({ type: "start" });
  $("start").disabled = true;
  $("stop").disabled = false;
  if (!pollTimer) pollTimer = setInterval(refreshStatus, 1000);
});

$("stop").addEventListener("click", async () => {
  await browser.runtime.sendMessage({ type: "stop" });
  $("progress").textContent = "Stopping...";
});

load();
