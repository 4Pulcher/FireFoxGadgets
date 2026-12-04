# image-harvester - version history

All released versions of this add-on, newest first. Each version lives in its
own directory under `versions/` and is fully self-contained.

| Version | Directory | Notes |
|---|---|---|
| 1.3.1 | [versions/v1.3.1](versions/v1.3.1) | Adopted the Firefox built-in data collection consent system (`required: ["none"]`). |
| 1.3 | [versions/v1.3](versions/v1.3) | Run queue: every Start click queues a run with its own settings and download folder. |
| 1.2 | [versions/v1.2](versions/v1.2) | Toolbar icons; configurable delay between downloads. |
| 1.1 | [versions/v1.1](versions/v1.1) | Options: link depth (0-4), max pages per level, same-origin, linked images. |
| 1.0 | [versions/v1.0](versions/v1.0) | Initial release: recursive image crawler from the current page. |

Icon PNGs are not stored in git (binary files). Regenerate them with
`node tools/generate-icons.js` from the repository root: it writes the icons
into every directory whose `manifest.json` references them, including the
version directories.

See also the repository-wide [CHANGELOG.md](../../CHANGELOG.md).
