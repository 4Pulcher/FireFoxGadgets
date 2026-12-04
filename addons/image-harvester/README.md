# Image Harvester (v1.3)

Crawl a website starting from the page you are on and download every image it
finds, with a queue so you can line up several sites.

## Usage

1. Open a page you want to harvest.
2. Click the toolbar button, set the options and press **Start**.
3. Switch to another tab/page and press **Start** again: the run is queued
   and starts as soon as the previous one finishes.

### Options

- **Link depth** (0-4): how many link-hops away from the start page to crawl
  (0 = current page only).
- **Max pages per level**: safety limit for wide sites.
- **Same origin only**: do not follow links that leave the site.
- **Linked images**: also download full-size images that pages link to.
- **Delay between downloads** (seconds): politeness delay.

Buttons: **Stop all** cancels the current run and empties the queue,
**Clear waiting queue** removes only the waiting runs.

Downloads go to `ImageHarvester/<site-host>/` under your download folder.
Duplicate filenames are prefixed with a counter.

## Files

- `manifest.json` - Manifest V2
- `background.js` - crawler (fetch + DOMParser), download loop, run queue
- `popup.html` / `popup.js` - options, queue controls, live progress

## Permissions

- `<all_urls>`, `downloads`, `tabs`, `storage`: fetch pages of the site you
  point it at, save the images, read the active tab, persist settings.

Be polite: keep a delay between downloads and only harvest sites that allow
it. No data is sent anywhere except the downloads themselves.

## Version history

See the repository [CHANGELOG.md](../CHANGELOG.md).
