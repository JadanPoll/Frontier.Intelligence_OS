# Adaptive program projections — research foundation

### Holistic goal

Reverse-engineer the economical visual representations an engineer would spontaneously sketch to explain unfamiliar code. The goal is not visual programming, a universal flowchart, or reconstructing a compiler. It is rapid investigative orientation: maximize consequential distinctions per unit of attention, preserve direct access to source evidence, and permit progressively deeper investigation.

**Human-sketch principle:** If an engineer were explaining this implementation on a whiteboard, what would they draw, and what would they intentionally omit? Change the geometry of the representation before shrinking or decorating the same information.

This investigation lives inside Intelligence OS, not in a standalone repository. Its scope is a focused program-comprehension capability, not an entire STEM domain. Pocket is the practical testbed; the research is independently navigable here.

### Capability boundary: generate, do not retrieve

Human-authored sketches are research references and evaluation examples, never a prerequisite for generating a sketch in Pocket. The target is arbitrary uncommented implementation code. Derive projections from witnessed source relationships; use the corpus to discover representation families and compare their usefulness, not to surface existing comment drawings. The corpus is selected for the presence of diagrams and cannot establish their prevalence in ordinary source.

Do not build ASCII-comment discovery/rendering machinery: it adds an unrelated capability whose utility depends on authors having already done the work. Validate recognizers on real code with comments masked, including independent projects and near misses. Prefer broadly reusable structural mechanisms and explicit fallback over speculative semantic inference. Generate schematic relationships when statically justified; do not invent runtime traces or physical layouts.

### Empirical foundation and reusable implementations

