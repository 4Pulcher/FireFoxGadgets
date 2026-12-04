# Open Links in Selection (v1.8)

Open every link inside the text you have selected, each in a background tab.

## Usage

1. Select text containing links on a page.
2. Open the popup and press **Start** (or use the context-menu item).
3. Tabs open in the background, one by one, anchored right after the
   previous one, in the window that was focused when you pressed Start.

## Features

- **Anchored tabs:** each new tab is opened at `previous index + 1` in the
  window captured at Start, so switching to another window mid-run does not
  scatter your tabs.
- **Pacing:** configurable delay between tab openings and a max-tabs limit
  (up to 9999).
- **Live progress:** badge counter, ETA, and error count in the popup.
- **Diagnostics:** a popup report showing created tabs, where they ended up,
  and the last `tabs.create` error, useful to verify which version is loaded.

## Files

- `manifest.json` - Manifest V2
- `content.js` - keeps a snapshot of the last selection on the page
- `background.js` - the non-blocking tab-opening loop and status
- `popup.html` / `popup.js` - controls, progress, diagnostics

## Permissions

- `tabs`, `activeTab`, `contextMenus`, `storage`: read the selection snapshot,
  create the tabs and persist your settings. No data is sent anywhere.

## Version history

See the repository [CHANGELOG.md](../CHANGELOG.md).
