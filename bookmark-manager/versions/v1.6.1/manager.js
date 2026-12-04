// Bookmark Manager v1.0 - manager tab logic.
// Works on an in-memory copy of the bookmark tree; nothing is applied to the
// real bookmarks until SAVE is pressed.

// ---------------- pure helpers (also unit-testable) ----------------

// Canonical key that decides "these two bookmarks are the same place".
// Ignores scheme, www. prefix, trailing slash and #hash; keeps path + query.
function canonicalKey(url) {
  try {
    const u = new URL(url);
    if (u.protocol === "http:" || u.protocol === "https:") {
      const host = u.hostname.toLowerCase().replace(/^www\./, "");
      return host + u.pathname.replace(/\/+$/, "") + u.search;
    }
    return url.toLowerCase();
  } catch (e) {
    return String(url).toLowerCase();
  }
}

// Preference score: higher wins and stays unselected.
// - HTTPS beats HTTP
// - host "www.domain.X" or plain "domain.X" beats other subdomains
// - shorter total URL as a final tiebreaker
function preferenceScore(url) {
  let s = 0;
  try {
    const u = new URL(url);
    if (u.protocol === "https:") s += 2;
    const host = u.hostname.toLowerCase();
    const parts = host.split(".");
    const isApex = parts.length <= 2;                    // domain.X
    const isWww = /^www\./.test(host);                   // www.domain.X
    if (isApex || isWww) s += 1;
    s -= host.length * 0.001;                            // prefer shorter hosts
  } catch (e) {}
  s -= url.length * 0.0005;
  return s;
}

// Given [{id, url}], returns ids of the non-preferred duplicates.
// The preferred bookmark of each duplicate group is NOT included.
function nonPreferredIds(items) {
  const groups = new Map(); // key -> [{id, url, score}]
  for (const it of items) {
    const k = canonicalKey(it.url);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push({ id: it.id, url: it.url, score: preferenceScore(it.url) });
  }
  const out = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => b.score - a.score);
    for (let i = 1; i < group.length; i++) out.push(group[i].id);
  }
  return out;
}

// ---------------- page state ----------------
let root = null;                    // in-memory bookmark tree
const deletedIds = new Set();       // pending deletes
const urlUpdates = new Map();      // id -> new url (pending)
const titleUpdates = new Map();    // id -> new title (pending)
let checking = false;
let saving = false;

const $ = id => document.getElementById(id);

function logLine(text, cls) {
  const d = document.createElement("div");
  if (cls) d.className = cls;
  const t = new Date().toTimeString().slice(0, 8);
  d.textContent = "[" + t + "] " + text;
  $("log").appendChild(d);
  $("log").scrollTop = $("log").scrollHeight;
}

function busy(on) {
  $("busy").textContent = "working...";
  $("busy").style.display = on ? "block" : "none";
}

// top-right status: "Task: 3/42 .. checking"
function busyTask(cur, tot, label) {
  const b = $("busy");
  b.style.display = "block";
  b.textContent = "Task: " + cur + "/" + tot + " .. " + label;
}

// ---------------- model ----------------
function toModel(node, parentId) {
  const m = { id: node.id, parentId, title: node.title || "", type: node.type, url: node.url || null, children: [], checked: false };
  if (node.children) for (const c of node.children) m.children.push(toModel(c, node.id));
  return m;
}

async function loadTree() {
  const tree = await browser.bookmarks.getTree();
  root = tree[0] ? toModel(tree[0], null) : null;
  deletedIds.clear();
  urlUpdates.clear();
  titleUpdates.clear();
}

// walk all leaf bookmark nodes (not deleted)
function eachItem(fn) {
  (function walk(n) {
    if (n.type !== "folder" && !deletedIds.has(n.id)) fn(n);
    for (const c of n.children) walk(c);
  })(root);
}

function paneFilter(n) {
  if (!n.url) return false; // separators have no url
  return /^https?:/i.test(n.url) ? "url" : "uri";
}

function setChecked(n, val) {
  if (n.type === "folder") {
    for (const c of n.children) setChecked(c, val);
  } else {
    n.checked = val;
  }
}

