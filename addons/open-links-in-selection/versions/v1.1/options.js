function save() {
  browser.storage.local.set({
    delay: Math.max(0, Math.min(60, parseFloat(document.getElementById("delay").value || "2"))),
    maxTabs: Math.max(1, Math.min(100, parseInt(document.getElementById("maxTabs").value || "25", 10)))
  }).then(() => {
    document.getElementById("status").textContent = "Saved.";
    setTimeout(() => document.getElementById("status").textContent = "", 1500);
  });
}
browser.storage.local.get({ delay: 2, maxTabs: 25 }).then(o => {
  document.getElementById("delay").value = o.delay;
  document.getElementById("maxTabs").value = o.maxTabs;
  document.getElementById("save").addEventListener("click", save);
});
