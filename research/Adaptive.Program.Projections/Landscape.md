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
