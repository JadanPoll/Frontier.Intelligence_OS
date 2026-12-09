# GitHub Pocket — development source

**Source of truth:** edit these four parts, then regenerate the single root [`GitHub-Pocket.user.js`](../GitHub-Pocket.user.js). Tampermonkey still installs that one file; no remote module loader or added runtime requests.

| Source part | Responsibility | Extracted lines |
|---|---|---|
| [`00.Shell.js`](00.Shell.js) | Startup, styles, repository loading, caching and navigation | 1–596 |
| [`10.Intelligence.js`](10.Intelligence.js) | Source indexing, navigation intelligence, domain/RTL analysis, atlas, Markdown | 597–2051 |
| [`20.Projections.js`](20.Projections.js) | Blocklet parsing, source-witnessed recognizers, sketch selection | 2052–2729 |
| [`30.Reader.js`](30.Reader.js) | Source/sketch UI, notes, bookmarks and final initialization | 2730–3377 |

```sh
node GitHub-Pocket/Build.cjs         # regenerate installable script
node GitHub-Pocket/Build.cjs --check # confirm generated script is synchronized
node research/Adaptive.Program.Projections/Sketch.Triggers.test.cjs
```

**Important:** this first refactor is intentionally *byte-identical source partitioning*, not separate JavaScript scopes or stable engine APIs. All functions retain their shared closure, order and bindings. Further dependency isolation must earn its complexity; an extraction that looks modular but creates dozens of injected global dependencies would be a regression.

The root userscript's existing `@updateURL` and `@downloadURL` remain unchanged. The current benchmark and trigger harnesses still analyze the exact distributed script.
