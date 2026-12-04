# Changelog

All notable changes to the add-ons in this repository. Each add-on is versioned
independently in its `manifest.json`.

## [bookmark-manager]

### 1.6.1
- Adopted the Firefox built-in data collection consent system: the
  manifest now declares `data_collection_permissions: { required: ["none"] }`.
  These add-ons collect and transmit no data at all.

### 1.6
- The top-right status box now shows live task progress
  ("Task: n/total .. checking / getting titles / saving") during
  Check all, Get title and SAVE.

### 1.5
- SAVE log lines now use the explicit format "Action n/total: <verb> ..."
  (deleted / updated URL / retitled), with failures marked FAILED.
  The SAVE button continues to show "Saving x/y..." progress.

### 1.4
- "Check" now tests ALL bookmarks in the tree (selected or not):
  redirects become pending URL replacements (applied on SAVE), dead URLs
  (404/410/451 or unreachable) get selected, live ones unselected.
  Per-item [n/total] progress in the log; summary reports alive/redirects/dead.
  Non-fetchable URIs (place:, about:, ...) are skipped and logged.

### 1.3
- "Check selected" is now "Check & select dead": bookmarks whose URL no
  longer exists (HTTP 404/410/451 or unreachable) stay selected so
  "Delete selected" can remove them; live bookmarks are unselected after
  being checked. Summary line reports alive vs dead counts.

### 1.2
- New per-tree button "Get title (from <title>)": fetches each selected
  bookmark's page and derives a new title from its <title> element.
  The new title shows as a pending change (old struck through, new in green)
  and is applied on SAVE.

### 1.1
- SAVE now logs every operation as it happens (deleted/updated title, with a
  [n/total] progress counter) and the SAVE button shows "Saving x/y...".
- All buttons are disabled while saving to prevent double-saves.

### 1.0
- Initial release.
- Toolbar icon opens a manager tab: logo, title and version header.
- URLs (http/https) and URIs (place:, about:, ...) shown as two selectable
  trees with folder-level select-all.
- "Select doubles" marks non-preferred duplicate bookmarks: prefers HTTPS,
  then www.domain.X or plain domain.X over other subdomains; the preferred
  copy stays unselected.
- "Delete selected" and "Check selected" (follows redirects and records where
  the URL really leads).
- SAVE applies all pending changes; RELOAD discards them; CANCEL closes the tab.
- Activity log at the bottom.

## [copy-links-in-selection]

### 1.1.1
- Adopted the Firefox built-in data collection consent system: the
  manifest now declares `data_collection_permissions: { required: ["none"] }`.
  These add-ons collect and transmit no data at all.

### 1.1
- Initial released version.
- Right-click menu item and popup to copy all links inside the current page
  selection.
- Plain-text or Markdown output, optional sorting.
- Toolbar icons.

## [open-links-in-selection]

### 1.8.1
- Adopted the Firefox built-in data collection consent system: the
  manifest now declares `data_collection_permissions: { required: ["none"] }`.
  These add-ons collect and transmit no data at all.

### 1.8
- Opens every link inside the page selection in background tabs.
- Live badge progress, ETA, error counting.
- New tabs are anchored next to the previous one in the window that was
  focused when Start was pressed (tabs no longer scatter to other windows).
- Configurable delay and max tabs (up to 9999).
- Diagnostics report (created tabs, locations, last create error).
- Versions 1.2 - 1.7: incremental fixes for tab pacing, selection snapshotting
  and progress reporting.

## [toggle-autoscroll]

### 1.1.1
- Adopted the Firefox built-in data collection consent system: the
  manifest now declares `data_collection_permissions: { required: ["none"] }`.
  These add-ons collect and transmit no data at all.

### 1.1
- Initial released version.
- Smooth `requestAnimationFrame` auto-scroll, speed set in viewports per
  second, Start/Stop from the popup, badge while running, auto-stop at page
  bottom.
- Toolbar icons.

## [image-harvester]

### 1.3.1
- Adopted the Firefox built-in data collection consent system: the
  manifest now declares `data_collection_permissions: { required: ["none"] }`.
  These add-ons collect and transmit no data at all.

### 1.3
- **Run queue:** every Start click captures the current tab and its settings
  and runs sequentially after the previous run. "Stop all" cancels the current
  run and clears the queue; "Clear waiting queue" removes only waiting runs.
- Each queued run keeps its own settings and its own download folder.

### 1.2
- Icons added (16/32/48/96 px).
- Configurable delay between downloads (seconds).

### 1.1
- Options: link depth (0-4), max pages per level, same-origin restriction,
  linked (full-size) images.
- Live progress and badge.

### 1.0
- Initial release: recursive image crawler starting from the current page.

## [images-from-selected-tabs]

### 1.2.1
- Adopted the Firefox built-in data collection consent system: the
  manifest now declares `data_collection_permissions: { required: ["none"] }`.
  These add-ons collect and transmit no data at all.

### 1.2
- Hardened start handling: the background always answers, errors are shown in
  the popup.
- Per-tab fallback image collector injected when the content script is not
  reachable.
- "Reset dedupe" button to clear the download-deduplication memory.
- Skips privileged (about:/chrome:) tabs.

### 1.1
- Icons added (16/32/48/96 px).
- Run queue: Start captures the highlighted-tab selection and queues a run;
  runs execute sequentially, per-run dedupe via a global seen-set.
- Stop all / Clear waiting queue buttons.

### 1.0
- Initial release: harvest embedded and linked images from Ctrl+click-selected
  tabs.