// ---------------- rendering ----------------
function render() {
  renderPane($("url-tree"), "url");
  renderPane($("uri-tree"), "uri");
  const pending = deletedIds.size + urlUpdates.size + titleUpdates.size;
  $("save").textContent = pending > 0 ? "SAVE (" + pending + " pending)" : "SAVE";
}

function renderPane(container, pane) {
  container.textContent = "";
  const ul = document.createElement("ul");
  ul.className = "nested";
  let count = 0;
  for (const child of root.children) count += renderNode(ul, child, pane);
  container.appendChild(ul);
  if (count === 0) {
    const p = document.createElement("p");
    p.textContent = pane === "url" ? "No http/https bookmarks." : "No other URIs.";
    p.style.color = "#999";
    container.appendChild(p);
  }
}

function renderNode(ul, node, pane) {
  if (node.type !== "folder") {
    const which = paneFilter(node);
    if (which !== pane) return 0;
    const li = document.createElement("li");
    li.className = "item" + (deletedIds.has(node.id) ? " deleted" : "");
    const label = document.createElement("div");
    label.className = "label";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = node.checked;
    cb.disabled = deletedIds.has(node.id);
    cb.addEventListener("click", () => { node.checked = cb.checked; });
    label.appendChild(cb);
    const title = document.createElement("span");
    if (titleUpdates.has(node.id)) {
      title.innerHTML = "";
      const old = document.createElement("span");
      old.className = "old-url";
      old.textContent = node.title || "(no title)";
      const nw = document.createElement("span");
      nw.className = "new-url";
      nw.textContent = " \u2192 " + titleUpdates.get(node.id);
      title.appendChild(old);
      title.appendChild(nw);
    } else {
      title.textContent = node.title || "(no title)";
    }
    label.appendChild(title);
    if (urlUpdates.has(node.id)) {
      const old = document.createElement("span");
      old.className = "old-url";
      old.textContent = node.url;
      const nw = document.createElement("span");
      nw.className = "new-url";
      nw.textContent = " \u2192 " + urlUpdates.get(node.id);
      label.appendChild(old);
      label.appendChild(nw);
    } else if (node.url) {
      const u = document.createElement("span");
      u.className = "url";
      u.textContent = node.url;
      label.appendChild(u);
    }
    li.appendChild(label);
    ul.appendChild(li);
    return 1;
  }
  // folder: only render if it (recursively) contains items of this pane
  const folderUl = document.createElement("ul");
  folderUl.className = "nested";
  let count = 0;
  for (const c of node.children) count += renderNode(folderUl, c, pane);
  if (count === 0) return 0;
  const li = document.createElement("li");
  li.className = "folder";
  const label = document.createElement("div");
  label.className = "label";
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.title = "select all in this folder";
  cb.checked = node.children.every(function allChecked(n) {
    return (n.type === "folder" ? n.children.every(allChecked) : n.checked);
  });
  cb.addEventListener("click", () => setChecked(node, cb.checked));
  label.appendChild(cb);
  const t = document.createElement("span");
  t.textContent = "\uD83D\uDCC1 " + (node.title || "(folder)");
  label.appendChild(t);
  li.appendChild(label);
  li.appendChild(folderUl);
  ul.appendChild(li);
  return count;
}

// ---------------- actions ----------------
function selectDoubles(pane) {
  const items = [];
  eachItem(n => { if (paneFilter(n) === pane) items.push({ id: n.id, url: urlUpdates.get(n.id) || n.url }); });
  const ids = nonPreferredIds(items);
  const idset = new Set(ids);
  eachItem(n => { if (idset.has(n.id)) n.checked = true; else if (paneFilter(n) === pane) n.checked = false; });
  logLine("Selected " + ids.length + " duplicate " + (pane === "url" ? "URL" : "URI") + " bookmark(s) (preferred copies left unselected).");
  render();
}

function deleteSelected(pane) {
  let n = 0;
  eachItem(item => {
    if (item.checked && paneFilter(item) === pane) {
      deletedIds.add(item.id);
      urlUpdates.delete(item.id);
      titleUpdates.delete(item.id);
      item.checked = false;
      n++;
    }
  });
  logLine("Marked " + n + " " + (pane === "url" ? "URL" : "URI") + " bookmark(s) for deletion (applied on SAVE).");
  render();
}

