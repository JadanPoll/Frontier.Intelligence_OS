# GitHub Pocket — development engines

**Install one file**: `../GitHub-Pocket.user.js`. Build by concatenating these ordered source parts; no runtime imports or extra network requests.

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
