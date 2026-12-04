# toggle-autoscroll - version history

All released versions of this add-on, newest first. Each version lives in its
own directory under `versions/` and is fully self-contained.

| Version | Directory | Notes |
|---|---|---|
| 1.1.1 | [versions/v1.1.1](versions/v1.1.1) | Adopted the Firefox built-in data collection consent system (`required: ["none"]`). |
| 1.1 | [versions/v1.1](versions/v1.1) | Toolbar icons; speed in viewports/second, badge while running, auto-stop at page bottom. |
| 1.0 | [versions/v1.0](versions/v1.0) | Initial release: smooth auto-scroll with Start/Stop popup. |

Icon PNGs are not stored in git (binary files). Regenerate them with
`node tools/generate-icons.js` from the repository root: it writes the icons
into every directory whose `manifest.json` references them, including the
version directories.

See also the repository-wide [CHANGELOG.md](../../CHANGELOG.md).
