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
