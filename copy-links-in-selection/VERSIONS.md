# copy-links-in-selection - version history

All released versions of this add-on, newest first. Each version lives in its
own directory under `versions/` and is fully self-contained.

| Version | Directory | Notes |
|---|---|---|
| 1.1.1 | [versions/v1.1.1](versions/v1.1.1) | Adopted the Firefox built-in data collection consent system (`required: ["none"]`). |
| 1.1 | [versions/v1.1](versions/v1.1) | Toolbar icons; right-click menu and popup, plain/Markdown output, sort option. |
| 1.0 | [versions/v1.0](versions/v1.0) | Initial release: copy all links inside the page selection. |

Icon PNGs are not stored in git (binary files). Regenerate them with
`node tools/generate-icons.js` from the repository root: it writes the icons
into every directory whose `manifest.json` references them, including the
version directories.

See also the repository-wide [CHANGELOG.md](../../CHANGELOG.md).
