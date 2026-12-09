# Oracle database for source-backed sketch discovery

Each JSON file is a **reviewed generalization** with at least one real, immutable, short source snippet. This is a small, curated database, not an automatic dump of every code shape.

Oracle contract (`schema: 1`): `id`, `signature`, `status`, `generalization`, and `examples[]` with `repository`, `path`, full Git `blob` SHA, `function`, 1-based `start`/`end` lines and an exact `snippet`. A `covers` array may declare deliberately wider signatures using `*` within one operation token; avoid it without contrasting real examples.

Statuses: `represented` (already rendered), `structure` (existing structural UI suffices), `partial` (only narrower syntax recognized), `known` (understood, no current diagram), `declined` (reviewed and not useful), `investigate` (needs a discriminating experiment). No match is `unreviewed`, **not automatically novel or valuable**.

The hunter consumes these files for both corpus and arbitrary source scans. It does not add oracles automatically: generated `../Sketch.Inventory.json` is the broad observational memory; reviewed oracles are our explicit design decisions. The reader can still access the original Git blob at every saved line range. Signatures capture one level of witnessed operations and do not prove equivalent dataflow or side effects.

After encountering an interesting candidate in `--json` output: inspect at least two contrasting real examples, ask what a competent engineer would sketch, decide whether the view changes reading, and either add an oracle or document why existing representation suffices. Preserve source-line witnesses. Keep the database small enough to review.

### Matching via upstream ast-grep

Where appropriate, add `astPatterns` as an array of ast-grep pattern strings or native matcher objects. For instance `if ($COND) return $VALUE;` generalizes a conditional early return across identifiers and expressions. The hunter evaluates them against real parsed C/C++ syntax and includes source-located `structuralQueries` evidence in the generated inventory. These are stronger than a simple `guard:exit.return` signature but still do not establish runtime equivalence.

An oracle without `astPatterns` continues to participate in the cheap shape-signature catalog. Keep source-pinned examples and check each query against them in `Sketch.AstGrep.test.cjs`. Reject patterns that only describe accidental adjacency.

For a source fragment containing comments and an indirect member call, the stored oracle uses native ast-grep `rule: {kind: 'if_statement', has: {kind: 'return_statement', stopBy: 'end'}}` and `directActions: ['call', 'exit.return']`. The upstream rule finds candidates; the ordered AST-child contract rejects nested or extra operations without inventing a text preprocessor. Tested on the pinned libuv callback/return snippet and a negative with a second call.