async function checkSelected(pane) {
  if (checking || saving) return;
  // Test ALL existing bookmarks in this pane, selected or not.
  const targets = [];
  eachItem(n => { if (paneFilter(n) === pane) targets.push(n); });
  if (targets.length === 0) { logLine("Nothing to check in this tree.", "err"); return; }
  checking = true;
  busy(true);
  let dead = 0, alive = 0, redirects = 0;
  logLine("Checking all " + targets.length + " " + (pane === "url" ? "URL" : "URI") + " bookmark(s)... redirects become pending URL updates (applied on SAVE); dead ones get selected.");
  for (let i = 0; i < targets.length; i++) {
    const n = targets[i];
    const orig = urlUpdates.get(n.id) || n.url;
    if (!/^https?:/i.test(orig)) {
      logLine("[" + (i + 1) + "/" + targets.length + "] \u2013 " + (n.title || orig) + ": not fetchable, skipped");
      continue;
    }
    try {
      const res = await fetch(orig, { credentials: "omit", redirect: "follow" });
      const final = res.url || orig;
      const gone = res.status === 404 || res.status === 410 || res.status === 451;
      if (gone) {
        n.checked = true; // dead: select it so Delete selected can remove it
        dead++;
        logLine("[" + (i + 1) + "/" + targets.length + "] \u2717 DEAD (HTTP " + res.status + ") " + (n.title || orig) + ": " + orig + "  [selected]", "err");
      } else if (final !== orig) {
        n.checked = false;
        urlUpdates.set(n.id, final); // redirect: pending URL replacement, applied on SAVE
        redirects++;
        alive++;
        logLine("[" + (i + 1) + "/" + targets.length + "] \u2713 " + (n.title || orig) + ": " + orig + "  \u2192  " + final, "ok");
      } else {
        n.checked = false;
        alive++;
      }
    } catch (e) {
      // network/DNS error: the URL cannot be reached at all -> treat as dead
      n.checked = true;
      dead++;
      logLine("[" + (i + 1) + "/" + targets.length + "] \u2717 DEAD (unreachable) " + orig + ": " + (e.message || e) + "  [selected]", "err");
    }
    busyTask(i + 1, targets.length, "checking");
    await new Promise(r => setTimeout(r, 200));
  }
  logLine("Check finished: " + alive + " alive (" + redirects + " with redirect), " + dead + " dead (selected). Pending changes are applied on SAVE.");
  checking = false;
  busy(false);
  render();
}

async function getTitles(pane) {
  if (checking || saving) return;
  const targets = [];
  eachItem(n => { if (n.checked && paneFilter(n) === pane) targets.push(n); });
  if (targets.length === 0) { logLine("Nothing selected to get titles for.", "err"); return; }
  checking = true;
  busy(true);
  logLine("Getting titles for " + targets.length + " bookmark(s)...");
  for (let i = 0; i < targets.length; i++) {
    const n = targets[i];
    const url = urlUpdates.get(n.id) || n.url;
    if (!/^https?:/i.test(url)) {
      logLine("\u2717 " + (n.title || url) + ": cannot fetch a title from this URI", "err");
      continue;
    }
    try {
      const res = await fetch(url, { credentials: "omit", redirect: "follow" });
      const html = await res.text();
      const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      let t = m ? m[1] : "";
      // basic entity decoding
      t = t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
           .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ")
           .replace(/\s+/g, " ").trim();
      if (t) {
        titleUpdates.set(n.id, t);
        logLine("\u2713 " + (n.title || url) + ":  \u2192  " + t, "ok");
      } else {
        logLine("\u2013 " + url + ": no <title> found");
      }
    } catch (e) {
      logLine("\u2717 " + url + ": " + (e.message || e), "err");
    }
    busyTask(i + 1, targets.length, "getting titles");
    await new Promise(r => setTimeout(r, 200));
  }
  logLine("Title fetching finished. Changes are pending until SAVE.");
  checking = false;
  busy(false);
  render();
}

