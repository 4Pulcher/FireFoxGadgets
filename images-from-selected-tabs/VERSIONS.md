# images-from-selected-tabs - version history

All released versions of this add-on, newest first. Each version lives in its
own directory under `versions/` and is fully self-contained.

| Version | Directory | Notes |
|---|---|---|
| 1.2.1 | [versions/v1.2.1](versions/v1.2.1) | Adopted the Firefox built-in data collection consent system (`required: ["none"]`). |
| 1.2 | [versions/v1.2](versions/v1.2) | Hardened start handling with visible errors; per-tab fallback collector; "Reset dedupe" button. |
| 1.1 | [versions/v1.1](versions/v1.1) | Toolbar icons; run queue; Stop all / Clear waiting queue. |
| 1.0 | [versions/v1.0](versions/v1.0) | Initial release: harvest images from Ctrl+click-selected tabs. |

Icon PNGs are not stored in git (binary files). Regenerate them with
`node tools/generate-icons.js` from the repository root: it writes the icons
into every directory whose `manifest.json` references them, including the
version directories.

See also the repository-wide [CHANGELOG.md](../../CHANGELOG.md).
