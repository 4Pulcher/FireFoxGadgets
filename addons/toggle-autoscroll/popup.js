const $ = id => document.getElementById(id);

async function refresh() {
  const s = await browser.runtime.sendMessage({ type: "status" });
  $("status").textContent = s.running ? "Scrolling..." : "Stopped.";
  $("start").disabled = s.running;
  $("stop").disabled = !s.running;
}

async function load() {
  const cfg = await browser.runtime.sendMessage({ type: "getConfig" });
  $("speed").value = cfg.speed;
  await refresh();
}

$("speed").addEventListener("change", () => {
  browser.runtime.sendMessage({
    type: "saveConfig",
    config: { speed: parseFloat($("speed").value || "1") }
  });
});

$("start").addEventListener("click", async () => {
  await browser.runtime.sendMessage({ type: "saveConfig", config: { speed: parseFloat($("speed").value || "1") } });
  await browser.runtime.sendMessage({ type: "start" });
  await refresh();
});

$("stop").addEventListener("click", async () => {
  await browser.runtime.sendMessage({ type: "stop" });
  await refresh();
});

load();
