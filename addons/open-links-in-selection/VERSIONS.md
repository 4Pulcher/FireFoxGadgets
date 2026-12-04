# open-links-in-selection - version history

All released versions of this add-on, newest first. Each version lives in its
own directory under `versions/` and is fully self-contained.

| Version | Directory | Notes |
|---|---|---|
| 1.8.1 | [versions/v1.8.1](versions/v1.8.1) | Adopted the Firefox built-in data collection consent system (`required: ["none"]`). |
| 1.8 | [versions/v1.8](versions/v1.8) | Anchored tabs (next to previous, in the Start window), diagnostics report, max 9999 tabs. |
| 1.7 | [versions/v1.7](versions/v1.7) | Tab pacing and progress refinements. |
| 1.6 | [versions/v1.6](versions/v1.6) | Error counting and badge improvements. |
| 1.5 | [versions/v1.5](versions/v1.5) | ETA in the popup. |
| 1.4 | [versions/v1.4](versions/v1.4) | Live badge progress for long runs. |
| 1.3 | [versions/v1.3](versions/v1.3) | Non-blocking open loop with configurable delay and max tabs. |
| 1.2 | [versions/v1.2](versions/v1.2) | Selection snapshot kept by the content script. |
| 1.1 | [versions/v1.1](versions/v1.1) | Initial release: open every link in the selection in background tabs. |

Icon PNGs are not stored in git (binary files). Regenerate them with
`node tools/generate-icons.js` from the repository root: it writes the icons
into every directory whose `manifest.json` references them, including the
version directories.

See also the repository-wide [CHANGELOG.md](../../CHANGELOG.md).
