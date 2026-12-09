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
