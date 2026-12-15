# AI Pill OS

> [Can I operate at the speed of thought?](Can_I_Operate_At_The_Speed_Of_Thought.md)

AI Pill OS is an attempt to asymptotically collapse the distance between human intention and its realization. The human should spend more time thinking, exploring, deciding, and creating, and less time translating those intentions into the mechanical operations of software.

The ambition is not simply to make clicking faster, put an AI chatbot on every webpage, or maximize autonomous execution. It is to make intelligence and computational capabilities available at the point of intention, without requiring the human to constantly switch applications, reconstruct context, remember interface conventions, or manage the underlying machinery.

## FKEN Neural Coactivation (v0.1.20)

[Install / update userscript](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Neural_Coactivation.user.js) · [Source](Neural_Coactivation.user.js) · [Design and validation](research/Neural_Coactivation.md)

A docked, resizable right-hand reading sidebar activates existing FKEN vocabularies, equations, questions and resources from the viewport. Drag the left edge to resize, pull the title left to float, drag near the right edge to re-dock, or use ⋯ → Dock sidebar / Float panel. Close to restore the page. Narrow screens use an overlay rather than squeezing the article excessively.

Glossary uses fixed Matched, Related and Other senses filters with counts; tap items to expand inline. Provenance is always visible. Expand an item for Why activated and Copy activation; Copy diagnostics includes actual captured text and ranked evidence. Sparse passages also use a bounded, labeled article overview. Optional glossary grades (`term|0` through `term|5`, or numeric `grade` in Kami records) separate recognition from display priority: grade 0 supports domain inference but is omitted from automatic activation; grades 2–4 receive a bounded preference; graded terms carry difficulty colors. Ungraded terms retain their existing ranking behavior. Refresh sources after updating the script to load newly graded vocabularies. Viewport and nearby section text drive updates, including SPA navigation; question and resource matches require independent technical or subject evidence. Favorites and independently titled Markdown notes persist locally. Notes render with Pocket's DOM-only Markdown renderer. Vocabulary is authored in GitHub; no local vocabulary editing.