async function save() {
  if (checking) { logLine("Still checking, wait until done.", "err"); return; }
  if (saving) return;
  saving = true;
  busy(true);
  setButtonsEnabled(false);
  const delIds = [...deletedIds];
  const updEntries = [...urlUpdates.entries()];
  const titleEntries = [...titleUpdates.entries()];
  const total = delIds.length + updEntries.length + titleEntries.length;
  let done = 0, errCount = 0;
  logLine("SAVE started: " + total + " action(s) to apply.");

  for (const id of delIds) {
    const title = titleOf(id);
    try {
      await browser.bookmarks.remove(id);
      done++;
      logLine("Action " + done + "/" + total + ": deleted \"" + title + "\"", "ok");
    } catch (e) {
      errCount++;
      logLine("Action " + (done + errCount) + "/" + total + ": delete FAILED \"" + title + "\" (" + (e.message || e) + ")", "err");
    }
    $("save").textContent = "Saving " + (done + errCount) + "/" + total + "...";
    busyTask(done + errCount, total, "saving");
  }
  for (const [id, url] of updEntries) {
    const title = titleOf(id);
    try {
      await browser.bookmarks.update(id, { url });
      done++;
      logLine("Action " + done + "/" + total + ": updated URL \"" + title + "\" \u2192 " + url, "ok");
    } catch (e) {
      errCount++;
      logLine("Action " + (done + errCount) + "/" + total + ": update FAILED \"" + title + "\" (" + (e.message || e) + ")", "err");
    }
    $("save").textContent = "Saving " + (done + errCount) + "/" + total + "...";
    busyTask(done + errCount, total, "saving");
  }

  for (const [id, title] of titleEntries) {
    const t = titleOf(id);
    try {
      await browser.bookmarks.update(id, { title });
      done++;
      logLine("Action " + done + "/" + total + ": retitled \"" + t + "\"  \u2192  " + title, "ok");
    } catch (e) {
      errCount++;
      logLine("Action " + (done + errCount) + "/" + total + ": retitle FAILED \"" + t + "\" (" + (e.message || e) + ")", "err");
    }
    $("save").textContent = "Saving " + (done + errCount) + "/" + total + "...";
  }

  logLine("SAVE finished: " + done + " applied, " + errCount + " error(s).", errCount ? "err" : "ok");
  await loadTree();
  render();
  setButtonsEnabled(true);
  saving = false;
  busy(false);
}

function titleOf(id) {
  let found = null;
  (function walk(n) {
    if (n.id === id) { found = n; return; }
    for (const c of n.children) walk(c);
  })(root);
  return found ? (found.title || found.url || id) : id;
}

function setButtonsEnabled(on) {
  for (const id of ["url-select-doubles", "uri-select-doubles", "url-delete-selected",
                   "uri-delete-selected", "url-check-selected", "uri-check-selected",
                   "url-get-title", "uri-get-title", "save", "reload", "cancel"]) {
    $(id).disabled = !on;
  }
}

async function reloadAll() {
  if (checking) return;
  await loadTree();
  logLine("Reloaded bookmarks; all pending changes were discarded.");
  render();
}

async function cancelTab() {
  const tab = await browser.tabs.getCurrent();
  if (tab) await browser.tabs.remove(tab.id);
  else window.close();
}

// ---------------- wire up ----------------
$("url-select-doubles").addEventListener("click", () => selectDoubles("url"));
$("uri-select-doubles").addEventListener("click", () => selectDoubles("uri"));
$("url-delete-selected").addEventListener("click", () => deleteSelected("url"));
$("uri-delete-selected").addEventListener("click", () => deleteSelected("uri"));
$("url-check-selected").addEventListener("click", () => checkSelected("url"));
$("uri-check-selected").addEventListener("click", () => checkSelected("uri"));
$("url-get-title").addEventListener("click", () => getTitles("url"));
$("uri-get-title").addEventListener("click", () => getTitles("uri"));
$("save").addEventListener("click", save);
$("reload").addEventListener("click", reloadAll);
$("cancel").addEventListener("click", cancelTab);

(async function init() {
  const m = browser.runtime.getManifest();
  $("ver").textContent = "v" + m.version;
  await loadTree();
  logLine("Loaded bookmarks. Nothing is changed until you press SAVE.");
  render();
})();
