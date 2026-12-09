# GitHub implementation research

Purpose: borrow proven mechanisms where they reduce Pocket's cost, and discover new affordances for reconstruction-first software exploration. This is an engineering reference, not a feature checklist. Keep local structural analysis, remote discovery and perceptual activation independent.

## Evidence and reproducibility

AI Pill 0.4.36, GitHub archive run a8af4471-b38c-475c-88d5-aefbbaeb762a (228 assets, 13,955,963 bytes, 2026-12-06). Follow-up runs: 21687be7-6b1e-4046-9946-920c4646c523 (reference implementation), 2bd8bfff-cb4a-4ad2-9e03-3785e60172f4 (lexical landscape), 20a363be-cf23-44ab-ac1a-e22315670899 (eight implementation reads), 5629d430-3ddf-434d-8205-ffcffb126d43 (queryless exploration). Offsets below are UTF-16 character offsets into the captured, minified assets, not stable across deployments. Search/explore results are leads, not behavioral proof.

Live Pocket 0.4.16 test on pret/pokefirered at ce6406d8c2eaf46d543c8a2606de0c3cb1951982: blob symbol response HTTP 200 in 164 ms, 22/22 identifier locations verified, 15/15 local function names matched, 6 return-type misclassifications, 1 forward declaration; timed_out=true, extents covered signatures rather than bodies. ReadFlash reference request HTTP 200 in 531 ms, BLACKBIRD, four rows across three paths, including src/save_failed_screen.c not in the 181-file local index. Actual source witness L181. Pocket 0.4.17 integrates remote reference activation; browser integration remains unverified.

## Verified implementation mechanisms

| Mechanism | Source witness | Reusable lesson / opportunity |
|---|---|---|
| Repository-wide lookup | filter-sort-CZw7S5_v.js 9999–13580; imports Sw and NE from index-Cr2WQyE-.js | Definition and reference requests share symbol, path, ref, language, row/col, context, kind. Native UI gates remote calls on login. Use explicit evidence provenance; native results aren't a call graph. |
| Provenance and revision | filter-sort 0–7680, classes d/f, converters y/b | BLACKBIRD search links target default branch; precise links use ref information. Response commitOid can differ from currentOid. Never silently mix revisions; verify exact identifier against pinned source. |
| Symbol coordinates | filter-sort 0–7680, v/y/b | Native outline uses zero-based line_number/utf16_col; remote ident.start.line and character; firstLine is snippet text, not line number. Convert to one-based display line only at boundary. |
| Definition preference | filter-sort 9999–13580 | Rank symbol kinds; use same-file definitions when search backend and local candidates exist. Prefer available local structure rather than treating network as omniscient. |
| Interval containment | filter-sort 0–7680, class _ | Sort section starts; prefix maximum end line; binary search then bounded backward walk for enclosing sections. Reusable viewport-to-scope index. |
| Structural tree | filter-sort 7680–14349 | Compute nesting depth from extents using a stack; lazy tree construction, skip fields in outline; line-indexed symbols and section boundaries. Extents may be incomplete; retain Pocket's body parser. |
| Bounded local search | filter-sort 0–7680, S/C and generator g | Cap matches at 200. For extended query, re-search prior matching lines, then continue beyond previous boundary when capped. Reuse work without mistaking partial results for complete results. |
| Latest-intent worker | BlobViewContent-B5EtOoih.js 30500–38000, ga/ba | One active worker job and one replaceable pending job; 200ms default debounce, immediate path for many queries; discard response if query changed; terminate on lifecycle exit. Useful for scroll-driven activation and search. |
| Worker fallback | use-tree-list-BtmgQFhA.js 0–2970, b/x/T | Worker construction failure falls back to local handler with same message contract. Fuzzy filter and ranking on a reusable file inventory. |
| Commit-keyed file inventory | use-tree-list 0–2970, P/M | Memoized request with commitOid and optional directories; payload paths and directories; cancellation guard. Investigate alternative to REST tree API when truncation/rate limits matter. Endpoint builder jT imported from index. |
| Source preparation | BlobViewContent 33000–38000, Ca/Ea/ka/ja | Taillights accepts raw lines, styling directives and sections, prepares source through a controller, searches symbols and returns highlight ranges. Source revision guards and explicit failure leave original text available. No evidence yet of semantic local resolution. |
| Deferred rich text | DeferredRichTextContext-CJ1Laxky.js 0–2048 | Separately keyed optional rich-text request and null placeholder. Taillights gated by feature, view, wrapping, and other state. Enhanced view must not block original. |
| Route decomposition | index-Cr2WQyE-.js 566400–576900 | Blob route, styled blob, deferred metadata, latest commit, tree and contributors queries are separate; dependencies keyed by path/ref/search parameters, lazy route modules. Avoid retrieving rich representations until needed. |
| Scroll marks | ScrollMarks-l5zvnIPN.js 0–2604 | Normalize reference line / total lines, deduplicate positions, render clickable marks, observe resize; omit when no scroll. Cheap file-wide spatial landmarks, no minimap renderer. |
| Stable permalinks | use-url-creator-ColW3NJ-.js 0–3504 | Branch-relative navigation distinct from commit-pinned permalinks; preserve query/hash intentionally. Separate living navigation from reproducible evidence. |

