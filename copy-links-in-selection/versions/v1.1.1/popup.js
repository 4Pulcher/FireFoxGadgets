const $ = id => document.getElementById(id);

function save() {
  browser.storage.local.set({
    format: $("format").value,
    sort: $("sort").checked
  });
}

async function load() {
  const cfg = await browser.runtime.sendMessage({ type: "getConfig" });
  $("format").value = cfg.format;
  $("sort").checked = cfg.sort;
}

$("format").addEventListener("change", save);
$("sort").addEventListener("change", save);

$("copy").addEventListener("click", async () => {
  $("status").textContent = "Working...";
  const r = await browser.runtime.sendMessage({ type: "copySelection" });
  $("status").textContent = r && r.count
    ? "Copied " + r.count + " link" + (r.count === 1 ? "" : "s") + "."
    : "No links found in the selection.";
});

load();
