# Oracle database for source-backed sketch discovery

Each JSON file is a **reviewed generalization** with at least one real, immutable, short source snippet. This is a small, curated database, not an automatic dump of every code shape.

Oracle contract (`schema: 1`): `id`, `signature`, `status`, `generalization`, and `examples[]` with `repository`, `path`, full Git `blob` SHA, `function`, 1-based `start`/`end` lines and an exact `snippet`. A `covers` array may declare deliberately wider signatures using `*` within one operation token; avoid it without contrasting real examples.

Statuses: `represented` (already rendered), `structure` (existing structural UI suffices), `partial` (only narrower syntax recognized), `known` (understood, no current diagram), `declined` (reviewed and not useful), `investigate` (needs a discriminating experiment). No match is `unreviewed`, **not automatically novel or valuable**.

The hunter consumes these files for both corpus and arbitrary source scans. It does not add oracles automatically: generated `../Sketch.Inventory.json` is the broad observational memory; reviewed oracles are our explicit design decisions. The reader can still access the original Git blob at every saved line range. Signatures capture one level of witnessed operations and do not prove equivalent dataflow or side effects.

After encountering an interesting candidate in `--json` output: inspect at least two contrasting real examples, ask what a competent engineer would sketch, decide whether the view changes reading, and either add an oracle or document why existing representation suffices. Preserve source-line witnesses. Keep the database small enough to review.