| Reference | What it actually establishes | Opportunity for this project |
|---|---|---|
| [Taking ASCII Drawings Seriously: How Programmers Diagram Code (CHI 2024)](https://doi.org/10.1145/3613904.3642683) · [catalog](https://asciidiagrams.github.io/) · [GitHub data and viewer](https://github.com/asciidiagrams/asciidiagrams.github.io) | An empirical design space based on programmer-authored diagrams in Linux, LLVM, Chromium and TensorFlow. Paper: 507 analyzed diagrams, 15 visual types, seven dimensions. Catalog: 2,156 total, 504 annotated (different reported counts). | Human-authored examples supply reference sketches and reveal what source structures genuinely warrant visualization. |
| [The Shapes of Abstraction in Data Structure Diagrams (2025)](https://hci.ucsd.edu/papers/abstraction-moves.pdf) · [gallery](https://abstraction-moves.github.io/) · [code](https://github.com/abstraction-moves/abstraction-moves.github.io) | Chisel is a JS-based language for abstracting concrete data-structure displays; the study builds operations from 80 diagrams (78 reproduced as reported in the earlier research pass). | Factor selection from revisualization, simplification and annotation. Preserve a visible/reversible record of the abstraction. Its runtime-data setting differs from Pocket's static source analysis. |
| [CrossCode (CHI 2023)](https://doi.org/10.1145/3544548.3581390) · [implementation](https://github.com/hayatpur/crosscode) | Aggregates JavaScript execution using syntax, control flow and data flow at multiple levels. | Structural aggregation and navigation; do not pretend static source has revealed runtime values. |
| [mbeddr](https://github.com/mbeddr/mbeddr.core) | Projectional C environment with extensions such as decision tables and state machines. | Multiple local notations composed in the same implementation; no universal geometry. |
| [Structorizer](https://github.com/fesch/Structorizer.Desktop) · [DRAKON](https://github.com/stepan-mitkin/drakon_editor) · [jGRASP](https://www.jgrasp.org/) | Structured diagrams and compact control-structure notation. | Containment, alternatives, folding, disciplined symbols. Do not replicate source line-for-line in boxes. |
| [Flowistry](https://github.com/willcrichton/flowistry) | Rust information-flow exploration. | Focus on relationships relevant to a selected variable; resolved data flow requires stronger analysis than spelling matches. |
| [find-dup-defs](https://github.com/prostomarkeloff/find-dup-defs) | Anti-unification applied to similar code fragments. | Common template + substitutions; visual compression is not a proof that refactoring is safe. |
| [Draco](https://github.com/cmudig/draco) · [Penrose](https://github.com/penrose/penrose) | Visualization design knowledge and separation of domain facts from visual layout. | Representational selection and independently revisable renderers; no need to adopt either dependency now. |
| [Mackinlay, Automating the Design of Graphical Presentations of Relational Information (1986)](https://doi.org/10.1145/22949.22950) | Expressiveness versus effectiveness. | Correct representation is necessary, but perceptual economy determines practical value. |
| [Harel, Statecharts (1987)](https://doi.org/10.1016/0167-6423(87)90035-9) | Hierarchy and orthogonality for complex state descriptions. | Change dimensions to reduce representational explosion. |
| [Let's Go to the Whiteboard: How and Why Software Developers Use Drawings](https://www.microsoft.com/en-us/research/publication/lets-go-to-the-whiteboard-how-and-why-software-developers-use-drawings/) | Empirical study of developers' drawing practices. | Investigate actual communication intent, not a checklist of diagram types. |

Verified in this pass: public ASCII catalog taxonomy and examples, repository listings for both ASCII and Chisel, Chisel's [matrix operations](https://github.com/abstraction-moves/abstraction-moves.github.io/blob/main/02_matrix_moves.js) and [linked-list operations](https://github.com/abstraction-moves/abstraction-moves.github.io/blob/main/05_linked_list_moves.js) (use repository default branch if link branch changes). The matrix code uses Display with a Matrix visual, Select, Hide and LabelLocation; the linked-list example separates display from selectable merge/abbreviation operations (the latter are commented experiments). ASCII raw dataset is listed as agg.json (~5 MB); not yet bulk-mined. Other references above are research leads from preceding investigation, not claims of runtime testing.

### Taxonomy: separate concept, evidence, geometry and abstraction

The ASCII study's seven catalog dimensions: visual encoding (connections/linear/tree/graph, geometry, table, nested/sequential/aligned, math, code annotation, pictorial); annotation (point, multiple points, range, legend); abstraction (patterned or unpatterned elision, fragment, enumeration); multiples (representations, scenarios, time); scope (statement through file); references (identifiers, constants, expressions); concept (hardware, data, formats, bits, memory, resources, geometry, algorithms, tests, synchronization, architecture, control/data flow, etc.). Consult the catalog for exact subcategory hierarchy. This is observed design space, not a prescription.

Our operational translation:

| Human question | Natural sketch | Static evidence / prerequisite | Avoid |
|---|---|---|---|
| What belongs together? | Set / ordered membership chips | Shared literal, repeated operation, grouped case labels | Implied commutativity, guessed subsystem membership |
| What corresponds to what? | Table, sparse matrix | Repeated explicit keys/assignments/guards; preserve order and missing values | Treating absent write as false; confusing exclusive and independent conditions |
| What owns what? | Nested blocklets | Balanced scopes, branch/loop body ownership, call argument containment | Indentation-only guesses; excessive wrapping |
| What changes across variants? | Common template + substitution table / aligned differences | Repeated syntactic skeleton and actual substitutions | Semantic equivalence claims; silently omitting exceptions |
| What depends on what? | Graph, dependency matrix | Resolved references or explicitly labeled candidates | Calling mere lexical matches data flow |
| What transforms into what? | Pipeline / transfers | Ordered operations and witnessed producer/consumer links | Invented execution order across branches |
| What happens when? | Sequence, swimlanes, timeline | Explicit ordering, scheduling operations, timing constants or trace | Guessing actual cycles or thread interleavings |
| Where are things? | Address/bit/record layout | Explicit masks, widths, offsets, field declarations | Assumed ABI or unverified physical memory layout |
| What competes for selection? | Decision/priority table, convergence | Explicit comparisons and candidate updates | Treating sequential updates as an unordered minimum without checking guards |
| What should I recognize? | Flat glossary | Direct identifiers and local relationships | Replacing useful vocabulary with verbose diagrams |

Composition matters: a single matrix can use sets for shared case labels, templates for repeated cell expressions, color for expression families, and links for direct source witnesses. Depth color and symbolature are auxiliary channels, not independent features to accumulate.

### Corpus-led investigation protocol

1. Sample an engineer-authored sketch from the [ASCII catalog](https://asciidiagrams.github.io/) and inspect the linked code, not merely the drawing. Begin with hardware bit interpretation, memory layout, synchronization, scheduling, data formats, and conditional/data flow.
2. Record the communication question, actual structure, sketch primitives, omissions, source scope and witness. Separate what the diagram explains from what could be inferred statically.
3. Construct a minimal hand sketch; compare against raw source, the flat glossary, and nested Blocklets. Ask which representation lets a reader answer a real question fastest.
4. Derive a recognition contract with positive real witnesses and near misses; test it in unrelated projects before making it automatic. Use explicit fallback where syntax/semantics are ambiguous.
5. Keep one shared structural intermediate representation. Select evidence, choose geometry, simplify, annotate, retain source mappings; do not make every recognizer a new UI mode or parser.
6. Stop when an improvement is evident in actual reading, and still understandable weeks later. No speculative graph renderer, universal DSL, or global relevance scorer without evidence.

Catalog seed examples (actual gallery titles): Aw Metrics Service Client Diagram (startup synchronization and partial order), Safebrowsing Allowlist Trie (tree and alternative terminal nodes), Twa Payment Service (actor interaction and nesting), Voice Search Activation And Speech Recognition Diagram (aligned thread sequence), Rounded Rect Triangles (geometry). The gallery gives exact source links for each. These are study targets, not implemented recognizers.

### Pocket experiment: real source witnesses

Source: [visualboyadvance-m gba.cpp](https://github.com/visualboyadvance-m/visualboyadvance-m/blob/master/src/core/gba/gba.cpp), examined 6,702-line blob 9d128b298eba6088f761cc195baa4e973247b1bd; prior pinned reference c580f5bb. 91 detected function scopes, 90 structurally parsed; CPULoadRom crosses an unsupported preprocessor boundary. Source line ranges refer to the inspected blob. Companion [gbaSound.cpp](https://github.com/visualboyadvance-m/visualboyadvance-m/blob/c580f5bb/src/core/gba/gbaSound.cpp) provides apply_control and timer_overflowed contrasts.

| Function / range | Whiteboard sketch | Status / witness |
|---|---|---|
| computeBgFetchMask 308–341 | Mode × bg0..bg3; shared mode set {3,4,5}; tiled fetch template parameterized by background index | Implemented. Independent guard columns, absent writes explicit, actual expression legend. |
| SetSaveType 5319–5364 | Save type × enable flags and handler | Implemented. Six rows, five assigned fields; NONE does not assign handler. |
| CPUUpdateRender 2767–2820 | Mode × ordered render-selection conditions | Implemented. First-match priority, including final case fall-through into break-only default. |
| CPUUpdateCPSR 2822–2839 | 32-bit mask/field diagram | Implemented for explicit fixed-width unsigned construction, disjoint masks and final copy out; eight witnessed fields. |
| CPUWriteState 1333–1378, 1496–1548 | Ordered call argument list; shared stream/operation, varying payload/size | Implemented; seven consecutive memory writes in each serialization variant. Not a computed binary layout. |
| CPUReset 5366–5620 | Ordered groups of shared-value writes, memory initialization calls | Implemented. Preserve assignment sequence. |
| CPUUpdateRegister 4313–5108 | Dispatch directory | Implemented; 120 case labels, 92 label groups; direct call/write names only, not a behavioral summary. |
| CPUSoftwareInterrupt 3061–3568 | SWI dispatch directory | Implemented; 44 case labels, 37 groups. |
| CPUUpdateTicks 1173–1217 | Enabled event deadlines converging on the next tick | Candidate. Need distinguish scheduler, profiling compile guard, cascaded timers and SWI/IRQ eligibility. |
| CPUCheckDMA 3963–4238; applyTimer 5110–5210 | Aligned channel templates plus consequential differences | Candidate. Check channel-specific counts, FIFO, IRQ, reload, timing behavior before generalization. |
| CPUSwitchMode 2911–3026 | Banked register transfers by ARM mode | Candidate. Direction, swaps, CPSR/SPSR save-state choices matter. |
| CPULoop 5663–6635 | Event-processing cycle; temporal and ownership relationships | Candidate. Do not infer execution from call sequence alone. |
| apply_control, gbaSound.cpp 132 onward | ch -> {1:right(),2:left(),3:center()}, common output target and receiver | Implemented simple mapping. |
| timer_overflowed, gbaSound.cpp | Heterogeneous nested decisions and operations | Positive control: existing Blocklets already useful; don't force compression. |

A full-file pass at v0.4.58 found 24 candidate regions: 14 repeated-call argument runs, six shared-literal assignment runs, two assignment matrices, one priority matrix, one bitfield. Some candidates overlap (e.g. literal writes inside a configuration matrix). v0.4.59 added the two large-switch inventories and whole-sketch viewport stability. These are recognition counts, not measured comprehension benefits.

### Implementation outcomes and stopping rules

- v0.4.52–54: block tree and viewport projection, horizontal siblings/contained depth, compact type marks and depth accents. Scope parser is conservative C-family, not a compiler.
- v0.4.55–57: factoring repeated writes, guarded decision matrix, explicit case sets, drag to left pane, separate browsing gestures. Flat glossary preserved.
- v0.4.58 (91bc130e13dc58561ee6084c1abb8c6322c56fee), v0.4.59 (e2a92243e53fc53b847eb1ce9e964c0fd3229990): adaptive matrix, argument, literal, bitfield and dispatch projections.
- v0.4.60 (993fe97aff3f04a29ba85dde3a6056007e2911d8): reversible Sketch/Structure comparison in the expanded pane, using the same tree, viewport and expansion state. Structure bypasses matrix/table/run/dispatch abstractions and restores full call witnesses; source string literal whitespace preserved during formatting. Ten syntax/source and simulated-rendering checks passed, including actual GBA matrices and bitfield, exact literal and call text, and nonmutation of the tree and expansion map. No new dependency or network requests. Live Safari rendering/interaction not tested in this pass.

Priority next: mine and classify real human-authored examples before further specialized algorithms. Treat a diagram as evidence that someone found the underlying relationship worth communicating, not as evidence it can be reconstructed from source alone. Evaluate recognition on independent codebases and compare against the flat glossary. Existing function-role filters (Data, Compute, Memory, Coordinate, I/O etc.) can route attention to sketches, but are not evidence that a particular projection applies. Expose actual recognized shapes beside matching source landmarks only when the scan cost and UI benefit are established.

## Research navigation

- [Landscape.md](Landscape.md): broad taxonomy and prioritization before pruning.
- [Corpus.index.json](Corpus.index.json): source-linked index of the published annotated ASCII gallery, with original tags and aggregate counts.

### Function-local landmarks (v0.4.61)

Live Safari observation: in the second CPUWriteState overload, the ordered table of seven memory-region serialization calls communicates the stable context; the adjacent EEPROM, flash, sound and other call cards communicate changing local progression. The table disappearing as the source scrolls is a perceptual regression, not a parsing problem.

Separate stable investigative landmarks from transient viewport activation. v0.4.61 retains an encountered top-level repeated-call table (at least four calls and two varying argument positions) in a left lane while updating the context on its right. The table is explicitly labeled as earlier/in view, can be dismissed or dragged to the directory pane, and clears when leaving its function or scrolling back before it. Another encountered qualifying table can replace it. Whole-function mode retains its usual layout. This is a witnessed landmark policy, not a proven data-dependency claim. The nine checks exercised actual CPUWriteState lines 1521–1527, persistence, reverse navigation, dismissal, unique table rendering, adjacent call cards and drag ownership; live Safari layout still needs verification. Commit 6a18d874768e3705110acb1b12c2058590539735.

### Independent production-code benchmark

[Benchmark.cjs](Benchmark.cjs) evaluates the actual Pocket function detector, structural parser and current recognizers on 12 immutable public C/C++ Git blobs spanning virtual machines, compression, HTTP, event loops, RTOS scheduling, servers, formatting, XML, serialization, testing, compiler utilities and graphics. The dataset list is [Benchmark.sources.json](Benchmark.sources.json).

Run from the Intelligence OS repository root:

```sh
node research/Adaptive.Program.Projections/Benchmark.cjs
node research/Adaptive.Program.Projections/Benchmark.cjs --json
node research/Adaptive.Program.Projections/Benchmark.cjs --all
```

No package installation required (Node 18+). The first run fetches the exact public Git blobs and verifies SHA-1; subsequent runs reuse the ignored `.cache/` directory. GitHub's unauthenticated API limits apply on cold runs; `GITHUB_TOKEN` is optional. The sample is deterministic, capped at 30 detected functions per file by default. `--all` scans all detected functions. Baseline details and limitations appear in [Landscape.md](Landscape.md).

**Do not read the hit rate as "percentage of code understood":** raw source and structural Blocklets remain available even if no specialized sketch is selected. This benchmark measures recognition and parser failure on varied production code; assessing human comprehension requires actual reading trials. Function detection itself may miss valid C++ forms, so the denominator is *detected functions*, not all real definitions.


### Minimal sketch trigger gallery (v0.4.68)

[Sketch.Triggers.md](Sketch.Triggers.md) contains 22 verified minimal C/C++ source bodies, one per supported sketch recognizer, their minimum tested thresholds, and the matching geometry. [Sketch.Triggers.json](Sketch.Triggers.json) and [Sketch.Triggers.test.cjs](Sketch.Triggers.test.cjs) are executable source-recognition regression tests. No new rendering mode or production dependency is introduced.


### Sketch IR pattern hunter and oracle database

[Sketch.IR.md](Sketch.IR.md) documents the development-only miner. It consumes [curated, pinned representative code oracles](Oracles/) and scans the existing benchmark, a local C/C++ file, a public GitHub source file or a bounded sample of a whole repository. The generated `Sketch.Inventory.json` persists recurring, unmapped structural signatures and source witnesses without pretending that their frequency establishes usefulness.
