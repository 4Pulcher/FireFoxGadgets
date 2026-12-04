# bookmark-manager - version history

All released versions of this add-on, newest first. Each version lives in its
own directory under `versions/` and is fully self-contained.

| Version | Directory | Notes |
|---|---|---|
| 1.6.1 | [versions/v1.6.1](versions/v1.6.1) | Adopted the Firefox built-in data collection consent system (`required: ["none"]`). |
| 1.6 | [versions/v1.6](versions/v1.6) | Top-right status box shows live task progress ("Task: n/total .. checking / getting titles / saving"). |
| 1.5 | [versions/v1.5](versions/v1.5) | SAVE log uses the explicit "Action n/total" format, failures marked FAILED. |
| 1.4 | [versions/v1.4](versions/v1.4) | "Check" tests ALL bookmarks in the tree (selected or not); redirects become pending URL replacements. |
| 1.3 | [versions/v1.3](versions/v1.3) | "Check & select dead": dead URLs (404/410/451 or unreachable) stay selected for deletion. |
| 1.2 | [versions/v1.2](versions/v1.2) | New "Get title" button: derives the bookmark title from the page's <title> element. |
| 1.1 | [versions/v1.1](versions/v1.1) | SAVE logs every operation live with a [n/total] progress counter; buttons disabled while saving. |
| 1.0 | [versions/v1.0](versions/v1.0) | Initial release: manager tab with URL/URI trees, duplicate selection, deletion, redirect checking, apply-on-save, log. |

Icon PNGs are not stored in git (binary files). Regenerate them with
`node tools/generate-icons.js` from the repository root: it writes the icons
into every directory whose `manifest.json` references them, including the
version directories.

See also the repository-wide [CHANGELOG.md](../../CHANGELOG.md).
