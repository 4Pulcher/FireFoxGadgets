# Images from Selected Tabs (v1.2)

Download all images from the tabs you have selected, in one queued run.

## Usage

1. Ctrl+click several tabs in the tab bar to select them.
2. Click the toolbar button; the popup shows how many tabs are selected.
3. Press **Start (queue run for selected tabs)**. The run is queued and
   processes the tabs one by one.
4. Press Start again on a different tab selection to queue another run.

### Options

- **Delay between downloads** (seconds)
- **Include linked full-size images**: also grab images that pages link to
- **Save into one "tab-images" subfolder**: instead of each site's default

Buttons: **Stop all**, **Clear waiting queue**, **Reset dedupe** (the add-on
remembers every URL already downloaded in this browser session; reset it to
allow re-downloading).

Embedded images, `srcset` variants, linked image URLs and CSS background
images are collected per tab. Privileged pages (`about:`, `moz-extension:`,
etc.) are skipped.

## Files

- `manifest.json` - Manifest V2
- `content.js` - per-tab image collector
- `background.js` - tab loop, download queue, run queue, dedupe memory
- `popup.html` / `popup.js` - options, queue controls, live progress

## Permissions

- `tabs`, `downloads`, `<all_urls>`, `storage`: read the selected tabs,
  collect their images, save files, persist settings.

Be polite: keep a delay between downloads. No data is sent anywhere except
the downloads themselves.

## Version history

See the repository [CHANGELOG.md](../CHANGELOG.md).