Equations use [Symbolic Fast's generated canonical index](https://github.com/JadanPoll/Study.Symbolic_Fast/blob/main/coactivation-index.json), not just filenames. Explicit existing glossary IDs, shared technical phrases, and distinctive local evidence qualify equations; a generic matching word does not. KaTeX is bundled from Symbolic Fast and lazily converts formulas to native MathML, with a text fallback. No inference API is required.

Use ⋯ → Paste token & unlock for private FKEN.Ecosystem (fine-grained token, Contents: read). Credentials expire locally after seven days; private sources are not persistently cached. Settings also contain refresh, autoplay, diagnostics, and export.

## What would operating at the speed of thought look like?

- While reading, ask a question about what is in front of you and continue the investigation without reconstructing its context elsewhere.
- While browsing, express what you want to accomplish rather than individually specifying the clicks and navigation necessary to accomplish it.
- While engineering, collect relevant evidence, ask an AI to interpret it, and use the result in the current environment.
- Invoke familiar operations almost immediately; recruit deeper intelligence for unfamiliar or ambiguous problems.
- Retain control over consequential decisions, while software absorbs the repetitive translation and execution work.

Speed of thought is an asymptotic objective, not a latency guarantee. Some thinking benefits from deliberation, unfamiliar knowledge, and productive friction. The point is to remove unnecessary friction, not to eliminate the human's intellectual participation.

## Current direction: Safari first (November 25, 2026)

The primary environment is Safari, the existing signed-in ChatGPT/Gemini web chats and rapidly iterated userscripts. Native Shortcuts are deliberately rare: create one when it unlocks a genuinely valuable OS capability that Safari cannot supply. OpenMinis has reported successful Git inspection, local validation and its own browser navigation; retain those results but defer integration and app switching until a concrete task justifies it. Separate API inference, iCTRL and iSH integration are not current priorities.

### Pocket — Notes and Ask (v0.7.6)

[Install / update Pocket.user.js](https://raw.githubusercontent.com/JadanPoll/AI_Pill_OS/main/Pocket.user.js) · [Source](Pocket.user.js) · [Goal: operate at the speed of thought](Can_I_Operate_At_The_Speed_Of_Thought.md).

Notes preserves discoveries; Ask brings intelligence to the page where a thought arises. The ordinary path is: select context (optional) → Ask → continue reading → answer arrives in Pocket. One installed script owns cross-site GM storage. No additional server, API account or app. The working tray and durable notes retain their existing keys. SnapDOM v3.8.3 with a manager preamble worked on a real GitHub page in Safari; image reconstruction and composite clipboard paste remain separate capabilities.

**First use:** open an existing ChatGPT conversation, open Pocket and tap Use this chat. Leave the chat tab open. On another page, a green connection accent means a recent ping/pong with the selected worker and an observed available editor; blue means generation observed, amber means not confirmed or a draft exists, grey means stale. This does not guarantee that Safari will continue executing a background tab.

**Live demo / acceptance (REM-04.03):** from an actual article, select a passage, Ask a question with the passage attached and remain on the article. The ChatGPT tab must receive the question, insert and submit it, show a matching new user turn, and produce an answer that arrives back on the article without a clipboard or tab switch. Close Pocket while waiting; reopen when the answer indicator appears. Verify that the answer corresponds to the new question, not a pre-existing turn. Next, leave an unsent draft in the selected chat; an Ask must not overwrite or submit that draft. Finally, background/suspend or reload the selected tab and distinguish connection loss from an uncertain send; an uncertain send must never be automatically repeated. If any stage fails, use Settings → Copy connection report on the source and, if necessary, on the selected chat tab.

**Observed DOM compatibility (November 26):** a live user-supplied HTML snapshot contained one composer under `data-chatgpt-composer`, one Send control, two user-message bubbles and two response bodies in matching turn containers, with two completed turn states. The SwarmX-era selectors matched none of these elements. v0.7.2 supports both observed DOM families; the current interface requires the answer to belong to the same turn as the verified new question and that turn to report completion. The connection report now includes surface, composer/send presence, turn counts and latest turn state without message contents. No raw private HTML was committed. The snapshot does not establish background execution, streaming transitions or successful programmatic submission.

**Contextual UI (v0.7.3):** ordinary websites retain Notes and Ask. On a supported chat page, Pocket opens a compact connection panel instead of duplicating the native composer and answer viewer. Select the chat once; the launcher indicates local readiness or generation. Notes remains reachable through its small icon. Connection report and manual recovery are collapsed; completed answers appear on the originating page, not again in the worker. Old unsent text handoffs can be explicitly sent in the selected ChatGPT conversation without using the clipboard. If a new text Ask cannot establish a live destination, v0.7.4 retains the explicit question in the mailbox; a known worker can claim it within two minutes on resume, otherwise the selected chat offers Send question. An unsent draft is never intentionally overwritten. Image questions and uncertain submissions retain manual recovery; never resend an uncertain submission automatically.

**iPadOS transport (v0.7.4):** use the existing Safari userscript manager, not a desktop extension, service worker or external relay. [Userscripts API source](https://github.com/quoid/userscripts/blob/main/src/ext/content-scripts/api.js) confirms that GM values use script-filename-prefixed `browser.storage.local` and that `listValues` retrieves all extension storage before filtering. [CommLink implementation](https://github.com/AugmentedWeb/CommLink/blob/main/CommLink.js) provides a precedent for adaptive polling and addressed packets. Pocket implements only the needed subset: a small metadata index (`mailbox.v1`), per-request keys, 5-second idle heartbeat (25-second freshness window), quicker observation during a request and an immediate wake on visibility/pageshow. Hidden non-worker tabs stop polling. Existing records are indexed once; normal transport no longer enumerates stored notes/screenshots. Refresh in Settings or Refresh connection under Connection details explicitly rebuilds the index if needed. The index is advisory; GM storage offers no atomic cross-tab compare-and-swap. Simultaneous index writes can lose an index entry, so original request records remain recoverable by Refresh; never interpret index membership as submission evidence. A background tab may be suspended by iPadOS, including all timers. A known worker may claim a queued question for up to two minutes; after that, or after worker replacement, an unsent request needs explicit Send question. No automatic replay of a recorded send attempt. Version 0.7.4 is untested; no claim of guaranteed background execution.

**Same-tab self-test (v0.7.5):** open Pocket inside an existing ChatGPT conversation and tap Self-test. Leave the optional test message blank for a unique echo token, or enter a custom prompt. This deliberately sends a real message in the current conversation, without changing its selected-destination setting or publishing to the cross-tab mailbox. It uses the production composer, Send control, turn verification, completion detection and reply readback path. The status exposes the current stage and final result; Connection details → Copy connection report includes stage timings and the default token-match result without the custom prompt or answer body. It refuses an existing draft, active generation or another executing Ask. A successful local test isolates composer/response control from cross-origin communication and iPadOS background suspension; it is not evidence of a successful background round trip. No automated test has been run for this addition.

**Persistent execution evidence (v0.7.6):** every executed Ask and local self-test records stage timestamps, composer/focus/insertion observations, send readiness, new-turn identity, generation state, completion evidence and reply readback. The latest trace and latest self-test are checkpointed by conversation in GM storage; Report is directly accessible in the chat worker, and the source connection report can retrieve its selected worker's trace. No custom prompt or answer body is added to diagnostics. Reports distinguish persisted trace IDs from current instance IDs; a reload does not prove that an interrupted operation completed. The earlier iPad token exchange established real submission; the later v0.7.5 report had selfTest null, so independent extraction was not established. UI selection and heartbeat status now share a single renderer, stale selection reads are rejected during pinning, the launcher is stable, and the duplicate status subtitle is removed. v0.7.6 has not been live tested.

**In a month:** without reading these instructions, can a returning user select a passage, recognize Ask, understand whether it is working, and read the result in place? No transport vocabulary, review/copy/send ceremony or permanent additional control should be needed for this ordinary path. The manual path exists for cases where automation is not justified or cannot be confirmed.

**Scope and evidence:** automatic text Ask is bound to a recent heartbeat from one live worker in an existing ChatGPT conversation. It does not automatically submit legacy handoffs, image questions, new-chat URLs or Gemini requests. Those retain manual handoff; image bytes require explicit paste. Submission is only confirmed when the matching new user turn is observed. An attempted send is recorded before clicking; no automatic retry on uncertainty. Answer extraction requires a corresponding later assistant turn and an observed idle/stable response plus a generation or completion signal. A suspended tab may not run the script; a queued request not claimed within two minutes needs explicit recovery in the selected chat. An in-flight request is not silently replayed after reload. Opening a conversation URL may create a new Safari tab rather than activate the original tab. Use trusted sites and avoid secrets; no automatic upload outside the explicitly selected model chat.

**Investigation:** [SwarmX prompt insertion](https://github.com/JadanPoll/SwarmX/blob/main/client.py#L1056-L1082) and [response extraction / stream monitoring](https://github.com/JadanPoll/SwarmX/blob/main/swarm_extension/worker.js#L193-L303) are the implementation precedents. RSM-04.04 and REM-03.01 motivate the representative tests above: shared storage, background execution, submission, and response correlation are separate claims. Historical mocked DOM/GM checks covered the manual handoff, not the new automatic path. v0.7.3 passed JavaScript syntax checking; v0.7.4 has not been tested per the current engineering direction. Safari/iPad end-to-end behavior is not yet certified. Install as an update, not a second copy; export saved JSON before uninstalling.

**Canonical persistence:** when asked to preserve a research finding in Kami, use [Kami_Uploads_RSM_Tree](https://github.com/JadanPoll/Kami_Uploads_RSM_Tree)'s existing domain investigation records and source anchors, not a parallel note database or Kami annotation sync. FKEN and Drive remain other explicit destinations. Authorized ChatGPT connector writes and exact readback receipts are the first route, not browser-held credentials.

### GitHub Pocket — repository atlas (v0.2.5)

[Install GitHub Pocket](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/GitHub-Pocket.user.js) · [Source](GitHub-Pocket.user.js) · [Update Pocket for direct Ask](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Pocket.user.js).

Open any public repository on GitHub and tap **Repo**. Search the recursive file inventory and open files in place. Indexed files show compact lexical signatures and heat strips. Explore opens the repository landscape. Recent repositories reopen from local revision snapshots; ↻ explicitly checks the selected ref for updates. Cached snapshots are visibly marked; truncated trees are marked incomplete. Enter `owner/repo@ref` for a non-default branch or commit.

**Ask** attaches a bounded revision-pinned context to Pocket 0.7.71 after explicit confirmation, preserving existing drafts and receiver settings. No automatic submission occurs. Copy is the independent fallback. Paste the returned commit-and-focus JSON via Focus to highlight exact paths and their ancestors. Static candidate labels use conservative lexical witnesses on opened source files, not verified semantic relationships or repository-wide coverage. The landscape is not a full call graph.

**Explore:** opened source files now receive a local vocabulary scan. Fixed 24-line regions are ranked by unique non-boilerplate identifier density and inverse within-file region frequency, with small-sample shrinkage and a penalty for repeated normalized statement shapes. Up to six purple regions and clickable line anchors guide discovery; tapping one changes the source excerpt sent with Ask. No additional network requests or LLM calls. The scan is lexical, not a function parser or semantic importance score. It shares the existing conservative string/comment mask; regex literals and unusual language syntax can still produce misleading clues. Regions are relative to the selected file, not a repository-wide ranking. Initial runs against vLLM scheduler, Pocket and Discord Wiki surfaced substantive candidates alongside initialization/diagnostic code; usefulness and Safari performance are not certified.

**Repository landscape (Explore):** the path glossary is derived from the retrieved tree without downloading source. Select terms to filter the inventory. Open files or explicitly **Scan** beside file search (up to 24 additional files and 2 MB estimated, with three concurrent requests and a stop action). The source glossary lists retained identifiers from scanned files; each indexed file has a 12-segment heat strip and compact distinctive vocabulary in the navigator and Atlas. In Explore, tap a heat segment or vocabulary term to open the corresponding source location; Ask includes the selected region. Purple represents relative within-file lexical salience, not runtime coverage or importance. Explore Ask sends a compact revision-pinned landscape packet with groups, path/source glossary, representative paths, source landmarks and coverage, rather than requiring a question about a particular file. The raw file cache persists; the computed source index is currently session-local. The glossary is lexical (not a grammatical noun parser), and a sample is not full source coverage.

**v0.1.8 checks:** real vLLM recursive tree: 11,484 entries, 10,186 files, 6,655 filtered path terms. The two-file scheduler/cache manager experiment generated a roughly 26K-character landscape handoff; representative source anchors were checked against original source. Browser execution, scan latency and the new Atlas interaction remain unverified on iPad Safari.

**v0.1.9 subtractive pass:** remove the redundant tile/list mode; retain one stable file navigator. Keep Explore and Ask as named primary actions, use icons for opening, refresh, native GitHub and close, and move recent repositories, copy context, paste focus and copy diagnostics under ⋯. Show the version in the status row. Source is rendered in ordered block chunks with nonselectable line-number gutters; purple marks lexical candidates and amber marks a chosen source occurrence. Penalize repeated statement shapes: on the real llama.cpp files `src/llama-graph.cpp` and `src/llama-batch.cpp`, the reset/getter region at L1609 and clear region at L937 fell out of the selected candidates. The new ranking is heuristic, not proof of semantic importance. Prior screenshots established basic navigation and highlighted source on iPad; the v0.1.9 layout and exact scrolling are not yet live-verified.

**v0.2.2:** the existing navigator uses color-coded folder roles and file extensions, compact filenames (recognized suffixes shown as badges), single-line vocabulary and heat strips. One compact filter strip combines a file-role picker, common file-type chips, a full extension picker when needed, and a clear action. Filters compose with path search and glossary selection; directory browsing remains unfiltered by default. Search and glossary terms operate across the repository; role/extension filters alone operate within the current directory. Full paths remain in tooltips, accessible labels, and the source header. Code is the default discovery sampling and path-glossary preference, not an exclusion from the file navigator. Explicit role filters select the requested role; scopes with no recognized implementation fall back to their available entries. Role detection is lexical and imperfect. The LLM context includes role counts and actual path glossary coverage. Source ranking now also penalizes imports/declarations and likely embedded test blocks, and diversifies selected regions by vocabulary overlap. Real-source reruns: Redis dict.c top six no longer include the embedded-test blocks; Vue effect.ts starts with dependency cleanup; llama.cpp vec.cpp retains SIMD candidates. The three repository samples (Redis, Go, Vue) now prioritize likely first-party code, with all files still accessible through filters. No additional network requests for navigation facets. Actual Safari layout and interactions remain unverified for this version.

**v0.2.5:** Scan is now directly beside file search, replacing the separate Atlas scan action. It recursively samples the current scope (including nested folders), respects active filters, and shows indexed descendants in the same navigator. Tap Scan again to extend coverage, Stop to prevent more requests, or ↑ / clear to leave scan results. Batches are bounded to 24 new eligible source files and 2 MB estimated, with up to three concurrent requests. The maximum eligible source-file size is 750 KB. Folder rows show path-derived hints before scanning and source concept hints plus indexed counts afterward. The two kinds of evidence are distinct. The raw blob cache persists; computed source index is session-local. Scanned-file results prioritize presence of lexical candidates, not a calibrated cross-file importance score. No full-repository crawl by default.

Source glossary now normalizes snake/camel/Pascal-case identifiers into compact lexical concept labels, suppresses standalone generic and type-like terms, downweights declarations/imports, skips likely embedded test regions, and mixes frequent concepts with hotspot-local clues. Original identifiers and line witnesses remain in Atlas navigation and AI context. It is not a grammatical noun classifier. Actual planner run on llama.cpp: src 255 eligible, src/models 190, ggml/src 889; each produced a 24-file batch under 685 KB estimated. Representative glossary witnesses on llama-graph.cpp, llama-batch.cpp and Go mutex matched original source lines. These are algorithm-only checks, not Safari performance or UI validation.

**Acceptance on iPad Safari:** open vLLM, search a nested path, read two files, reopen a file from cache, switch to a personal public repo and back, then Ask about a selected file. Confirm the attachment, send using Pocket, and paste the returned focus paths. Test a refresh and a rate-limited or unavailable network only when encountered. Report exports request method, HTTP status, timings, cache state, coverage and failures without source bodies. Close returns to native GitHub. No token, external server, whole-repository download or background prefetch. Public repositories only; basic Markdown; oversized/binary files use native GitHub.

**Evidence:** both committed scripts parse as JavaScript and were read back. Initial motif rules tested against real Pocket source exposed false positives from strings and comments; revised rules find a cache witness in the viewer itself but abstain on Pocket, so recall remains unestablished. Safari network, storage, UI and cross-script bridge behavior have not been live-tested.

### Instrumentation-first engineering

The objective is not to recreate desktop DevTools on an iPad. It is to let a human reproduce, point and express intent while software collects inspectable evidence and an AI investigates. The dependency-free [Console journal v0.1.0](https://raw.githubusercontent.com/JadanPoll/AI_Pill_OS/main/AI_Pill_Console.user.js) starts before the other listed userscripts and captures manager errors; it is independently accessible if the main debugger fails. Actual reports established the strict-directive exception that blocked Pocket, then the preamble fix restored it. Keep the recorder independent of optional viewers and renderers.

Proposed direction (not implemented): an always-on bounded local flight recorder; action-scoped traces; explicit point/region snapshots; and a copyable evidence packet with versions, timestamps, provenance, limitations and source references. Prefer structured network/lifecycle/DOM evidence and selectable exports over desktop panel parity. Retain raw bounded observations and summarize repeated events without losing counts, order or source. Collect sensitive contents only with explicit purpose and review; no automatic upload. Distinguish manager/content/page realms and expose missing coverage. Eruda remains optional for direct manual exploration. Preserve current working controls pending further UX decisions.

### One native bridge: Copy Screenshot

Create a Shortcut named `Copy Screenshot` with two actions: Take Screenshot → Copy to Clipboard (use screenshot output). Invoke with Siri or bind to an unused accessibility gesture if the action picker supports it. Preserve existing double tap until this works. Test by pasting the image directly into an existing web chat. Built-in screenshot Copy and Delete is the fallback. No model action or photo-deletion step needed.

[Current RSM investigation tree](research/INVESTIGATION_TREE.json) and [capability atlas](capabilities.json) preserve the revised priorities and stopping conditions.

### Discovery collection and continuation (v0.4.28)

The Discord v0.4.27 report recorded 256/874 eligible JS files collected, zero fetch failures, 618 deferred, and an inventory cap. The old positional batch replaced the retained archive. This was an acquisition/continuity defect, not evidence that the lexical discovery layer failed.

- Run `{"origin":"https://discord.com","description":"Complete retained source discovery","operations":[{"op":"snapshotSources"}]}` on Discord. The default attempts missing currently observed eligible resources within the existing 48 MiB cumulative source and 90-second cooperative acquisition limits; explicit `maxFiles` (1–256) remains available for a bounded attempt. Continue with the same operation; no offset arithmetic. Existing source and matching derived indexes are retained by canonical URL and digest metadata. A deliberate fresh snapshot uses `resume:false` (export previous evidence first). Legacy nonzero offsets are accepted as continuation requests, not positional slices.
- JS inventory now has a separate 4096-entry observation bound; styles do not consume it. A retained corpus can span observations/deployments; same-URL reuse is not a freshness certificate. Previously observed but currently absent assets are not fetched implicitly. Coverage reports reused/new files, failed/deferred items, and remaining obstruction. A browser observation is not the application's complete source universe.
- The 60,000-character orientation packet retains a bounded catalog for large corpora (largest files plus evenly spaced identities); full-corpus motif totals and local `exploreIndex`, `searchIndex`, `readSource`, and explicit evidence exports remain available. A sampled context is not a negative search result. Copied outcomes cap the manifest preview at 256 entries; export the discovery map for the full manifest.
- Tool-side syntax compilation and a continuation fixture using the report's 874/256 shape passed, including inventory change/reordering, reuse without fetches and explicit fresh reset. This is not a live Safari network, memory, IndexedDB, or discovery-quality certificate. Verify on Discord with the existing archive and copy the outcome; do not restart from scratch unless necessary.

### Website-independent source acquisition (v0.4.33)

Claude live v0.4.32 (run `5f5b20e9-974a-4ea8-859c-1ffc52c7a22f`): 370 of 371 observed scripts collected, 23,315,443 bytes, 5.056 s, zero failed/deferred; one excluded `s-cdn.anthropic.com/s.js`. Previously all 384 observed scripts were excluded solely by the built-in origin policy. This is a policy/configuration problem, not an acquisition mechanism failure.

Snapshots now discover unfamiliar observed external HTTPS .js/.mjs origins with no query, fragment or userinfo, and show a human review before running. Select desired origins, then Continue snapshot. Unchecked origins are remembered as declined; Tools → Source access edits these per-site decisions, including origins no longer observed. No plan field can approve origins. Built-in Claude/Gemini policies remain; Gemini query-free variants are separately labeled. Fetch still uses ordinary browser CORS, credentials omit, redirect error, no-referrer, JS media-type checks and the existing resource budgets. No arbitrary model-supplied URLs or new privileged grants. The localStorage preferences are page-origin scoped and are not a security boundary against that page; if storage fails, preferences survive only in memory. Revocation affects future fetching, not retained evidence. A review is bounded to 128 origin decisions. Other URL shapes remain excluded until a justified capability change.

Syntax and policy/discovery/restore/scope/revocation fixtures passed. Live unfamiliar-site approval, repeated snapshot after reload, and revocation remain to be verified. Do not add more built-in per-site rules for ordinary query-free JS CDN origins.

### Proposed evidence computation kernel (not implemented)

Goal: eliminate per-investigation instrument releases without making the contract a growing bespoke query language. One new operation, `analyze`, should select retained source records (exact identities/ranges, immutable copies with digests), execute a synchronous LLM-authored JavaScript function in an isolated interpreter with the existing pinned Acorn parser available inside that interpreter, and return bounded JSON with source coordinates. Existing acquisition/search/read operations remain unchanged. Other retained evidence types can use the same boundary when they are actually needed; do not add speculative adapters.

Candidate implementation: [QuickJS compiled to WebAssembly](https://github.com/justjake/quickjs-emscripten), with a fresh runtime per analysis, no host functions, module loader, network, storage, DOM, or device APIs; the existing Acorn source can be loaded into the guest, not bridged through a host callback. Use a dedicated worker for responsiveness and a hard termination fallback, plus interpreter memory/stack/interrupt limits, input/program/output byte limits, and serialization within the guest before validating bounded JSON in the host. No page-context eval or unrestricted worker eval fallback. Validate source-coordinate claims against supplied input; valid offsets are not proof of inferred behavior. Pin and review runtime dependencies. Browser CSP and Safari worker/WASM compatibility must be tested, not assumed.

Acceptance is a small set of discriminating real investigations, not a list of features: (1) reconstruct an unfamiliar retained registry or ESM dependency structure with only a changed JSON program, (2) classify an actual mechanism from retained source using a different program, (3) attempts to reach DOM/network/storage/host capabilities fail, and a nonterminating or memory-exhausting program is stopped without losing the archive or interface. Then test on a new website without changing the userscript. Compare analysis cost and usefulness to existing search/read; no feature promotion until repeated practical need. The package could not be fetched in the local development environment; no runtime integration or device validation has occurred.

### Structural discovery (v0.4.29–0.4.31)

Discord live v0.4.28 retained 1,429/1,429 observed eligible scripts (24,197,823 bytes), reused 256, acquired 1,173, no failed/deferred, 9.765 s. Subsequent four search/explore operations took 1.255 s; eight original source reads took 0.155 s. Both used the same retained run ID and collected zero new files. These exposed locale loading, editor reconciliation, scroll anchors, error attribution and per-resource backoff. They did not verify runtime execution or independent reload persistence.

v0.4.29 reuses embedded Acorn to parse supported Webpack JSONP chunk registry factories as well as Rspack ESM factories. Module index v3 rebuilds locally from retained source; no fresh snapshot required. Numeric and string loader references are lexical candidates, not verified call edges. `resolveModule` returns root and direct dependency candidates with file/digest/range, preserves ambiguity across same-namespace retained builds, and reports unsupported coverage. Search prioritizes definition-shaped matches, then lexical coverage; exploration brings different grammar families forward. Catalog projection is at most 80 identities on large corpora, with staged allocation relative to remaining context budget and full-corpus module coverage.

Live acceptance: after updating, run the following on the retained Discord archive. The consumer must resolve to its known source; the store/backoff roots may be unavailable if the main bootstrap wrapper is not supported. Read its header to distinguish parser coverage from a missing asset. Then copy AI context to inspect API/module/region allocation. Do not reacquire source merely to change a derived index.

```json
{"origin":"https://discord.com","description":"Verify structural discovery against retained Discord code","operations":[{"op":"resolveModule","moduleId":"674658","file":"d98faba192fc7e37.js"},{"op":"resolveModule","moduleId":"590180"},{"op":"resolveModule","moduleId":"158390"},{"op":"searchIndex","any":["isProductFetchBackedOff"],"scope":"module","limit":6},{"op":"readSource","file":"web.1732a939a32a5e17.js","start":0,"length":1500},{"op":"exploreIndex","limit":12}]}
```

Tool-side syntax and parser checks passed. Live v0.4.29 recognized 1,423 files and 8,918 factories but excluded the main 13 MB bootstrap. v0.4.30 revealed 11,096,234 / 24,197,823 recognized bytes (45.9%); the bootstrap registry initializer was rejected. Acorn's unrestricted expression parser consumes a following comma declarator as a SequenceExpression; v0.4.31 uses its initializer production instead and exposes precise rejection reasons.

**Live acceptance passed (v0.4.31, run `3c3abc60-bb63-463e-ba07-2faf74270056`):** 4/4 operations, 6.050 s including index migration, 1,429/1,429 files, 24,197,823/24,197,823 bytes, 13,976 factories, zero additional source bytes. Consumer 674658 resolves store 590180 at [6003580,6006994) in `web.1732a939a32a5e17.js`, which resolves backoff 158390 at [352224,353251). Definition score 51 versus caller score 21; warm lookups 13 and 11 ms. All answers retain snapshot `cbd1b9c7-6462-407f-9968-5aa5f3b1402e`. Stop parser work unless a real investigation exposes a new obstruction. Coverage counts recognized source files, not all runtime behavior or every possible dependency. Explicit independent reload storage and revised cold-start context quality remain unisolated.

## Try the current implementation (v0.4.1)

[Install / view raw AI_Pill.user.js](https://raw.githubusercontent.com/JadanPoll/AI_Pill_OS/main/AI_Pill.user.js) · [Source](AI_Pill.user.js).

Install using your Safari userscript manager (on iPad, import or save the .user.js into the manager's scripts folder if the raw link does not trigger installation). Grant access to a public test site, such as Wikipedia or GitHub, and reload. The script matches all HTTP(S) websites; limit site permissions to what you actually use. The manager must support the pinned Eruda @require dependency. It is third-party code; review before allowing on sensitive sites. No new backend or iSH setup.

**Copy HTML (v0.4.2):** tap AI → HTML in the header, next to Console. Copies the complete current top-level live DOM (including doctype, inline code, attributes and dynamically rendered elements) directly to the clipboard, not the fresh response or a bounded excerpt. Excludes AI Pill/Pocket/Console/Eruda overlays and password input value attributes. No fetch, formatting, size truncation or automatic transmission. Reports character count; if clipboard access fails, selects the HTML in the existing evidence textarea for native Copy. Review private page contents before sharing. Does not include shadow roots, iframe documents, external script bodies or runtime JavaScript state. Syntax checked; actual Safari clipboard behavior remains to be tested.

**DevTools:** tap AI; the four primary tools are Inspect, Record, Sources and DevTools. Inspect arms the next real tap without intentionally activating the target; Report shows element shape, surrounding nodes, script/CSS URLs and resource timing. Record → perform a real operation → reopen AI if needed → Stop (same button) captures bounded click/mutation/error/visibility evidence plus resource timing. DevTools opens Eruda (its network visibility depends on execution realm and when initialized). The custom report is not a full network trace. Preview and copy evidence explicitly; no automatic upload. Review URL paths, element IDs, and optional visible text before sending.

**ChatGPT:** enter a question, choose URL only / selected text / page text / diagnostic report, then Prepare → review → Copy → ChatGPT → paste and submit in the desired conversation. Select text before opening the pill; the script retains the last observed selection in this page runtime. Verify the preview matches the intended context. Gemini is also a manual handoff. This uses the existing signed-in application, not an inference API.

**AI-directed investigation:** paste a JSON object from ChatGPT under More → AI investigation plan; Run read-only plan → review and copy the resulting evidence. Example:
```json
{"operations":[{"op":"inspect","selector":"button"},{"op":"sources"},{"op":"resources"}]}
```
Only inspect, controls, sources and resources are allowed, at most eight operations. No arbitrary code, clicks, form submission, credential extraction, or automatic model response retrieval. Review requests and reports before sharing.

**Deferred native inference canary (historical):** create a Shortcut named exactly `AI Pill Ask` with Get Clipboard → Use Model (choose ChatGPT, if available) → Copy to Clipboard → Show Result. Connect your ChatGPT account in Apple Intelligence settings where supported. From the pill prepare and copy a non-sensitive question, then open More → Run Shortcut; verify the model answer and manually paste the clipboard result back into Safari or your conversation. If Use Model is absent, check whether the official ChatGPT app exposes a suitable Shortcuts action; otherwise keep browser handoff. This shortcut is a manual setup recipe, not a distributed signed shortcut or a verified callback. No confidential content in the shortcut URL. [Apple documentation](https://support.apple.com/guide/shortcuts/use-apple-intelligence-in-shortcuts-tpg3vrvwmclv/ios) · [ChatGPT account setup](https://help.openai.com/en/articles/10269382-setting-up-chatgpt-with-apple-intelligence).

**First acceptance:** inspect a real problematic control, record one interaction, send evidence to ChatGPT, run a requested read-only follow-up, and use the returned evidence to make a real userscript improvement. On a second public site test the contextual prompt and Eruda. Native inference shortcut is deferred; test Copy Screenshot instead. If something fails, copy the status/report and note the manager, version and site. JavaScript syntax has been checked; no iPad execution or end-to-end inference has been certified. iSH is deferred.

### Subtractive interface (v0.3.0)

REM-04.01–04.03: a capability earning its existence does not earn a permanent control. Cold demonstration, forgotten-operation return after a week/month, and expert lazy use are the evaluation criteria. Icons replace words when the symbol is recognizable; uncommon tools retain a short label. Preserve 44px touch targets; do not optimize visual density by shrinking interaction targets.

- Default pill: Inspect, Record/Stop, Sources, DevTools, and contextual question preparation. Recording is one stateful action, with a dot on the closed pill.
- Evidence review, Copy and provider links appear only after evidence or a prompt is prepared. Review remains explicit.
- More: Page report, optional element text, read-only AI investigation plan and unverified native Shortcut. No new runtime dependency or automatic inference.
- Sources: search/copy controls appear after successful load; chunk navigation only when needed. Formatting is default; raw toggle is in Source options. Keep file selection and explicit Load because a fetch is not a mere display operation.
- Eruda: compact icons for opacity, height, Sources and close; numeric values remain visible. Accessible names and titles retained.

This is a heuristic utility ranking, not measured adoption. After real use, promote repeated actions, demote unused controls, and remove mechanisms only when their cost exceeds their value. Test a real inspect/record/export flow, close/reopen while recording, and load/search/copy a source; no new target-device acceptance yet.

### Mobile DevTools improvements (v0.2.1)

The first iPad screenshots supplied on November 25 establish that Eruda's Elements and Sources panels actually opened on GitHub. They also establish practical friction: a large opaque panel, difficult small controls, and unformatted source. This is partial target-device evidence, not certification of network capture or the new version.

- **Eruda:** large Opacity, Height, Sources and Close controls appear above the debugger; defaults are 86% opacity and 55% height on fresh settings. Tap to cycle presets. A widened resize hit area supplements Eruda's native control. The duplicate Eruda launcher is hidden; use AI → Eruda to reopen.
- **Sources:** a separate thumb-oriented source browser, reachable directly from AI or the debugger toolbar. Filter actual discovered script and stylesheet names, select a file, Load, toggle Format, search within a file, step through chunks, and review/copy the relevant excerpt with source identity and character offsets. HTML is a fresh document response, not the live DOM. Pretty-printed positions are not original source line numbers.
- Fetches are explicit, ordinary permitted browser requests, not privileged DevTools reads. CORS/CSP or authentication may block them. Limit 2 MiB per file, format up to 1 MiB using pinned [JS Beautifier](https://github.com/beautifier/js-beautify) v1.15.4; larger accepted bundles retain raw search. Nothing is uploaded automatically. Review source excerpts for secrets and private information.
- Upstream source evidence: [Eruda DevTools configuration and resize implementation](https://github.com/liriliri/eruda/blob/v3.4.3/src/DevTools/DevTools.js), [Sources viewer](https://github.com/liriliri/eruda/blob/v3.4.3/src/Sources/Sources.js). v3.4.3 has highlighting but no beautifier in its source viewer and caps raw display at 100,000 characters. Avoid a full Eruda fork; the custom source browser remains separate.

**Acceptance on iPad:** open Eruda on GitHub, cycle opacity/height and close; open Sources, find a JavaScript asset, load it, search for a meaningful term and export a bounded excerpt. Also try Page HTML and Format. If a file cannot be fetched, report the specific error rather than infer the source is inaccessible to every browser tool. New controls and formatter dependencies are not yet target-device tested.

## Living capability atlas

[**capabilities.json**](capabilities.json) is the canonical, evolving inventory of capabilities and realistic workflows. It records human intentions, why each capability matters, candidate mechanisms, dependencies, evidence status, practical acceptance criteria and whether it should remain discoverable and useful after a week or month. It is not a feature commitment or a personal data store.

The initial high-priority surfaces are the existing AssistiveTouch screenshot gesture and screenshot-to-intelligence handoff, native voice control and semantic DOM execution, source-linked capture and investigation resumption (Kami/FKEN), and portable local data handoff through Pocket; iSH is deferred. [Apple Shortcuts research](research/APPLE_SHORTCUTS.md) covers native orchestration and ambient intelligence. Develop from actual recurring workflows, not from an exhaustive API catalog. Preserve the existing fast paths.

## Personal interfaces: a collection of site-specific userscripts

### YouTube Multiview (v0.2.8)

[Install / update](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/YouTube-Multiview.user.js) · [Source](YouTube-Multiview.user.js)

On YouTube, tap ▦, collect up to four videos using Current, Browse or ⋯ → Link, then tap Watch. The same tab navigates to example.com with an explicitly marked URL fragment containing the selected video IDs. The same userscript constructs the grid there, using the official embedded YouTube players. No hosted application, server, cross-origin storage or API key is required. On example.com the script activates only with its workspace marker; ordinary visits are unaffected. Returning to YouTube transfers the edited queue back via the fragment. Tap native Play in each tile, select audio with the speaker icon, and use Report to copy automatically sampled playback progress.

**Subtractive UI principle:** (A) in a cold live demo, the purpose and operation should be obvious to the audience without narration; (B) prioritize what will actually be used repeatedly after a month and what must remain discoverable after a year of disuse; (C) choose text, recognizable icons, stateful toggles and meaningful accents according to utility, not visual novelty. Hide or remove controls whose ongoing cost exceeds their value. Applied in v0.2.1: a compact thumbnail collection list rather than four empty players; a purple Watch action; an adaptive playback grid showing only occupied slots or a link editor; speaker and expand toggles with a purple audio-focus border; contextual Replace link, Speed and Open YouTube; diagnostics under ⋯; ordinary playback status suppressed, failures retained. These choices are usage hypotheses, not measured preferences. No playback architecture changes in this pass.

**v0.2.2 — iPad UI/transport correction.** The v0.2.1 screenshot shows two loaded players on example.com and visibly displaced toolbar glyphs. Pocket v0.7.75 uses explicitly dimensioned SVGs and centered inline-flex controls; Neural Coactivation uses block SVGs. Multiview now uses fixed 44px touch targets and explicit 20px SVG dimensions, resets inherited positioning and clips to the button bounds. The border accent no longer changes tile geometry, and transient buffering/playback statuses no longer resize the player. Audio focus sends mute commands to other ready audible/unknown players before requesting unmute on the selected player; muting the selected player does not command the others. Transport state events observe rather than reapply mute commands, and audio indicators reflect reported mute state rather than requested focus. Native seeking remains untouched. Report retains player state transitions and before/after audio samples. The [YouTube REA investigation](https://github.com/JadanPoll/FKEN.REA_CaseStudies/blob/main/Software/YouTube/investigation.json) distinguishes timeline reconciliation, independent viewing capabilities and diagnostic classification; it does not establish native scrub-handler behavior. Source inspected and syntax checked, not yet device-validated for these corrections. Safari may still arbitrate audio or pause during a gesture; no auto-resume loop.

**v0.2.3 — ambient audio session.** User reports concurrent muted playback initially succeeds, but resuming after audible playback can pause another stream. Pocket v0.7.75 already uses `navigator.audioSession.type = 'ambient'` with a readback and statechange observer. Multiview applies this on the independent top-level workspace before creating embeds; the ⋯ menu has a Mix audio toggle and report includes session state and player transitions. No auxiliary audio track, autoplay or automatic restart loop added. WebKit's [cross-frame category override regression coverage](https://commits.webkit.org/319230@main) supports this top-level mechanism; [pause/resume category coverage](https://bugs.webkit.org/show_bug.cgi?id=322497) is relevant. However [iOS media session restrictions](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/audio/ios/MediaSessionManagerIOS.mm) and [per-player admission](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/audio/MediaSessionManagerInterface.cpp) are distinct from the OS audio category. Ambient mixing is not proof that multiple audible HTML video elements can coexist. It can also respect the silent switch. Use existing speaker focus controls if necessary. The user's device has not yet validated this release. Pocket's background audio loop is not needed for the foreground category override.

**v0.2.8 — Self Test: actual media experiments, not mocked playback.** Open Multiview → ⋯ → Self Test once. It pauses the grid, displays live case progress and runs ten bounded cases: fresh audible startup/pause/resume; four muted videos with resume and seek; auto category audible pair; ambient only; ambient plus one and four persistent Pocket WAV outputs; muted startup/unmute/zero-volume transitions; split video/audio clocks; native mute versus downstream Web Audio gain in a persistent mixer; and fragmented MP4 through MediaSource or ManagedMediaSource. The source includes two small generated H.264/AAC fixtures, verified by SHA-256 on decode, and generates its own WAVs. No network media, microphone, screen capture, or YouTube audio extraction is required for the lab. The existing live YouTube frame observations remain available independently. The lab measures media clock displacement, events, play promise results, effective session type, context clock, pre/post gain RMS and split clock skew; it classifies pass/fail/blocked/unsupported and retains each completed case in sessionStorage. The report includes partial results after cancellation or refresh. Test stops on page hide/cancel or at its 150-second watchdog, removes media, revokes object URLs, closes the AudioContext and restores the previous category. Grid stays paused rather than auto-resuming. First startup is attempted synchronously in the user's test click; later autoplay restrictions may block cases. A grid pause that was not observed before testing is flagged as a potential confound. Split-audio pass establishes concurrent clocks, not frame-accurate synchronization. MSE codec support and sample availability are measured, not assumed. Native fixtures do not establish a permitted or working audio-routing path for actual YouTube embeds, and no browser-native physical speaker measurement is claimed.

Implementation verification: committed script parses, ten case registrations read back, and both embedded compressed fixtures match the independently generated source byte lengths and two checksums; FFprobe confirms their streams. Actual Safari behavior remains untested. Ordinary Report exports the lab evidence automatically; no Check streams or separate diagnostic export button.

**v0.2.7 — researched player interactions and audio admission.** The lightweight control implementation borrows architectural patterns from [NovaPlay](https://github.com/PrasathMK/NovaPlay/blob/main/js/app.js) (pointer capture, preview then commit), [RangeTouch](https://github.com/sampotts/rangetouch/blob/master/src/js/rangetouch.js) (coordinate mapping) and [Vidstack](https://github.com/vidstack/player/blob/main/packages/vidstack/src/providers/youtube/provider.ts) (requested versus observed state). No third-party framework or overlay on the native player. A seek commits once on release; cancellation issues no command. Play/pause and seek have bounded observed-completion checks without replay retries. Single-audible-player mode is the default for script controls: mute other ready players and confirm the acknowledgement before requesting unmute; independent audio remains available under ⋯. Native controls remain available and may bypass the script's audio policy. A passive, optional YouTube embed-frame probe records native media events, coarse gesture targets and frame-local AudioSession readback; it is restricted to direct YouTube embeds with example.com referrer and origin and performs no media modification. The parent validates source window, origin and video identity. Probe availability depends on the userscript manager; its readback is not proof of the effective native OS category. Report remains the only diagnostic action.

**Ambient versus a persistent mixer.** Pocket uses a real 17-second low-amplitude WAV in an ambient category, while Multiview previously configured only the category. WebKit independently classifies muted or zero-volume video as Video and audible video as VideoAudio ([HTMLMediaElement.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/HTMLMediaElement.cpp#L9872)); playback admission and audio capability changes can enforce the iOS concurrency restriction even with an active OS audio session ([MediaSessionManagerInterface.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/audio/MediaSessionManagerInterface.cpp#L628)). A persistent Web Audio mixer with per-source gain is architecturally distinct from reserving dummy audio sessions, but the official YouTube IFrame API does not expose audio samples or transferable media tracks. Web Audio routing requires an accessible, permitted media source and does not itself prove that the native video is no longer classified VideoAudio. Do not attempt to extract or circumvent YouTube media restrictions. No speculative warm-loop or audio extraction added.

Validation: committed source syntax parsed; an extracted control integration harness with delayed mock API acknowledgement verified ordered audio handoff, no unmute after a failed handoff, pointer preview without commands, one clamped seek on release and no command on pointer cancellation. These tests verify the control logic only, not real Safari, native iframe gestures, actual concurrent playback, or cross-frame AudioSession semantics. No extra user-operated diagnostics.

**v0.2.6 — independent touch controls.** The v0.2.4 iPad report records six pauses with only two startup mute commands, independent muted pause/resume, and paired pause/resume transitions once both players are unmuted. The parent cannot inspect or suppress the cross-origin native player's touch handler. A compact external transport row now provides explicit play/pause, a seek slider and elapsed/duration; dragging previews the target timestamp and commits one official `seekTo` on change. Audio buttons now toggle only their own player; all players still initialize muted. Native controls remain unobstructed, no hidden resume loop is added, and report records transport intent and result. Seeking and muting do not issue play/pause commands from our code; Safari may still interrupt playback or enforce audible-stream exclusivity. Syntax checked, not device validated.

**v0.2.5 — eliminate redundant diagnostic interactions.** Check streams is removed. Report exports `recentProgress`, derived from the existing foreground journal samples over approximately three seconds, with sample age, continuity, matching player identity, start/end states and net clock displacement. No extra timer or manual test is required; seeks can affect displacement. The v0.2.4 device report confirms automatic collection before the first manual check and records concurrent playback followed by near-simultaneous pauses with ambient configured and no intervening script transport commands. This does not by itself identify the browser's exact internal cause.

**v0.2.4 — instrumentation-first, following Pocket and AI Pill.** A directly accessible Report button copies a self-contained versioned JSON packet (`ai_pill_os.multiview_report.v1`), with selectable fallback and explicit copy feedback. Normal use records timestamped UI actions, requested/dispatched/failed player commands, player events, all-stream state observations, audio-session changes, mute changes, visibility and lifecycle events, API/CSP errors, geometry, suspected timeline discontinuities and clock stalls. Observations are not causal claims; native cross-origin gestures remain opaque. The bounded journal retains 120 events, 45 recent one-second foreground samples, counts, representative events and two prior same-origin tab runs in sessionStorage. Event checkpoints are coalesced; routine sampling checkpoints every five seconds or sooner on events/lifecycle. No hidden playback retries, new experimental controls or automatic uploads. Copy Report after ordinary usage, including after refresh; no need to arm a recording. Video IDs and browser UA are included; review before sharing. The existing Console journal remains the independent startup-failure instrument. Syntax checked, not yet validated on iPad.

Observed on December 14, 2026: v0.1.2 crashed on TrustedHTML; DOM-only v0.1.3 rendered its UI on iPad but the API script URL was rejected by TrustedScriptURL and native embeds showed 152-4. The user then demonstrated a visible embedded video on the independent ViewGrid origin. That supports moving the embed context off YouTube, but does not yet establish four concurrent streams or example.com compatibility. The example.com approach is a personal userscript canary rather than a production hosting dependency. It retains the established UI and requires Safari Userscripts permission for example.com as well as YouTube. No page security policies are overridden. The standalone [HTML workspace](multiview/index.html) is an optional alternative, not required by v0.2.0.

Acceptance: update the script, allow it on example.com, collect the two previously failing videos, open the workspace, test native playback, then Check streams and audio switching. If initialization fails, report the browser/API/iframe state. The committed JavaScript has been syntax checked; target-device playback remains unverified.


A major component of AI Pill OS is **not** the universal AI pill. It is a collection of specialized Tampermonkey/Userscripts interfaces for the websites the human repeatedly uses. A website is a source of capabilities and information; its stock interface need not be the best way to access them.

Design around the actual distribution of recurring activities: remove low-value features and distractions, increase useful information density, eliminate repeated navigation, expose missing operations at their point of use, and repair recurring friction. Use ordinary deterministic code for familiar interactions. AI is often most useful at **design time**, producing and revising these interfaces, rather than at runtime.

Existing examples in [Learning Visualizations Taxonomy](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy):

- [LinkedIn Insight Mode](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/LinkedIn_Intuit.user.js): reversible subtraction of distracting feed signals and grid presentation.
- [Patent Card](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Patent.Card.user.js): scannable search results and inline detail.
- [PatentX](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/PatentX.user.js): visual relationships and annotation within the document.
- [Kami/Wikipedia](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Kami_Wikipedia.user.js): active investigation, passages, insights and source navigation.
- [YouTube Comments](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Youtube_Comments.user.js): direct filtered access to comments.
- [Grokipedia correction](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Grok_Wikipedia_Correction.user.js): mathematical rendering repair.

Keep canonical scripts in their existing projects; the `site_scripts` index in [capabilities.json](capabilities.json) records their purpose and links. Do not rewrite them to fit a common framework. Introduce shared command or diagnostic primitives only when repeated real usage establishes their value. Preserve a recoverable stock view and validate real tasks on iPad Safari. The goal is to make the right action obvious and almost instantaneous even a week after the last use.

## First practical realization: Safari on iPadOS

A small, movable AI pill on permitted webpages, accessible through touch and native dictation.

Open the pill, express an intention, optionally include selected text or page context, and choose an available intelligence provider. Ideally the answer returns to the current page and, where appropriate, can inform a local browser action.

The first problem is not building a universal browser agent. It is determining whether intelligence from existing ChatGPT Plus and Gemini Pro subscriptions can be made callable from the browser with sufficiently little friction.

### Minimal interface

```text
             [ AI ]
                |
    What do you want to know or do?
    [................................]
    Context: None / Selection / Page
    Provider: ChatGPT / Gemini
                              [ Ask ]
    Status                  [ Details ]
```

Show the provider choices that actually work. Keep diagnostic details and copyable reports available without filling the ordinary interface. Use iPad dictation before building a speech recognition system.

## Functional intent and factorization

Separate three capabilities:

| Capability | Responsibility |
|---|---|
| Perception | Obtain relevant page state, selected content or available controls. |
| Intelligence | Interpret context and intention, answer questions or propose actions. |
| Execution | Present results or perform validated actions in the browser. |

The initial functional contract is simply:

```text
ask(context, intention) -> response
```

A later extension, justified by demonstrated utility:

```text
ask(context, intention, available_actions) -> proposed_actions
```

The provider and its transport are replaceable implementation choices. Known operations need not invoke an AI at all. Do not require a universal workflow engine, backend, new persistence system or general browser automation framework to prove the first contract.

## First investigation: the inference transport

**Q0. Can a real request from Safari reach a supported intelligence provider and return a usable result to the originating webpage?**

| Candidate | What to establish | Status |
|---|---|---|
| Apple Shortcuts / ChatGPT | Can an available model action receive text and return a response to Safari? Does it require Apple Intelligence or foreground interaction? | Unverified on target iPad |
| Sign in with ChatGPT | Can an eligible application use official subscription inference, and what companion runtime or OAuth infrastructure is required? | Eligibility and iPad integration unverified |
| Gemini developer API | Can a separately provisioned key provide a low-cost reference transport? | Separate quota/billing; not inherited from Gemini Pro |
| Explicit browser handoff | Can a prompt be transferred to the existing authenticated ChatGPT or Gemini interface, with a user-controlled return? | Immediate fallback candidate; not an autonomous API |

Prefer supported mechanisms. Do not treat consumer web sessions as unrestricted inference APIs or automate extraction in violation of provider terms. Do not expose OAuth tokens, API keys, or unrelated page contents in diagnostics or URL parameters.

References: [Apple Shortcuts URL schemes](https://support.apple.com/guide/shortcuts/run-a-shortcut-from-a-url-apd624386f42/ios), [Sign in with ChatGPT](https://developers.openai.com/siwc), [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing), [Safari Userscripts](https://github.com/quoid/userscripts).

## Coal-mine canary

Begin with one versioned userscript and only the companion components that the chosen transport actually requires.

1. On a real Wikipedia page in Safari, enter a contextual question.
2. Send the prompt through one supported transport.
3. Receive and display the corresponding real model response on the originating page.
4. Export a compact report of the stages reached, elapsed times, and any obstruction.

This certifies the actual inference loop, not merely that a button works or a simulated response can render. A manual handoff is useful but must be labeled separately from a verified automatic return. If a transport fails, identify the failed boundary (authentication, invocation, inference, callback, tab lifecycle, or rendering) and decide whether to repair, substitute, or abandon it.

After the first real success, test switching tabs, refreshing, and using a second domain. Then consider one reversible browser action, such as opening a relevant link. Consequential actions and sensitive data transfers require appropriate user authorization. No hidden retries or duplicate submissions.

## Existing foundations

Reuse proven components and lessons rather than rebuilding the ecosystem:

| Project | Relevance |
|---|---|
| [Logical Cloud](https://github.com/JadanPoll/Logical_Cloud) | Human intention, functional contracts, replaceable computation and evidence. |
| [LabX](https://github.com/JadanPoll/LabX) | Browser adapters, task identity, conversation attribution, failure handling; not a reason to reproduce its local hub or unsupported automation. |
| [Gig Economics](https://github.com/JadanPoll/gig_economics) | Inspectable JSON handoff and low-infrastructure workflows. |
| [Kami Reading Companion](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Kami_Wikipedia.user.js) | Contextual browser augmentation and cross-domain userscript storage. |
| [Microsoft](https://github.com/JadanPoll/microsoft) | Real-device canaries, visible lifecycle, copyable diagnostics. |
| [Fire Console](https://github.com/JadanPoll/fire) | Human-facing interaction decoupled from execution placement. |

## Engineering and investigation method

- [REM](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Navigationals/The_Richer_Engineering_Method.md): recover the holistic goal (REM-01/02), test consequential real flows (REM-03), optimize human-facing utility over time and expose failures (REM-04).
- [RSM](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Navigationals/The_Richer_Scientific_Method.md): factor the question (RSM-02/03), investigate alternative mechanisms and revise beliefs from evidence (RSM-04), preserve the useful investigation trajectory (RSM-05/06).
- [FKEN](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Navigationals/Fractal_Knowledge_And_Ecosystem_Navigation.md): discover existing implementations and capabilities rather than unnecessarily inventing them.

Judge progress by the total human effort from intention to useful outcome, including context reconstruction, waiting, corrections and recovery. A faster individual operation can still make the overall workflow worse.

## Current status

Vision, capability atlas, and a first browser userscript are committed. No automatic inference transport or iPad acceptance has yet been demonstrated in this repository. The first implementation is an inference canary, not a complete operating system.

Neural Coactivation now supports public delegated glossaries via `delegates` in [the source catalog](research/coactivation-sources.json). Matching territories appear as dashed expandable cards; their vocabulary joins the normal graded results only when relevant. The header magnifier opens an explicit-context search; clearing or closing it resumes webpage context. Exact aliases in already loaded specialized glossaries can also reactivate them. No subtitle extraction or external inference service is used.
