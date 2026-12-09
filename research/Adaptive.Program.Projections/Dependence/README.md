# Joern dependence experiment

Purpose: test whether *two snippets with the same coarse structural shape* can be distinguished by **actual data dependence** rather than inventing another lexical recognizer. We borrow [Joern](https://github.com/joernio/joern) (Apache-2.0), using its CPG and `reachableByFlows`.

`source.c` contains `dependent` and `independent`. Both declare the same locals, compute `sample = input + 1`, test `sample > 0`, call `emit(...)`, then return. `CompareShapes.cjs` verifies that Pocket's mined structural signatures are **identical** for the two functions. Only the first passes the computed value to `emit`; the second emits a constant. A condition may control whether a call executes without supplying the call's argument. That distinction is exactly what the shallow Sketch IR cannot presently express.

`Compare.sc` is a compact Joern script that imports the source, adds Joern's OSS data-flow overlay, asks for source-to-sink flow paths from parameter `input` to `emit`'s argument for each function, and writes source-located path evidence.

Run with an installed Joern distribution or Docker:

```sh
docker run --rm -v "$PWD/research/Adaptive.Program.Projections/Dependence:/app" -w /app ghcr.io/joernio/joern:master joern --script /app/Compare.sc --param inputPath=/app/source.c --param outFile=/app/observed.tsv
```

The smoke test intentionally verifies **positive and negative** cases *and* checks that our old structural IR cannot distinguish them. Passing it establishes only that the *upstream dependency engine* can distinguish this small source-level contrast; it does not demonstrate general code understanding or an optimal Pocket visualization. Keep Joern optional and offline. Do not install its JVM dependencies into the Safari userscript or run it on every normal sketch scan.

A separate GitHub Actions workflow validates the actual Joern execution, uploads inspectable raw evidence, and commits a small, validated JSON observation record (source-located paths). The bot's generated-only commit does not retrigger the workflow. Once stable, extend to source-pinned representative real functions, and only then connect dependency witnesses to oracles.

## Use Joern's own normalized graph JSON

Instead of writing a new graph exporter, the experiment also runs the upstream [`joern-slice` CLI](https://docs.joern.io/cpg-slicing/) in two modes:

```sh
joern-slice data-flow --slice-depth 12 -o /app/data-flow.json /app/workspace/pocket-dependence-probe/cpg.bin
joern-slice usages -o /app/usages.json /app/workspace/pocket-dependence-probe/cpg.bin
```

The CPG is produced once by `Compare.sc`; both stock slicers reuse it instead of reparsing C code. `data-flow.json` supplies Joern-created nodes with `code`, `lineNumber`, `parentMethod`, `parentFile` and directed `edges`; `usages.json` contains parameter/local variable interaction slices. These are **real existing output formats** that Pocket can directly use when designing source-linked whiteboard views. The GitHub Actions artifact contains both raw files; the smaller validated `observed.json` is committed to the repository. The slicer may omit unsupported constructs or emit incomplete graphs; the upstream data-flow verdict remains separately validated.

## Real-library source probe

The same CI workflow additionally reads the **immutable `madler/zlib:inflate.c` Git blob** declared in `../Benchmark.sources.json` (and verifies its Git-object SHA) before running the upstream data-flow and usage slicers over `inflateInit2_`. It uploads the raw `zlib-data-flow.json` and `zlib-usages.json` outputs. This is a representative source probe, not a guarantee that the header/macro context is fully resolved. If it produces no useful dependency witnesses, that is an evidence-based limit of source-only analysis, not a reason to fabricate an edge.

For pinned zlib, CI calls the native Joern `c2cpg.sh` directly to build one `zlib.cpg.bin` and passes that file to both slicers. This avoids an observed upstream `joern-slice` source-import bug (the installed slicer attempted an unsupported `--no-dummyTypes` flag). No C parser was added to Pocket. The smoke target remains unchanged.

### Interpreting empty slices (real zlib probe)

For source-only `inflate.c`, the method-filtered `joern-slice data-flow` invocation returned `Empty slice, no file generated`, while the upstream `usages` slicer emitted JSON. `InspectZlib.cjs` records the *unfiltered whole-file* data-flow result, including an explicit `empty` status if there is no graph, and independently counts and samples the actual method-usage groups. The generated `zlib-summary.json` is checked into GitHub by the Actions bot and the raw JSON is kept as an Actions artifact. An empty result should not be interpreted as proof that the C function has no data dependencies; its build-time headers and macros are not provided in this single-file experiment. This final contrast distinguishes filter effects from source-only analysis limitations without fabricating an edge.

## Dependency sketch pilot

`Sketch.cjs` consumes native `joern-slice data-flow` JSON directly. It groups direct, source-located, same-method, cross-line `REACHING_DEF` edges by consumer and checks that every displayed pair exists in the native graph. No invented edges or implied execution order. The exact source snapshot is embedded; zlib's Git blob hash is checked again. The standalone generated `dependency-sketch.html` in the Actions artifact lets the reader select a consumer and tap any producer or consumer to jump to the source line. `sketch-summary.json` records actual coverage, edge labels and one representative choice per input. No changes to the production Safari userscript yet: first establish reading utility with real code. An empty projection means no eligible witness in this slice, not an absence of dependence. Ranking by number of distinct producer lines is only an initial presentation heuristic.
