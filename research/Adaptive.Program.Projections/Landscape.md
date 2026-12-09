# Human-sketch landscape — breadth before pruning

Research direction: maximize the range of consequential program relationships that can be communicated economically. First discover the space; then prune redundant or low-value representations and refine high-value ones. This is a research map, not a promised implementation backlog.

## Evidence base

[ASCII Diagrams](https://asciidiagrams.github.io/) (CHI 2024): published gallery HTML blob 934b3e5755c0349fe1bc8d68b628789763deb4c7. [Corpus.index.json](Corpus.index.json) contains 506 unique diagram IDs and valid-format source links extracted from the gallery, with 503 entries having at least one parsed tag. Gallery text says 504 annotated; the paper reports 507 analyzed. These counts are kept separate. Corpus mix: Linux 258, Chromium 154, LLVM 56, TensorFlow 38. Tags overlap; counts measure documented use, not comparative effectiveness or feasibility of static recognition. The index stores metadata, not diagram text. We inspected selected diagram text in the gallery; independent source verification and comprehension measurements remain next steps.

| Visual encoding | Tag count |
|---|---:|
| Directed graph | 121 |
| Aligned sequence | 99 |
| Geometry | 95 |
| Single sequence | 63 |
| Undirected graph | 55 |
| Table | 49 |
| Math notation | 32 |
| Tree | 29 |
| Nested | 21 |
| Linear connection | 13 |
| Code annotation | 9 |
| Pictorial | 2 |

The corpus is biased toward hardware (149 exact hardware tags), data structures (76), algorithms/data processing (75), geometry/graphics (68), data formats (57), and tests (56). Hardware-centric source comments are not an unbiased survey of all software engineering.

## Operational landscape

A visual primitive is not a code pattern. One primitive can communicate several relationships; the same relationship can have multiple useful projections. Separate the concept, question, structural witnesses, geometry, omissions, and navigation. Evidence strength: S = directly recognizable syntax in some cases; R = requires symbol/type/relationship resolution; D = requires explicit documentation, configuration, runtime/trace or other external evidence. S does not imply all examples are automatically recoverable.

| Relationship / human question | Economical sketch | Real witness (corpus ID or Pocket case) | Evidence and opportunity |
|---|---|---|---|
| Membership / what shares a value or operation? | Set or ordered chips, common header | CPUReset; computeBgFetchMask grouped modes | S; already working. Preserve order where it matters. |
| Correspondence / which choices enable which fields? | Matrix | SetSaveType; computeBgFetchMask | S; working. Missing vs zero vs false; priority vs independent conditions. |
| Repetition / what differs across variants? | Aligned templates with holes, difference-only rows | CPUCheckDMA, applyTimer | S/R; promising. Explicitly preserve exceptions and scope. |
| Sequential payload / what is passed in what order? | Argument table or ordered inventory | CPUWriteState | S; working. Keep landmark as reading advances. |
| Bit semantics / which bits mean what? | Bit strip with labels/masks | linux_874 Gpiomux; CPUUpdateCPSR | S/D; working narrow case, broaden explicit mask/shift witnesses. |
| Field/offset layout / what occupies each location? | Offset table, memory strip | linux_625 Roll Ball SFP PHY I2C mapping | S/D; explicit offsets first; never guess padding/ABI. |
| Lifetime / what owns resources and when do they exist? | Lifetime intervals, ownership tree | llvm_152 Alloc Op Deallocation Diagram | R/D; allocation/free witnesses plus CFG; avoid inferred lifetime from text order. |
| Hierarchy / which entities contain which? | Tree, nested rectangles | linux_1368 Layout1 | S/R; file tree, explicit class nesting, struct fields, containment. |
| Data structure topology / how are elements linked? | Node/link sketch | chromium_1 Safebrowsing Allowlist Trie | R/D; distinguish declared type shape from actual instances. |
| Architecture / who communicates with whom? | Small directed graph or adjacency matrix | linux_622 IPA Generic Software Interface; linux_488 Memory Interconnect | R/D; start with direct calls and explicit topology arrays, no speculative actor graph. |
| Inheritance / how is implementation composed? | Class graph, compact hierarchy | llvm_3 Parse Tree Visitation Class Inheritance Diagram | S/R; explicit bases first, resolved references later. |
| Data transformation / what travels through which stages? | Pipeline or transfer arrows with labeled edges | linux_1165 Linux SRC Conversion Diagram | R/D; explicit producer/consumer or actual call arguments, not mere sequence. |
| Event progression / which actor takes over when? | Swimlane or sequence diagram | chromium_63 Cart Discount Fetcher | R/D; callbacks/task runners and documented order; avoid inferring interleaving. |
| Signal timing / which edge aligns with another? | Aligned waveforms | linux_601 EEPROM Read Command Diagram; linux_986 Display Timing Diagram | D/S; explicit timing constraints or trace, no synthetic timing claims. |
| State evolution / which event changes which state? | State-transition table/graph | linux_1194 Event-Trigger; chromium_255 Decoder State Diagram | S/R/D; explicit state assignments within switch cases; cross-function transitions harder. |
| Scheduling / what becomes eligible next? | Candidate table, guarded minimum, queues | CPUUpdateTicks; linux_800 IO Queue Expired Dirty Inodes | S/R/D; guarded comparisons and explicit sequence; queue content needs examples or traces. |
| Before/after / what changes under an operation? | Aligned states or delta sketch | linux_800 IO Queue Expired Dirty Inodes; tensorflow_111 Auto Fusing TF Diagram | S/R/D; trace/test fixtures or documented transformation. |
| Spatial/geometry / how are coordinates related? | Coordinate diagram, region boundaries, layout | linux_200 Display Control; chromium_97 Header View With Progress Bar | D/S; explicit dimensions/coordinates or existing diagrams, not guessed UI. |
| Mathematical relation / what invariant/formula matters? | Formula, bounds, small plotted relationship | linux_468 US To Len Conversion; linux_120 Magnitude Comparison | S/D; display explicit equations with source links; do not simplify under unknown numeric semantics. |
| Test scenarios / what cases expose the behavior? | Examples table, expected vs actual, small topology | llvm_152; chromium_132 Delivery Order Diagram | S/D; parse explicit fixture/assertion pair, not predicted outcomes. |
| Dispatch / what are the meaningful entry points? | Case inventory and grouping | CPUUpdateRegister; CPUSoftwareInterrupt | S; working; label direct witnesses as incomplete. |
| Control containment / what is conditional on what? | Blocklets, compact branch/loop symbols | gbaSound.cpp timer_overflowed | S; working. Retain flat glossary when vocabulary matters more. |
| Spatial attention / what must remain in mind while details move? | Landmark + live context lane | CPUWriteState live Safari observation | S + observed interaction; v0.4.61. This is a presentation policy, not a new source relation. |

IDs resolve through Corpus.index.json to the exact original source URLs. Examples are human-authored diagram witnesses, not claims that all their semantics are automatically recoverable.

## Broad but economical investigation strategy

1. Harvest examples across the corpus by concept AND visual encoding. Avoid spending all effort on the most common diagram geometry. Examine near-neighbor examples that use different visual forms for the same question.
2. Include code patterns that seldom appear in authored ASCII comments: repeated assignments and calls, flags, dispatch, configuration, function-to-state access, API use, compile-time alternatives, error paths and cross-file references. These remain valuable to a reader even when original authors did not draw them.
3. For each candidate record the question, minimal sketch, exact source witnesses, omitted details, required analysis, one realistic failure/near miss, and whether a user can recover the omitted detail. Prefer a few discriminating examples to indiscriminate inventory growth.
4. Compare static feasibility, visual benefit and recurrence independently. A frequent diagram family may require runtime or documentation. A rare but mechanically reliable projection (e.g. bit layout) may be highly useful. No frequency-only ranking.
5. Keep geometry primitives composable. Use matrices with shared sets, templates within tables, stable landmarks alongside transient blocklets, and direct references within a dependency view. Avoid a separate view for every row above.
6. Prune by real use: can a human answer a consequential question faster than with the flat glossary/raw source? Does the representation remain obvious after a month? Does it retain source evidence? Does it add runtime/maintenance complexity proportional to its benefit?

## Next prototype order (provisional)

All prototypes must generate their sketches from implementation evidence even when comments contain no drawings. The corpus informs design, not the runtime feature. ASCII-comment extraction is explicitly excluded. Prioritize broad, recurring code patterns over narrow diagram-specific heuristics.

- **Explicit state transition inventory:** a narrow state-switch pattern, rows = from state, event/guard, assigned next state. Test across Linux and emulator source; preserve unknown/unchanged paths.
- **Explicit memory/field/bit layout:** reuse current bitfield/table renderers for witnessed masks, shifts and offsets. Distinguish physical layout from a declared logical structure.
- **Aligned repeated structures:** use source-token templates and measured variation for DMA/timer channels. Do not assume equivalence.
- **Guarded convergence:** CPUUpdateTicks, alternative candidates and conditions; no unordered-minimum claim unless verified.
- **Data and control transfer:** direct call/reference witnesses first, then richer data flow only with stronger analysis. The existing role filters can route attention, not authorize a sketch.
- **Time, lifetime and geometry:** investigate independently; defer automatic synthesis until evidence supports it. Use authored diagrams as research references only; generate static constraints where witnessed and use actual traces only for explicitly runtime-dependent claims.

Current engineering priority is a broad source-linked sketch catalog and discriminating examples, not a new parser/DSL or implementation of every shape. This folder remains part of Intelligence OS.


## Generated-sketch experiment — guarded convergence and explicit state writes (v0.4.63)

No comment drawings used. Two new local projections reuse the existing structural tree, table renderer, source witnesses, drag ownership and Sketch/Structure comparison.

### Ordered candidate convergence

[CPUUpdateTicks](https://github.com/visualboyadvance-m/visualboyadvance-m/blob/c580f5bb/src/core/gba/gba.cpp#L1173-L1217): seed cpuLoopTicks = lcdTicks; eight conditional replacements (scheduler delta, timers 0–3, profiling, SWI, IRQ), then return. The projection factors the repeated comparison/write into one shared header and preserves source order, nested guards, the conditional local declaration of schedDelta, and #ifdef PROFILING. It is an ordered comparison-and-replacement sketch, not a mathematical minimum proof or runtime schedule. Reject OR, top-level ternary/comma conditions and mixed comparison direction rather than assert false guard decomposition. A guard may have side effects; the displayed conditions are syntactic witnesses.

### Explicit state-write inventory

[FireRed field_screen_effect.c](https://github.com/pret/pokefirered/blob/master/src/field_screen_effect.c): generated three inventories in UpdateFlashLevelEffect (L123, three writes), Task_BarnDoorWipe (L278, three writes), and Task_RushInjuredPokemonToCenter (L392, five writes). Columns: switch case, enclosing conditions, exact assignment or relative ++/--. An absent write means no listed direct write, NOT unchanged state. Other actions and potential alias/call effects are omitted; this is not a complete finite-state machine. The original case bodies remain recoverable. Reject unresolved fall-through, nested writes in loops or other unsupported control structures, and ambiguous explicit updates.

### Evidence and next action

| Source blob | Functions detected / parsed | New sketches |
|---|---:|---|
| VBA-M gba.cpp 9d128b298eba6088f761cc195baa4e973247b1bd | 91 / 90 | 1 convergence |
| FireRed battle_main.c 64c9e59b7efdd2acf399716da40d4848da91a428 | 106 / 104 | 0 state inventories |
| FireRed field_screen_effect.c af00120974fad2cf9a461c6b7c0094e61cad36e5 | 19 / 19 | 3 state inventories |

The battle state machines are important near misses: source has more complex branches, state updates and preprocessing. Investigate these before broadening the recognizer. Do not measure effectiveness from recognition count alone. Convergence is a narrow but clear win on the motivating example; recurrence across other repositories remains unestablished. Eight additional simulated rendering/source checks pass, including clickable candidate line witnesses, reversible Structure mode and ambiguous guard rejection. Live Safari unverified. Commits: 63167f5612016574f2fe3aa7ef9a80d10d8ec227 and 4f31ce7daff24febc4bc5f021611209f15c90177.

Next high-leverage family: aligned repeated structures (DMA/timer channel siblings) using a shared token skeleton plus exact variation and explicit structural exceptions. Explore compact aligned representations before adopting an algorithm; do not hide channel-specific behavior in a similarity score.


## Breadth implementation pass — v0.4.64–66

The goal of this pass is a working experimental landscape before pruning. All projections are generated from source tokens and structural witnesses; no comment diagrams, LLM calls or new dependencies. Existing flat glossary and Structure mode remain available.

| Projection | Source contract | Actual motivating witness |
|---|---|---|
| Aligned variants | Three or more consecutive conditional siblings with numeric variation in the same guard shape. Ordered LCS alignment of witnessed operation labels and depth; exact differing numeric slots and unmatched rows retained. | VBA-M CPUCheckDMA: 4 variants, 58 aligned rows, 32 shared-shape rows; applyTimer: 4, 20, 8; CPULoop: 3, 27, 23. |
| Register/array transfers | Switch with ordered simple path assignments, shared source expressions and optional preceding calls. Explicit destination cells; no inferred swap semantics. | CPUSwitchMode L2919; 6 grouped cases, 4 source columns, CPUSwap calls retained. |
| Bit decoding | Three or more disjoint single-bit Boolean tests on the same named value, explicit polarity. | CPUUpdateFlags L2846 (6 fields), computeBgFetchMask L312 (4 fields). |
| Repeated reads | Consecutive assignments to distinct or repeated named destinations from the identical call expression. Display separate calls in source order. | CPUReadState L1411 and L1647, 3 calls each. |
| Mask sets | Three or more successive same-target and same-operator mask expressions. Retain exact masks and order. | xv6 virtio_disk_init L87, 8 cleared feature masks. |
| Direct/shifted writes | Three or more adjacent pairs with the same exact input expression within each pair, second write shifts by the same literal amount. No physical address width inferred. | xv6 virtio_disk_init L134, 3 pairs of queue address writes. |
| Transformation table | Repeated one-argument call expressions assigned to related explicit field/index paths. | Linux rtc-ds1307.c: 6 regions in read/set time and alarm routines; FireRed field_screen_effect.c: 1. |
| Producer–consumer pairs | Consecutive assignment to a named temporary followed by a call taking that temporary (or its address) at a fixed argument position; factor common args. | FireRed CreateBoxMon L1838/L1847 and CreateBattleTowerMon L2007. |
| Guarded exits | Three or more successive single-branch guards containing only an exit of the same kind. Preserve guard order and target. | xv6 walkaddr L131; VBA-M CPUIsGBAImage/CPUIsGBABios; FireRed GetBattleBGM and ShouldIgnoreDeoxysForm. |

Numeric alignment is not semantic equivalence. Exact string literals are not replaced by numeric holes. Repeated numeric slots with identical value vectors share a single placeholder. Alignment has bounded input sizes, and recognition (including negative results) is memoized by the lifetime of each structural node array. Source order per variant is retained. Large comparison tables are an explicit UX experiment; they may prove worse than aligned deltas or flat glossary.

### Integration sweep (v0.4.66)

| File | Blob | Detected / parsed functions | Selected sequence sketches + transfer matrices |
|---|---|---:|---:|
| VBA-M src/core/gba/gba.cpp | 9d128b298eba6088f761cc195baa4e973247b1bd | 91 / 90 | 31 |
| xv6 kernel/virtio_disk.c | 2a00dde115cbbf80bec6cecdf15c27070007893c | 7 / 7 | 3 |
| xv6 kernel/vm.c | f50650b41622188f656f0680b1f1ec08d579365e | 20 / 20 | 2 |
| FireRed src/pokemon.c | 66a5c3d233e8b1b85fe5045aeb6667332cd61d4c | 140 / 139 | 16 |
| Linux drivers/rtc/rtc-ds1307.c | 8ab28cc2f1815d771fa5878cc207958c6a748ca0 | 58 / 58 | 6 |
| FireRed src/field_screen_effect.c | af00120974fad2cf9a461c6b7c0094e61cad36e5 | 19 / 19 | 5 |
| Total | | 335 / 333 | 63 |

This sweep counts 26 selected regions of the nine new families and 37 selected older sequence regions; it excludes the other switch matrix, case-inventory and state-write recognizers. Not an exhaustive total of all displayed sketches. Recognition counts are not comprehension measurements. Nine new sketch families were individually exercised in the simulated rendering contract: rendered output, source-jump callback within the selected source region, and Structure-mode bypass; syntax and memoization checks also passed (11 checks). Source recognition verified in preceding v0.4.64 and v0.4.65 passes. Live Safari rendering and human comprehension untested in this pass.

A simple adjacent-assignment lexical pipeline recognizer was tried but found no real witnesses in this integration corpus; not committed. Richer pipelines, general dependency graphs, lifetimes, runtime timing and geometric layouts remain research areas requiring stronger evidence, not features to claim from this sweep. Existing caller/callee navigation is not a resolved data-flow graph. No speculative comment-sketch extraction.

Commits: c66c29461948f326ce0ad46dd909ee3cc412aefd (v0.4.64), b691b0d585cc338cd5788fe45193d39c2026c4b9 (v0.4.65), 9b8c4fb4aab938117d2c5ca6a8f49ebfb22e5fcc (v0.4.66).

Next phase is actual reading and pruning: compare the same regions in flat, Structure, and Sketch views, inspect whether the new shape makes the relationship obvious, and retain the projections that earn screen space and maintenance cost. No separate repository.


## Explicit bit extraction and packing — v0.4.67

Two source-witnessed, complementary projections now cover previously unrepresented bit movement without guessing widths, byte order, or semantics.

- **Masked extraction:** [FireRed `SetBoxMonData`](https://github.com/pret/pokefirered/blob/master/src/pokemon.c#L3655-L3669) writes `hpIV`, `attackIV`, `defenseIV`, `speedIV`, `spAttackIV`, `spDefenseIV` from one `ivs` expression, with right shifts 0, 5, 10, 15, 20, 25 and a common symbolic `MAX_IV_MASK`. The sketch is a source-ordered destination/offset table, **not** a proved six-field layout: the symbolic mask's width remains unknown to the recognizer.
- **OR/shift assembly:** the FireRed `#ifdef BUGFIX` arm assembles `ivs` from `data[0..3]` at shifts 0, 8, 16, 24; [VBA-M `CPUCheckDMA`](https://github.com/visualboyadvance-m/visualboyadvance-m/blob/master/src/core/gba/gba.cpp#L4013) assembles `dma0Dest` from low and high register halves at shifts 0 and 16. The renderer displays exact source paths and shifts without inferring field widths or disjointness.

A simulated end-to-end check compiled the full userscript; parsed the FireRed snippet and VBA-M witness through `blockletTree`; confirmed both recognizers and offsets; exercised real table rendering, a source-cell jump and Structure-mode bypass; and rejected a synthetic three-row extraction with mismatched input sources. This is not a Safari usability or performance benchmark.

### Architectural hypotheses to test before refactoring

- **Recognizer proliferation:** several local matchers share table/sequence rendering, but their recognition contracts differ (e.g. repeated calls are **separate invocations**, whereas grouped assignments differ in side effects and ordering). Test token-template factoring on a labeled cross-repository corpus with false-positive and information-retention checks before replacing them. A generic shape match is not automatically a better diagram.
- **Parser recovery:** error isolation could improve unavailable functions, but first identify actual failing functions and preserve opaque source spans plus line mapping. A guessed synchronization point must not silently merge `#if` alternatives or branches. Existing six-file sweep parsed 333 of 335 detected functions.
- **Candidate priority:** first-match ordering risks shadowing. Compare competing *witnessed questions* and actual perceived usefulness; a simple nodes-per-row compression score cannot capture exceptions, causality, or importance. Use collision evidence before introducing a scoring framework.
- **Landmark breadth:** consider aligned variant matrices and bitfields, but keep stable context based on observed investigative relevance, not a broad size threshold. A lexical def-use chain is promising as a distinct geometry, provided shadowing, aliasing, macros and intervening writes are explicitly handled or rejected.

Do not generalize or delete these experimental mechanisms solely on architectural aesthetics. Next practical check: actual Safari reading across Sketch, Structure and flat views, alongside measured parser failures and recognizer collisions.

## Independent production-code benchmark — initial v0.4.67 baseline

The deterministic 30-functions-per-file sample spans 12 independent upstream repositories (six C and six C++) and 12 pinned Git blobs, recorded in [Benchmark.sources.json](Benchmark.sources.json). The Node-only [Benchmark.cjs](Benchmark.cjs) dynamically extracts the exact recognizers, parser and function detector from the current `GitHub-Pocket.user.js`; it does not recreate the algorithms for the benchmark. A comparable connector-backed pass with those same functions established these results:

| Observation | Count |
|---|---:|
| Functions found by Pocket's current detector across 12 files | 1,349 |
| Functions sampled, equal maximum 30 per file | 347 |
| Functions structurally parsed | 341 |
| Functions with one or more specialized sketch recognitions | 11 |
| Structural parses rejected | 6 |

**Structural motif presence among 341 parsed functions** (not exclusive, and not indicators of comprehension): calls 296, assignments 240, exits 232, conditional constructs 213, loops 67, preprocessor 35, switches 10. The compact-recognizer count is strikingly low (11/341) outside the original GBA/pokefirered/xv6 sources. That is not automatically a bad outcome: many ordinary functions do not warrant a compressed table, and the source and structural blocklets still render. The key question becomes which important cross-domain *questions* the current representation fails to answer, not how to push hit count toward 80%.

Observed failures include zlib's `inflateInit2_` and `inflate`, Lua's `luaV_execute`, libuv's `uv__read`, and FreeRTOS `prvYieldForTask` and `xTaskIncrementTick`. Diagnose their macro/preprocessor/nesting boundaries before adding parser recovery. No recovery rule was committed from this census.

### Next controlled investigation

The first missing broad *candidate* is guarded error handling, cleanup, and local producer/use chains; the corpus shows many conditionals, exits, and calls, but that by itself does not justify a visual graph. Compare representative real functions in the flat, Structure and Sketch interfaces first. Existing pure repetition sketches can be a poor fit for code whose meaningful structure is an error path or dependent sequence. Prioritize semantic clarity and source evidence over visual compression ratio.

**Measurement limitations:** the per-file cap gives sectors equal influence rather than measuring population frequency; the detector can miss valid C++ bodies, especially complex inline/template cases; sample functions are deterministic but not a statistically representative industry sample. Source pinning prevents upstream movement from silently changing the comparison. Library/specialized headers may overrepresent abstraction code. No claim of "80% of C/C++" is justified, and no Safari comprehension comparison has yet been conducted. Use Tree-sitter C/C++ grammar corpora separately for edge-syntax stress, and larger real-function corpora only after this small testbed exposes a material decision.


### Full detected-function sensitivity sweep (same pinned sources)

Executing the same committed `Benchmark.cjs --all --json` logic against all 1,349 detected functions in the 12 pinned files (cached source content, no GitHub mutation) gave **1,333 parsed**, **16 parse failures**, and **50 functions with one or more specialized sketches** (3.75% of parsed). The 347-function equal-per-file sample found 11/341 (3.23%), so the central conclusion is not an artifact of the smaller sample. These percentages **must not** be interpreted as comprehension coverage.

| Project | Parsed / detected | Functions with specialized sketches |
|---|---:|---:|
| Lua | 31 / 32 | 3 |
| zlib | 19 / 21 | 0 |
| curl | 31 / 31 | 0 |
| libuv | 42 / 43 | 3 |
| FreeRTOS | 121 / 130 | 1 |
| Redis | 206 / 206 | 15 |
| fmt | 41 / 41 | 0 |
| TinyXML2 | 201 / 201 | 10 |
| Protobuf | 54 / 54 | 0 |
| GoogleTest | 394 / 396 | 15 |
| LLVM Support | 167 / 168 | 1 |
| OpenCV drawing | 26 / 26 | 2 |

Across these 1,333 parsed functions, structural motifs were present as follows (functions can contribute to multiple motifs): call 1,157, exit 824, assignment 752, conditional 710, loop 241, preprocessor 114, switch 29. Specialized recognitions comprised 45 repeated-call regions, nine guarded-exit regions, three case inventories, and one transformation region (plus additional repeated call regions within individual functions). Under this corpus, a few fundamental structural relationships are pervasive; automatic *specialized compression* is comparatively rare. Do not add diagrams simply to make coverage climb.

The highest-value potential next investigation is not a new diagram family picked by count. Inspect actual guarded-error/call/cleanup compositions in these source files, distinguish which are already obvious in nested Blocklets from which merit a new, compact representation, and then revisit the prioritization. This full run also uncovered nine FreeRTOS parser failures (versus two in the small sample), making preprocessor-aware parser diagnostics a concrete candidate for a bounded improvement.


### Parser containment correction (v0.4.68)

Source-backed independent 12-file sweep (all 1,349 Pocket-detected functions) found one safe additional parse: zlib's `inflateInit2_` has an `if` statement whose single body statement is conditionally compiled with `#ifdef Z_SOLO / #else`. The parser now treats such an exact single-statement-per-arm compile selection as one conditional body. It **rejects** an arm containing zero or multiple statements rather than guessing ownership. Baseline structural parses increase from **1,333 to 1,334**, failures decrease from **16 to 15**, with no new failures across the 12 files. This is narrow, demonstrated local recovery, not generic panic-mode parsing. Further broad changes await actual failed-source diagnostics. Trigger and rejection fixtures are in [Sketch.Triggers.md](Sketch.Triggers.md).


### Whiteboard consequence projection — v0.4.70

Question: *what would an experienced engineer externalize on a whiteboard here?* Often it is the relationship `condition → immediate action → exit` or `condition → call → state write`. In the existing 12-project snapshot, 1,334 successfully parsed functions contain 2,662 `branch` nodes, of which **1,132** have one or two direct witnessed child actions eligible for a compact preview (including 604 with a call and 609 with an exit; overlapping counts). These are occurrences, not independent functions or comprehension percentages. Instead of adding another recognizer family, the Reader's Sketch mode now defaults such simple guards to **collapsed with clickable action witnesses**; Structure mode and explicit expansion preserve the original tree. Nested/more complex arms do not receive invented outlines. A source-linked rendering regression checks representative cases. Live Safari usability is not yet measured. The next decision should be whether these cues materially accelerate human reading of real code, not whether they increase sketch-hit counts.
