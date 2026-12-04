# Bookmark Manager (v1.4)

Clean up your bookmarks in a dedicated manager tab. Nothing is modified
until you press SAVE.

## Usage

Click the toolbar icon: a new tab opens with the logo, title and version at
the top, two bookmark trees and a log.

### The two trees

- **URLs**: all `http`/`https` bookmarks.
- **URIs**: everything else (`place:`, `about:`, `javascript:`, ...).

Both trees keep your folder structure, every item has a checkbox, and every
folder has a checkbox that selects all items inside it.

### Per-tree buttons

- **Select doubles**: finds bookmarks pointing at the same place (scheme,
  `www.` prefix, trailing slash and `#hash` are ignored) and selects the
  non-preferred copies. The preferred copy stays unselected. Preference
  order: `https` over `http`, then `www.domain.X` or plain `domain.X` over
  other subdomains, then the shorter URL.
- **Delete selected**: marks the selected bookmarks for deletion (strikethrough).
- **Get title (from <title>)**: fetches each selected bookmark's page and takes its title from the <title> element. The new title becomes a pending change, applied on SAVE.
- **Check all (redirects = new URL, dead = selected)**: tests EVERY bookmark in the tree (selected or not). A redirect becomes a pending URL replacement applied on SAVE; a dead URL (404/410/451 or unreachable) gets selected so Delete selected can remove it; live ones are unselected. Non-fetchable URIs (place:, about:, ...) are skipped and logged.
  records where it really leads (e.g. `pornpics.com` becomes
  `https://www.pornpics.com`, `gmail.com` becomes
  `https://mail.google.com/mail/u/0/#inbox`). If the destination differs, the
  new URL is shown in green next to the old one and becomes a pending change.

### Global buttons

- **SAVE**: applies all pending deletions and URL updates to your real
  bookmarks, then reloads. The button shows the number of pending changes.
- **RELOAD**: discards all pending changes and re-reads your bookmarks.
- **CANCEL**: closes the tab without saving.

The **Log** frame at the bottom records every action, redirect found and error.

## Files

- `manifest.json` - Manifest V2
- `background.js` - opens the manager tab on toolbar click
- `manager.html` / `manager.js` - the manager tab UI and logic

## Permissions

- `bookmarks`: read and (only on SAVE) modify your bookmarks.
- `tabs`: open and close the manager tab.
- `<all_urls>`: needed so "Check selected" can follow redirects to any site
  and see the final URL. No data is sent anywhere; checks are plain fetches
  from your own browser.

## Version history

See the repository [CHANGELOG.md](../CHANGELOG.md).
