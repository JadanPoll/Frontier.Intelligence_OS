# Neural Coactivation

## Functional intent

Ordinary browsing becomes a context query against accumulated intellectual exploration. Existing concepts, equations, questions, projects and resources resurface without requiring a search. Familiarity and recognition are not mastery. Sparse activation may mean a corpus gap or retrieval failure, not ignorance.

## Sources and retrieval

- [FKEN Ecosystem](https://github.com/JadanPoll/FKEN.Ecosystem): domain vocabularies and named resource/project paths.
- [Kami Library](https://github.com/JadanPoll/FKEN.Kami_Library/blob/main/GLOSSARY_SCHEMA.md): permanent term IDs, aliases, explicit relations, linked question IDs.
- [Symbolic Fast](https://github.com/JadanPoll/Study.Symbolic_Fast): equation identities and individual LaTeX records.
- [Specification Problem Book](https://github.com/JadanPoll/Study.Specification_Problem_Book/blob/main/src/pbg_minimal/wikipedia.py): boundary-safe lexical matching and independent distinctive word evidence for ambiguous concepts; adapted to a local domain bag of words, not a live Wikipedia crawl.
- [Source catalog](coactivation-sources.json): derived paths, not a second knowledge owner. Public paths are fetched from main at runtime; catalog revisions document enumeration, not pinned file content. New public files need a regenerated catalog. Private FKEN paths are discovered at runtime through an authenticated GitHub tree request.

Viewport and document title have higher weight than broad page text. Domain scores combine distinctive token overlap and specific phrase evidence, normalized by domain vocabulary size. Exact phrase matches, explicit associations, heuristic overlap and unresolved senses are distinguishable. Domain-qualified display names are not new canonical IDs. Related terms remain distinct; FKEN seed groups are associations, not synonym sets. Matching labels in the same named domain may be suppressed in a chip group but source identities remain separate.

A star adds two ranking points to a candidate, never creates an irrelevant match. Favorites also have a dedicated view. Independent titled notes and local captures use GM storage. No browsing history is sent to a model, no GitHub writes occur from the script. A local capture has a domain-qualified identity and joins future lexical matches. Export via diagnostics; do not put secrets into notes intended for later publication. Concurrent edits in multiple tabs are not atomic.

## Initial evidence

The v0.1.0 engine was executed on 1,859 records from five actual glossary files. Representative authored passages gave the following:

| Passage | Leading activated domain / examples |
|---|---|
| Robot localization | Robotics: configuration space, mobile robot, occupancy grid, particle filter |
| CUDA parallel programming | GPU.CUDA: global memory, shared memory, memory bandwidth, streaming multiprocessor |
| OS virtual memory | Operating systems: translation lookaside buffer, page fault, page table |
| Botany | mathematics.symmetry only |

These are authored context probes, not results from live webpages or a validated relevance benchmark. The v0.1.1 committed script was syntax-checked and exported its pure engine successfully. No claim of Safari end-to-end validation.

## Live acceptance

1. Open a long robotics or CUDA article. Open FKEN, wait for source counts, scroll between technical sections. Relevant terms should change without disturbing the reading surface. Check that unrelated page chrome and broad article context do not swamp the viewport.
2. Open a glossary item, star it, create two notes with different titles. Open a different domain in another tab and open Favorites and Notes. Both notes and their owning concept should still be accessible. Edit one without changing the other. Revisit the concept and observe the bounded preference without unrelated favorite injection.
3. Capture a selected missing term locally with a domain. Verify it activates on another page containing the term. Confirm no GitHub write.
4. Open Equations, Questions, and Resources on a relevant article; inspect their source links. Switch Ambient and observe cycling; close and verify cycling stops. Check unresolved senses separately.
5. Copy diagnostics for any failures. On an unfamiliar topic, sparse activation should be visible, not filled with invented relevance.

## Known boundaries

Original enumeration: 19 glossary paths (10 private FKEN and 9 public Kami), 14 question files, 308 equation paths, 221 private project/resource paths. Private paths are no longer in the current public catalog; earlier Git history may retain the original path names. Question corpus is loaded when its tab is opened. Equations and resources are initially matched by path-derived names, with full source detail loaded on demand. LaTeX is shown as text; formatted mathematics, video playback, speech, and semantic noun extraction beyond visible linked terms or selected text are deferred. Exploratory mode uses bounded cross-domain preference, not a learned cognitive model. Notes preserve Markdown source as text; no formatted Markdown renderer yet. No real neural activity is measured. 

## v0.1.3 — subtractive UI and private access

Drag the expanded title or minimized launcher; persist position. Contextual is the default, with play and diamond toggles replacing the mode row. Projects are included in Resources. Favorites and Notes remain independently reachable through icons; ambiguous senses and unindexed terms collapse. Refresh, freeze, diagnostics and export share the overflow menu. A repository-scoped, read-only fine-grained GitHub token may be entered on github.com in a masked field, kept in GM storage for up to seven days, and disconnected. No token is included in reports or exports. Private files are not persisted as source caches; intentional personal captures, favorites and notes remain. Closed shadow DOM reduces incidental exposure but is not a security boundary against a hostile page. GitHub token expiry/revocation is independent of the local retention period. Live Safari authentication, dragging and cross-tab persistence are still unverified.

## v0.1.4 — live UI feedback

Observed on Grokipedia: the public corpus loaded (3,556 terms, 308 equation paths), while private FKEN was locked; the settings diagnostic dump consumed the card and its back button duplicated navigation. Opaque play/diamond controls failed first-encounter discoverability. Remove diamond mode and local term creation, leave existing source-defined related terms in default activation, retain labeled Autoplay in settings only, make notes icon-driven, and replace the raw settings dump with copy diagnostics. Old captures are retained in storage/export, but no longer indexed. Vocabulary additions belong in GitHub. The Atlas viewer's clipboard-first token flow inspired Paste token & unlock from the current page; use a fine-grained read-only token and only explicit clipboard access. GitHub manual entry is a fallback if Safari denies clipboard access. Settings toggle from ⋯, tabs dismiss detail/settings, and the detail close icon dismisses a term. Syntax and static checks passed; no live Safari token or revised UI verification yet.

## v0.1.8 — docked reading and symbolic retrieval

User screenshots: floating card occluded the article and constrained longer notes; filename-only equation matches included unrelated population biology and quantum mechanics on Robot navigation. Dock a full-height resizable sidebar by default, reserve page width where the viewport permits, support pull-to-float and snap-to-right. Preserve existing inline interaction. DOM-only Markdown renderer reused from Pocket, with raw text storage retained; KaTeX from Symbolic Fast converts to MathML, with text fallback and diagnostic counter. No arbitrary remote Markdown reader added.

Symbolic Fast now generates a single compact index directly from canonical taxonomy JSON, automatically updated by GitHub Actions. Names, descriptions, LaTeX and optional fully qualified glossary concept references are projected; no parallel glossary. Three canonical formulas have reviewed links to existing robotics vocabulary. Exact names, directly linked visible concepts, shared multiword technical phrases and sufficiently distinctive independent technical overlap qualify results. Names-only fallback is conservative if the generated index is unavailable. No automatic broad equation retrieval based on a single filename word.

Final pure-engine comparison, v0.1.6 vs v0.1.8, same five real glossary files and 308 canonical equations: robot-navigation introduction (paraphrased from https://en.wikipedia.org/wiki/Robot_navigation) 1 unrelated Feynman path integral → 2 plausible Bayes' Theorem / State-Space Equation; robot state-estimation probe 9 → 3; quantum path-integral probe 11 → 1 correct exact name; electromagnetism 37 → 8; unrelated prose 15 → 0; botany 0 → 0. Cauchy-Schwarz in the state-estimation probe remains an arguably weak match; associative precision and recall are not fully established. The earlier screenshot and replay have different viewport text and vocabulary sets, so counts are not a literal reproduction of the live screenshot. KaTeX renderToString produced MathML for 308/308 canonical formulas. These are authored/paraphrased probes and renderer tests, not live Safari layout or relevance benchmark. Verify dock width, resize, collapse restoring page layout, floating, inline notes and token access in Safari. Refresh sources to get the latest generated equation index if a 24-hour cache is already present.

## v0.1.11 — context freshness and discriminating retrieval

Observed: irrelevant questions/resources on a quantum mechanics page; other senses required scrolling through preceding groups. Source confirmed expanded-item scan suppression, overpersistent initial article context, overly permissive question/resource candidate eligibility, and no dedicated SPA context detector. Fixed: nearby viewport context instead of initial article text, nearest preceding heading, bounded debounce, route/content checks while open, updates with expanded items (draft edits temporarily suspend), stable result repaint, scan reason/time/count in diagnostics. Glossary evidence classes remain directly reachable via fixed count filters; full lists scroll independently of the filter row. Question text duplicates within a domain are suppressed in presentation, without deleting source records.

Pure-engine replay (six actual glossary files, four actual question files, 221 resource paths, 2773 indexed records; authored passages): v0.1.8 to v0.1.10 quantum mechanics questions 34→4 and resources 4→7 (unrelated AI lab removed from leading results); robotics questions 81→10 and resources 2→1; everyday prose questions 57→0 and resources 7→0. Operating systems resource results 11→0 revealed an overly strict domain abbreviation mismatch; v0.1.11 recovered the textbook in a targeted probe via OS normalization. Counts precede UI question deduplication. No full-corpus replay (tool-call cap), no browser-level validation. Resource content still mostly indexed from paths; next improvement is metadata-driven retrieval, not another interface mode.

Research: [Margin Notes (2000)](https://www.bradleyrhodes.com/Papers/mnotes-iui00.html) demonstrates section-local suggestions, broader context as query expansion, graduated detail, and precision/abstention for proactive retrieval. [Remembrance Agent](https://www.bradleyrhodes.com/Papers/remembrance.html) uses multiple context windows and unobtrusive compact summaries; usefulness is not identical to relevance. [Revery](https://github.com/thesephist/revery) offers semantic retrieval for notes and resources; benchmark against the lexical baseline before adding dependencies. Future priorities: representative passage replays and source metadata; optional semantic reranking only if it materially recovers missed useful connections.

## v0.1.13 — recover recall and expose actual activation evidence

Live v0.1.11 feedback: only definition/core on a Robotics article, no questions, unrelated math domain in footer; Resources were useful. Do not optimize merely for fewer results. The previous replay did not establish adequate recall on general introductions. The semantic HTML reader may miss rendered prose (not confirmed on the actual Grokipedia DOM); add a rendered-text fallback when semantic blocks are sparse, expose selected root, extraction mode, visible/nearby block counts and exact query text. Title affinity improves domain ranking. Restore a bounded introduction as a weaker, explicitly labeled fallback for sparse glossary matches; no generic off-topic overview matches. Permit same-domain questions with passage or linked concept evidence and low-ranked canonical overview questions. Retain stricter resource eligibility. Sparse Matched views preview Related items. Each expanded activated item exposes rule, source zone, matched term, supporting words/relations, a passage excerpt when found, and Copy activation. Copy diagnostics includes captured context and ranked evidence; no credentials or note text are intentionally included, but captured page text and private record identifiers may be sensitive; review before sharing.

Final pure-engine replay: 1845 real records (four glossaries, two investigations and three resource paths), authored passages based on screenshots plus illustrative overview text. Robotics definition: 4 literal viewport matches + 9 overview matches, 52 related candidates, 9 questions (previous probe on longer comparable passage had zero questions). Quantum significance: 2 viewport + 3 overview matches, 23 related candidates, no questions, correct quantum resource. Everyday prose: zero across all types. All returned items in these probes had evidence records. Counts do not prove relevance or actual DOM capture; live Safari remains unverified. Need actual copied activation reports for the next iteration rather than optimizing against match counts alone.