### Correctness traps

- GitHub's reference conversion currently appears to deduplicate cross-file hits by line number alone (filter-sort 12781–13580); do not copy that behavior. Key occurrences by revision, path, line and column.
- The native symbol comparison proves identifier location, not correct kind or body extent. A result with timed_out=true is partial.
- BLACKBIRD may use default-branch search, so returned commitOid mismatch must be shown or rejected, never silently remapped. Verify a returned snippet against actual pinned source when possible.
- A name occurrence, declaration, address-taken use and invocation are distinct. Keep raw reference hits separate from candidate callers/callees.
- Local regex uses consumed nonword boundaries; test adjacent occurrences and Unicode if borrowing.
- FirstLine is source snippet, not a coordinate. ident.start.line is zero-based in the observed converter; character and leadingWhitespace are used for snippet display. Don't infer a source column from trimmed snippet without verification.
- A successful search operation with min:0 only proves operation completion, not useful evidence. Queryless grammar candidates can cross function boundaries and include strings/comments.

## Open investigation landscape (not established implementations)

| Question | Source lead / next read | Decision it could change |
|---|---|---|
| How does Taillights prepare source and correlate work with source revisions? | BlobViewContent 19500–26000; 98000–104000 | Whether worker preparation and CSS highlights are useful for Pocket or unnecessary. |
| How does GitHub avoid layout/render work on Safari while retaining selection and find-in-page? | BlobViewContent 163840–170000 (safariCSSHighlighting, directDomUpdates, containIntrinsicBlockSize); 188000–192000 (projection/folding) | Improve source reader responsiveness without replacing it wholesale. |
| What exactly is the styled-blob compact encoding? | index 562176–565760 (startsUtf16, classIndexes, lineOffsets); blob-layout 0–3640 | Reuse syntax ranges cheaply or avoid overhead if raw source is faster. |
| Can we fetch an entire path inventory cheaply? | use-tree-list import jT; index export alias/definition lookup | Alternative tree inventory with pinned revisions; benchmark actual completeness and latency. |
| How does native query navigation avoid redundant fetches? | index 434688–439808; use-update-ref-info-and-path-lE4SlNcu.js | Reuse query identity and explicit invalidation; no speculative cache stack. |
| Can scope-dependent search rank both commands and destinations? | CommandPaletteDotcom-CxQRcJnW.js 198144–203264 (resultGroups, scopePages), 159744–161792 (wordStarts, runStarts) | Pocket command palette and search discovery. |
| How does GitHub measure perceived responsiveness? | CommandPaletteDotcom 226500–229900 (FIRST_VISIBLE, SETTLED, FIRST_OPEN, OPEN_DURATION) | Measure first useful activation separately from total completion. |
| How are diffs kept aligned with source and pending changes? | TaskChat-Blfj_SLh.js 185856–197120 (DiffOverlay/contentByFileId); CopilotImmersiveEmbedded-JPRXWV9P.js 245760–249344 | Future revision-aware structural activation. |
| How does file tree load only missing ancestors? | index 563712–568832; repos-file-tree-view-BMiWJPlG.js 6500–7600 | Useful for huge repositories if full tree retrieval becomes bottleneck. |

## Implementation policy

