# GitHub Pocket — development engines

**Install one file**: `../Userscript.GitHub_Pocket.user.js`. Build by concatenating these ordered source parts; no runtime imports or extra network requests.

| File | Engine responsibility | Current boundary |
|---|---|---|
| `00.Shell.js` | UI shell, repo I/O/cache, startup, CSS | Supplies the `callableName` predicate |
| `10.Intelligence.js` | Source indexing, atlas, references and RTL/domain intelligence | Still shares application state with shell and reader |
| `20.Syntax.js` | C/C++ structural parser and witnessed expression faces | Input `{callableName}`; `pocketSyntax.{supported,parse,face}` |
| `25.Sketches.js` | All sketch recognizers, matrices, alignment and landmarks | Input `{face}`; 11 explicit exports on `pocketSketches` |
| `30.Reader.js` | Source/Sketch/Structure UI, navigation gestures, notes | Calls Syntax and Sketch APIs; owns DOM rendering |

```sh
node GitHub-Pocket/Build.cjs
node GitHub-Pocket/Build.cjs --check
node research/Adaptive.Program.Projections/Sketch.Triggers.test.cjs
node research/Adaptive.Program.Projections/Benchmark.cjs --all
```

Syntax and Sketches are genuinely isolated closures; the Reader cannot access their private helpers or weak-map caches. The intelligence and shell remain coupled to UI state, and we have not claimed fully independent modules. Prefer to refine those boundaries through real workflow failures rather than introduce dependency injection everywhere. Keep the generated script single-file and preserve its `@updateURL` behavior.

## Automatic distribution build

Edit and push the five source engines in this folder. [GitHub Actions](../.github/workflows/github-pocket-build.yml) runs `Build.cjs`, validates all sketch trigger cases, and commits the regenerated root `Userscript.GitHub_Pocket.user.js` **only when it differs**. No generated file edits are required from the contributor. The action filters to source/build changes, so its output-only commit does not loop.

The result remains a single installable Tampermonkey script; no additional browser runtime requests or dependencies. There may be a short window between pushing an engine change and the bot publishing its generated userscript. The workflow requires Actions to be enabled and its token to be allowed to write repository contents; branch protections may block the push, in which case inspect the workflow failure. Run `node GitHub-Pocket/Build.cjs` locally to publish synchronously or `node GitHub-Pocket/Build.cjs --check` to verify a built copy.

## Whiteboard projection policy

In **Sketch** mode, show a guard's one or two *directly witnessed* call/write/exit consequences inline by default, with source links and an expansion control. Preserve action order; never label a sequence as cleanup, error handling, or an actual CFG without stronger evidence. Complex or nested branches retain the original expandable structure. **Structure** mode is unchanged. The source-linked rendering checks are in [`Whiteboard.Consequences.test.cjs`](../research/Adaptive.Program.Projections/Whiteboard.Consequences.test.cjs).
