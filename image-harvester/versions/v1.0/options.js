function save() {
  browser.storage.local.set({
    depth: Math.max(0, Math.min(4, parseInt(document.getElementById("depth").value || "2", 10))),
    maxPages: Math.max(1, Math.min(200, parseInt(document.getElementById("maxPages").value || "25", 10))),
    sameOrigin: document.getElementById("sameOrigin").checked,
    linkedImages: document.getElementById("linkedImages").checked
  }).then(() => {
    document.getElementById("status").textContent = "Saved.";
    setTimeout(() => document.getElementById("status").textContent = "", 1500);
  });
}
browser.storage.local.get({ depth: 2, maxPages: 25, sameOrigin: true, linkedImages: true }).then(o => {
  document.getElementById("depth").value = o.depth;
  document.getElementById("maxPages").value = o.maxPages;
  document.getElementById("sameOrigin").checked = o.sameOrigin;
  document.getElementById("linkedImages").checked = o.linkedImages;
  document.getElementById("save").addEventListener("click", save);
});