1. Immediate: verify v0.4.17 in Safari, add native downstream definition lookup only if the live request contract and revision semantics are confirmed.
2. Next: use existing UI surfaces to activate state, object, function-pointer and macro relationships; prioritize evidence of writes, reads, assignments and invocation over generic lexical similarity.
3. Conditional: adopt scroll marks if file-wide orientation is improved; test on a long real file. Adopt worker, incremental search and compact styled source only when measured latency or memory warrants them.
4. Preserve research for later rather than accumulating features. Structural relevance, scope correctness and source witness navigation matter more than number of implemented mechanisms.

## Generalizable engineering principles

- Co-activate associations worth internalizing, not every edge available.
- Keep exact source, source projection, and semantic relationships separate.
- Use fast local evidence immediately; add remote discovery without blocking.
- Bound effort by current human intention, not by the number of input events.
- Reuse partial results only with an explicit completeness boundary.
- Preserve revision and provenance at the identity level.
- A richer view failing must not make original data inaccessible.
- Measure time to first useful result separately from time to settled result.

No additional userscript changes were made by this research review.

## Second implementation pass — rendering, representation and interaction

Evidence: AI Pill run 5384103f-22b0-470e-863b-5b231d941b3e, 2026-12-06, eight readSource operations, all returned requested spans. Same asset snapshot a8af4471-b38c-475c-88d5-aefbbaeb762a. Credit to GitHub's engineers; these notes describe publicly delivered frontend implementations, not an assertion of access to their server internals.

| Verified mechanism | Source witness | Transferable insight |
|---|---|---|
| Worker RPC with lifetime ownership | BlobViewContent-B5EtOoih.js 19500–27000, class ea | Numeric request IDs, pending promise map, operation-type check, readiness barrier, cancellation, fatal failure rejects all pending jobs. Deduplicated reports distinguish intentional cancellation from worker failures. Useful for AI Pill cross-tab jobs; not a reason to rewrite transport that already works. |
| Shared expensive result ownership | BlobViewContent 19500–27000, ea.image/retain/release | Cache by imageKey; share promise and track owners. Defer cancellation one microtask so immediate reacquisition can prevent needless abort. Explicit object URL revocation on disposal/failure. Settled images persist until disposal in this excerpt; do not infer bounded eviction. |
| Native range highlighting | BlobViewContent 19500–27000 | CSS Highlight objects bucketed by foreground color, dynamically registered stylesheet rules, ranges projected from source lines into chunks, cleanup by ownership. Can highlight without per-token DOM spans. Browser support and selection need measurement. |
| Orthogonal visual and interaction planes | BlobViewContent 163840–170340, 185500–193000 | Bitmap and CSS rendering options; native text/textarea, highlight and fold layers, plaintext fallback. CSS/Safari branch changes paint-layer selectability/inert behavior. Exact Safari failure cause not established. |
| Exceptional residency | BlobViewContent 163840–170340 and 172000–179500, Wl/Zl | Virtual range includes focused and line-action-owner chunks even outside ordinary viewport range. Use stable source anchors and source-to-display mapping. Relevant to expanded Discord posts and open controls. |
| Motion-aware window | BlobViewContent 163840–170340, Wl | Scroll event uses derived lead and after 120ms resets to settled window; 100ms scrolling indicator. Helper ws not fully captured; exact velocity policy unknown. Avoid changing view in ways that invalidate interaction. |
| Separate placement from content | BlobViewContent 172000–179500, Zl | Virtualizer directDomUpdates enabled on a particular prepared, non-reverse-sticky virtual path, mode position; source chunks use fixed line-height estimates and position transforms. Direct DOM positioning does not imply React is entirely bypassed. |
| Dual coordinates for folding | BlobViewContent 172000–179500, 185500–193000 | sourceToDisplay mapping and source line IDs remain stable when projected rows change. A projection must preserve mapping back to authoritative source. |
| Materialization escape hatch | Breadcrumb-xSFiVXIj.js 51500–57500, Ar | Pass materializeAllLines into virtualizer. ResizeObserver + requestAnimationFrame coalesce width measurement. Horizontal scroll synchronization uses equality checks and feedback guards. Trigger for materialization not shown. |
| Compact styling directives | index-Cr2WQyE-.js 562176–568676, Gd/GCe/KCe | Shared classes dictionary; lineOffsets indexes flat startsUtf16/endsUtf16/classIndexes arrays. Decode only requested line; cache decoded line arrays in WeakMap keyed by source representation. Analogous to compressed sparse row representation; no claim of binary typed arrays in payload. |
| Preserve richer equivalent data | index 562176–568676, QCe | When old source has styling and new route payload lacks styling but raw lines are exactly identical, preserve old richer result; otherwise normal structural sharing. A partial refresh should not erase already-valid enrichment. |
| Missing-path interval retrieval | index 562176–568676, mwe/cwe/dwe/fwe | Find first missing ancestor/path; POST read-style query to /{owner}/{repo}/_file_tree with branch/start/stop; dedupe outstanding range requests; merge directory records and parent entries. Undocumented endpoint, live availability not verified. Keep existing tree unless bottleneck measured. |
| Search grammar and ranking | CommandPaletteDotcom-CxQRcJnW.js 158500–163500, Td/Ed/kd/Ad/Id/zd/Rd | Distinguish entity results from commands; word starts include camelCase boundaries; compact DP allows structured fuzzy matching with min run rules; stable ties by original index; group limits, retain selected result in capped group, optional :line suffix; / @ # prefixes route intent. |
| Fast optimistic UI, ordered persistence | CommandPaletteDotcom 226500–232000, Np/Pp | Theme DOM updates immediately, writes serialized via promise chain, sequence counter suppresses stale response/failure affecting current selection. UI latest-wins and storage ordering are independent contracts. |
| User-perceived telemetry | CommandPaletteDotcom 226500–232000, Vp | Distinct results-first-visible, results-settled, first-open and open-duration metrics; session ID protects measurement against superseded sessions. |
| Validated contextual cache | CommandPaletteDotcom 226500–232000, Jp | Partition cache by endpoint, viewer, scope and provider/version; validate persisted destination shape; 24h contextual stale time, no refetch on focus/reconnect, no retry in shown configuration. Cache policy reflects domain volatility; don't copy arbitrary TTL. |

