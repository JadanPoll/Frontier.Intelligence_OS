# Sketch IR: discovery and oracle matching

Purpose: discover source-backed, recurring relationships that our existing drawings have not been reviewed against. Reuse Pocket's C/C++ structural parser; **no separate compiler, full p-code interpreter, dataflow inference or Safari runtime cost**.

## Sources and commands

```sh
node research/Adaptive.Program.Projections/Sketch.Hunt.cjs --all --json
node research/Adaptive.Program.Projections/Sketch.Hunt.cjs --all --write
node research/Adaptive.Program.Projections/Sketch.Hunt.cjs --file=src/example.c --json
node research/Adaptive.Program.Projections/Sketch.Hunt.cjs --github=libuv/libuv --path=src/unix/stream.c --ref=HEAD --json
node research/Adaptive.Program.Projections/Sketch.Hunt.cjs --github=redis/redis --max-files=12 --limit=30 --json
node research/Adaptive.Program.Projections/Sketch.Hunt.test.cjs
```

Node 18+ required. GitHub queries use public GitHub API and optionally `GITHUB_TOKEN` for authenticated request quota. Repository mode samples up to 12 source files (max 300 KB each) via pinned blob SHA, and at most 30 detected functions per file. `--path` targets one file. `--all` scans every detected function in the selected input. `--output=path.json` writes a portable report. `--write`/`--check` are reserved for the full pinned benchmark snapshot.

## Boundary and objective

1. `Sketch.IR.cjs`: a small structural intermediate representation with operation, source span, original label and ordered children. Language adapters supply Pocket-shaped structural nodes.
2. `Sketch.OracleDB.cjs` consumes human-reviewed records from [Oracles](Oracles/), applying exact signatures by default; explicit wildcard coverage only when human justified.
3. `Sketch.Hunt.cjs` analyzes files, arbitrary public GitHub repositories, or the 12 pinned benchmark files. It emits per-signature counts, distinct repositories/files, mapping status, source-located excerpts and immutable blob identifiers.
4. `Sketch.Inventory.json` is the generated observation snapshot; never conflate observed frequency or presence across files with visual utility or semantic novelty.

One signature might subsume different engineering meanings. Unknowns indicate a **gap in our reviewed structural database**, not a proven new algorithm or missing sketch. Extend the IR only for a discriminating distinction demonstrated in real code. Dataflow, aliases, lifetime and variable identities are deliberately excluded for now.

Adding another language needs a verified frontend producing structurally equivalent node contracts with faithful source spans; shape compatibility is a starting point, not proof of transfer.

## Reused implementation (December 2026)

**Discovery now defaults to the upstream [ast-grep](https://github.com/ast-grep/ast-grep) AST engine** rather than the lightweight regex/blocklet parser. The Node-only adapter [`Sketch.AstGrep.cjs`](Sketch.AstGrep.cjs) uses ast-grep's Tree-sitter-backed C and C++ grammar packages to find actual function definitions, preserve source line witnesses, normalize branches/calls/writes/exits, and feed them into the *existing* `Sketch.IR` miner and reviewed oracle database. The native ast-grep API also provides real structural metavariable queries, tested with a guarded-call/return source example.

Install the research dependencies from the repository root (Node.js 22):

```sh
npm install --prefix research/Adaptive.Program.Projections --no-package-lock --no-audit --no-fund
node research/Adaptive.Program.Projections/Sketch.AstGrep.test.cjs
node research/Adaptive.Program.Projections/Sketch.Hunt.cjs --all --json
node research/Adaptive.Program.Projections/Sketch.Hunt.cjs --file=src/example.cpp --all --json
```

Use `--frontend=pocket` only for regression comparison with the former pocket-built lexical parser. Production GitHub Pocket is unchanged and still ships a single userscript. No native Node modules, Rust binaries, or downloads were added to the Safari runtime.

### Credit and boundaries

- **ast-grep** ([MIT](https://github.com/ast-grep/ast-grep/blob/main/LICENSE)): upstream parsing, structural querying and tree inspection. Thanks to Herrington Darkholme and contributors.
- **ast-grep C/C++ grammar packages** ([ISC](https://github.com/ast-grep/langs/blob/main/LICENSE)): prebuilt C and C++ Tree-sitter grammars.
- **Coiling / Mining Semantic Loop Idioms**, **IdioMine**, **CrossCode**, and **Alma** motivated the discovery/presentation separation. Their algorithms have *not* been copied or claimed as implemented. Full dependence graphs, loop semantics, training an idiom miner and runtime-trace visualizations remain outside this pilot.

An AST node signature is not a semantic idiom. We still rank candidate source witnesses using actual examples and measure whether a drawing changes a reading task. The new parser can recognize more syntactically complex code; whether it yields *useful* new oracles remains an empirical question.

## Declarative oracle queries

Oracle JSON files may additionally contain an `astPatterns` array of **ast-grep metavariable queries** (strings or upstream rule-config objects), such as `if ($COND) return $VALUE;`. The analyzer runs those patterns directly on the upstream C/C++ AST. The generated report separates `structuralQueries` from shape-signature `patterns`, so a concrete ast-grep match is not confused with a coincidentally identical operation sequence. Every query match retains a pinned Git blob, source range and short excerpt. A stored real oracle snippet is tested against its own declarative pattern on CI.

Use this mechanism instead of writing another source-expression parser for a new oracle. Each query is intentionally **language syntax-dependent**; generalize through explicit C/C++ queries as needed, not by pretending different grammars are semantically interchangeable.

The report also records recovered Tree-sitter `ERROR` nodes as `syntaxErrorNodes`; discovered function count does not imply a whole file was parsed without recovery. `--frontend=pocket` remains a diagnostic baseline.

Use native ast-grep `kind` and `has` rules for comment-tolerant structural candidates. When an oracle requires an **exact sequence of direct actions**, its `directActions` array validates the ordered named child operations from the same Tree-sitter AST, rejecting additional calls and nested statements. This is a small domain-specific filter atop the upstream parser, not another lexical parser. A real libuv oracle and a contrasting extra-call negative are tested in CI.

## Parser recovery evidence

Tree-sitter is error-tolerant; an extracted `function_definition` is not by itself proof of a fully valid parse. The generated inventory records `syntaxErrorNodes`, the number of functions whose source ranges overlap recovered `ERROR` nodes, and separate overlap counts for pattern observations and oracle-query hits. Each saved example carries `recoveryOverlap` so questionable regions are visible. Overlap is line-based and conservative; it is not a proof that a nearby relation is wrong. No hits are silently discarded.
