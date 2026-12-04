# FireFoxGadgets

A small suite of standalone Firefox (Manifest V2) add-ons, written in plain
JavaScript with no build step and no external dependencies.

| Add-on | Current version | What it does |
|---|---|---|
| [bookmark-manager](addons/bookmark-manager) | 1.6 | Clean up bookmarks in a manager tab: select/delete duplicates, resolve redirects, apply only on Save |
| [copy-links-in-selection](addons/copy-links-in-selection) | 1.1 | Copy all links inside the text you have selected, as plain text or Markdown |
| [open-links-in-selection](addons/open-links-in-selection) | 1.8 | Open every link inside your selection in background tabs, with pacing, anchoring and live progress |
| [toggle-autoscroll](addons/toggle-autoscroll) | 1.1 | Smooth auto-scroll at a configurable speed, start/stop from the popup |
| [image-harvester](addons/image-harvester) | 1.3 | Crawl a site from the current page and download all images found, with a run queue |
| [images-from-selected-tabs](addons/images-from-selected-tabs) | 1.2 | Download all images from the tabs you have selected (Ctrl+click), with a run queue |

Each add-on lives in its own folder and is fully self-contained: load the
folder as a temporary add-on, zip it, or sign it, without any build tooling.

## Repository layout

```
addons/
  <name>/            latest version of the add-on (manifest.json + sources)
    README.md        usage, options, permissions
    VERSIONS.md      every released version, with per-version notes
    icon-16.png ...  generated icons (see below)
    versions/
      vX.Y.Z/        every released version in its own, self-contained directory
tools/
  generate-icons.js  regenerates every icon PNG (pure Node.js)
CHANGELOG.md         version history for every add-on
```

## Installing (temporary, quick test)

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on** and pick the `manifest.json` inside the
   add-on's folder.
3. Temporary add-ons disappear when Firefox restarts, and only one version of
   an add-on can be loaded at a time, so press **Remove** before loading a new
   version of the same add-on.

## Installing (permanent)

Mozilla requires a signature for permanent installation on regular Firefox.
Two easy routes:

- **Self-signing (free, private):** create an account on
  [addons.mozilla.org](https://addons.mozilla.org/developers/), generate API
  credentials, then:
  ```sh
  npm install --global web-ext
  web-ext sign --api-key KEY --api-secret SECRET --source-dir addons/<name>
  ```
  This produces a signed `.xpi` you can install permanently (Ctrl+O in
  Firefox). Submitting as *unlisted* keeps the add-on private to you.
- **Firefox Developer Edition / Nightly:** set
  `xpinstall.signatures.required` to `false` in `about:config`, then install
  each folder's zip via about:addons > gear icon > *Install Add-on From File*.

## Icons

The add-on manifests reference `icon-16/32/48/96.png`. These PNGs are not
stored as blobs in git; they are generated deterministically by
`tools/generate-icons.js` using only Node's standard library (no image
packages). After cloning or changing a design, run:

```sh
node tools/generate-icons.js
```

This writes the PNGs into every directory whose manifest references icons, including all `versions/` subdirectories. Run it once before
loading an add-on, or the manifest will point at missing icon files
(Firefox still loads the add-on, but shows a generic icon).

## Data collection

Every add-on declares Firefox's built-in data collection consent in its
manifest: `browser_specific_settings.gecko.data_collection_permissions` with
`required: ["none"]`. None of these add-ons collect or transmit any data;
everything stays in the local browser. For details see the
[Firefox built-in consent documentation](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/).

## Versioning

Each add-on has its own `major.minor` version in its `manifest.json`, bumped
independently of the others:

- **patch/minor bump** for features and fixes within an add-on,
- every change is recorded in [CHANGELOG.md](CHANGELOG.md),
- the add-on's internal Gecko ID (`<name>@aliisin.example`) never changes, so
  Firefox treats new versions as updates of the same add-on.

See [CHANGELOG.md](CHANGELOG.md) for the full history.