### Practical implications

- Discord: if a post or discussion must survive a scroll, first test preserving just its interaction owner rather than increasing global retention. Verify no remount/scroll jump during opening or expanding.
- Pocket: CSS Highlight API could allow highlighting source witnesses without splitting source text into tokens; test iPad selection, wrapped lines, overlapping highlights, and cleanup. Plain text remains the fallback.
- AI Pill: request identity and ownership matter more than unconditional retry; distinguish intentional supersession from failure and release resource ownership explicitly.
- FKEN / source atlas: retain original, derived annotations and projection mapping separately; enrich a stable source identity without losing valid previous analysis.
- Search: rank by intent family, use lexical boundaries to reduce accidental matches, keep current selected result stable as asynchronous results arrive.
- Do not adopt bitmap rendering, extra worker RPC, compressed syntax or native tree endpoint until a real bottleneck or new user capability justifies their cost.

Still unexplored: taillights.worker-0-5T8eN2.js (actual worker implementation, if captured through ordinary source collection); BlobViewContent 168000–172000 (window repositioning details), 148000–156000 (native selection/overlay); CommandPaletteDotcom 198144–203264 (scope/result coordination); router-CCm-wjmk.js 153600–155648 (query reuse); TaskChat-Blfj_SLh.js 185856–197120 (diff and artifact presentation). These are investigation leads, not established behavior.

## Third implementation pass — cache semantics, navigation and progressive change views

Evidence: AI Pill outcome 1f4cd7cc-1e8c-4a88-83b1-6dbad8ff5a7a (2026-12-06): 234 retained assets, 228 reused, six newly collected; seven operations passed, one failed. Taillights worker body not retained. The 74-byte classic worker and 76-byte find-file worker entries are leads, not the missing Taillights worker.

