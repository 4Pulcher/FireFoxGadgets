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
  // Show how many links the extension currently sees in your selection.
  const r = await browser.runtime.sendMessage({ type: "count" });
  if (r && r.error === "cannot-script") {
    $("detected").textContent = "This page cannot be read (browser-internal page?).";
  } else {
    const n = r ? r.count : 0;
    $("detected").textContent = n > 0
      ? "Detected " + n + " link" + (n === 1 ? "" : "s") + " in your selection."
      : "No selection with links detected yet - select an area on the page first.";
  }
}

$("delay").addEventListener("change", save);
$("maxTabs").addEventListener("change", save);

$("open").addEventListener("click", async () => {
  save();
  $("status").textContent = "Opening...";
  const r = await browser.runtime.sendMessage({ type: "open" });
  if (!r) { $("status").textContent = "Error."; return; }
  if (r.error === "cannot-script") {
    $("status").textContent = "This page cannot be read (browser-internal page?).";
  } else if (r.total) {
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
