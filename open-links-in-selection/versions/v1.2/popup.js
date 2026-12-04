const $ = id => document.getElementById(id);

function save() {
  browser.runtime.sendMessage({
    type: "saveConfig",
    config: {
      delay: parseFloat($("delay").value || "2"),
      maxTabs: parseInt($("maxTabs").value || "25", 10)
    }
  });
}

async function load() {
  const cfg = await browser.runtime.sendMessage({ type: "getConfig" });
  $("delay").value = cfg.delay;
  $("maxTabs").value = cfg.maxTabs;
}

$("delay").addEventListener("change", save);
$("maxTabs").addEventListener("change", save);

$("open").addEventListener("click", async () => {
  save();
  $("status").textContent = "Opening...";
  const r = await browser.runtime.sendMessage({ type: "open" });
  if (r && r.total) {
    $("status").textContent = r.cancelled
      ? "Stopped after " + r.opened + "/" + r.total + " tabs."
      : "Opened " + r.opened + " tab" + (r.opened === 1 ? "" : "s") + ".";
  } else {
    $("status").textContent = "No links found in the selection.";
  }
});

$("stop").addEventListener("click", () => {
  browser.runtime.sendMessage({ type: "stop" });
});

load();