| Mechanism | Source witness | Engineering implication |
|---|---|---|
| Existence versus freshness | router-CCm-wjmk.js 150000–160000, Uu.ensureQueryData/fetchQuery/getQueryData | Bundled query-library code (not necessarily authored by GitHub): distinguish retrieving existing data, ensuring data exists, and requiring fresh data. Optional stale revalidation does not block existing data. Invalidate independently of eviction. |
| Observer identity reuse | router 150000–160000, Hu.build and multi-query observer code | Reuse query/observer objects by query hash instead of remounting on equivalent requests. Batch updates. |
| Semantic route invalidation | index-Cr2WQyE-.js 568676–572176, xwe | Blob-layout revalidation depends on owner, repository, branch, path and short_path, not arbitrary URL changes. Styled source and metadata deferred separately. Path builders B9e/L9e not extracted; no confirmed live styled-blob endpoint. |
| Scroll-position reconciliation | BlobViewContent-B5EtOoih.js 168000–172500, Wl | Before committing scroll placement, recalculate desired virtual range; if it differs, update range and return. Then synchronize offsets, sticky bounds and transforms, write only differing properties (Gl in prior extract). Explicit requested line navigation disables motion lead; reset nested scroll position as needed. Exact velocity helper ws still unexamined. |
| Intent-conditioned prefetch | CommandPaletteDotcom-CxQRcJnW.js 197000–207000, np | Prefetch selected scope's non-page resources immediately; defer page prefetch 250ms and cancel pending timer when selection changes. Prefetch parent scope contexts too. Useful when a selection has high predictive value, not indiscriminate downloads. |
| Display/action coherence | CommandPaletteDotcom 197000–207000, np / Af invocation | Construct presentation and actionable result records together; pass route, scope, query generation, cache wait and content identity to held-view helper; resolve action from displayed view (Ge.actionResults), not independently changing latest result collection. Helper Af body not extracted; exact hold policy unknown. Preserve keyboard selection by ID. |
| Progressive diff data | TaskChat-Blfj_SLh.js 185856–197356, lg/pg | Choose live/persisted diff source or conditional REST comparison; show per-file loading/unavailable states, not one global loading screen after initial data is ready. Distinguish connection loss from definitive missing file; warn when changed-file info needs refresh. |
| Focus ownership in overlay | TaskChat 185856–197356, lg | Save sibling inert flags, set inert during overlay, restore previous flags and focus on cleanup. Initial file jump guarded by source kind and target identity; responsive sidebar state resets when crossing breakpoint. |

Pocket implementation outcomes:
- 0.4.18 (38c57d02dc937809345c05136a9a1d9ec1ca170a): shared raw-blob downloads by repository/blob SHA; 240 persisted files / 60 memory; successful native reference session cache partitioned by viewer; one active plus latest pending automatic lookup; no index rebuild on reopening already indexed files.
- 0.4.19 (1ebb25db045489a7d3719a559e7543b9eb77041b): shared concurrent JSON requests by URL; explicit refresh still checks commit; reuse complete same-repo tree by tree SHA even across differing commits; seed new revision index only when entire tree matches, because relatedPaths depends on tree membership; preserve reader on unchanged complete tree/revision. Controlled tests covered unchanged, same-tree new commit, and changed-tree branches, not live Safari. No speculative prefetch or new dependencies.

Next real-browser evidence: compare request counters and reader position before/after revisiting files and explicit refresh; check same-tab reload reference reuse. No need for another full source collection unless a concrete unresolved question warrants it. Highest-value optional targeted reads: index 412500–415500 (navigationBehavior / staleTimeForNavigation); use-implicit-references 7680–9728 (invalidation); CommandPaletteDotcom helper Af and BlobViewContent helper ws via exact lexical search and offsets. For worker research, capture public worker asset if ordinary browser interaction loads it; do not claim its algorithms based on main-thread controller alone.

---

## Fourth investigation — human-authored sketches and adaptive program projections (2026-12-08)

### Holistic goal

Reverse-engineer the economical visual representations an engineer would spontaneously sketch to explain unfamiliar code. The goal is not visual programming, a universal flowchart, or reconstructing a compiler. It is rapid investigative orientation: maximize consequential distinctions per unit of attention, preserve direct access to source evidence, and permit progressively deeper investigation.

**Human-sketch principle:** If an engineer were explaining this implementation on a whiteboard, what would they draw, and what would they intentionally omit? Change the geometry of the representation before shrinking or decorating the same information.

This investigation is separable from Pocket. A future standalone repository could contain the human-sketch corpus references, code-to-sketch witnesses, projection grammar, reproducible comparisons, and a small renderer. Pocket is the present practical testbed, not the definition of the research problem.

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

Potential standalone project: **Code Sketches / Adaptive Program Projections**. Initial deliverable: small source-linked corpus of real engineer sketches plus minimal contracts and counterexamples, independent of the Pocket UI. No new repository created yet; this section is the seed.
