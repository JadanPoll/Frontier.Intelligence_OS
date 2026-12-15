# YouTube Multiview — engineering research and maintenance contract

**Read this before modifying [YouTube-Multiview.user.js](../YouTube-Multiview.user.js).** This is the consolidated technical record of the December 14–15, 2026 investigation. It supersedes historical descriptions of earlier versions in the root README when they conflict with current behavior. The purpose is to carry the causal model, failed approaches, and verified implementation across new conversations—not to repeat the investigation.

## 0. Starting point for a future maintainer or AI

- Verified production baseline: **v0.2.12**, [exact tested script at commit 48171fa5](https://github.com/JadanPoll/Frontier.Intelligence_OS/blob/48171fa5c147fc9be3a881fa27268579d55b3ebf/YouTube-Multiview.user.js), Git blob f4ec41649931d7ea80cd40ade95613cba6d2ef8f.
- Actual device report on 2026-12-15 05:27:54 UTC: **9/9 live YouTube integration cases passed**, 15.086 s. Two embeds, one audible focus, production controls. [Compact evidence record](evidence.json) retains the measurements, earlier case outcomes and report hashes.
- Preserve independent transport and transferable audio focus. Mixed audible playback is experimental, not a requirement to sacrifice the working behavior for. Four concurrent muted **local** videos have been verified, not four actual YouTube embeds.
- Start with this document, the current script and existing Report. Do not restart with generic browser advice, a warm audio loop, another framework, arbitrary retries or a fresh series of local tests.
- The research is sufficient for the current practical capability, not an exhaustive proof of all Safari behavior. The source explanations below are upstream WebKit, not a reverse-engineered trace of the installed Safari binary.

### Current user flow

On YouTube, collect up to four videos via the movable ▦ launcher, Current, Browse or Link. Watch navigates the **same tab** to example.com with a marked URL fragment containing video IDs. The workspace creates official YouTube embeds; ordinary visits to example.com remain unaffected. Use the external play/pause, seek and speaker controls to access the validated behavior. Native controls are still available but may bypass the script's audio policy. Return to YouTube transfers the edited queue back. Safari Userscripts must be permitted on both origins.

Report is always accessible and copies already-collected diagnostic evidence. Self Test in ⋯ is an explicit live integration test on the selected videos; it changes playback positions and leaves them paused. Local media lab is the old full experiment suite, retained for browser research rather than normal use. No extra recording switch, Check streams button, service, API key, or microphone access is needed.

## Update: v0.2.13 — real independent-audio success and ambient comparison

After the v0.2.12 integration validation, the user confirmed hearing both actual YouTube videos concurrently with independent audio selected. Treat this as a successful ordinary-use observation, not merely a speculative capability. No fresh diagnostic export accompanied that confirmation. Earlier v0.2.4 report (2026-12-15 04:40:14 UTC filename) already contains four consecutive samples with two unmuted players advancing: at 57569, 58572, 59576, 60624 ms, slot 1 times 32.370, 33.374, 34.377, 35.425 s and slot 3 times 17.470, 18.473, 19.477, 20.522 s. Parent ambient was requested/read back in that report. Thus simultaneous unmuted progression is documented, and the later user observation confirms actual audible output in ordinary use. Reliability across transport transitions, more players and categories remains open.

**Source-derived ordering hypothesis:** WebKit MediaSessionManagerInterface::startSessionAdmission sets the newly admitted session current (line 547 in inspected blob 5d8f94d01bfa2cedbfed5ae45d64060ffdcc07dd); enforceConcurrentPlaybackRestriction returns if the session is not current (638) and considers incompatible peers already Playing (648–656). PlatformMediaSession::canProduceAudioChanged invokes enforcement when an element changes media type while Playing. Therefore an ordering consistent with upstream code is start A muted, start B muted, unmute B while A is still silent, then unmute A while it is not current. In contrast, resuming a previously audible player can make it current again and cause enforcement when restoring audio. This is a plausible mechanism, not a verified trace of the installed Safari build or a guarantee that unmute never changes current session elsewhere. No ambient-category condition appears in this specific enforcement predicate; other activation/OS paths may still depend on category. Earlier claims that concurrent audible video is universally forbidden were overly broad.

**Ambient necessity is not established.** All successful reports to date that recorded a page category had ambient requested. The frame getter is permission-masked. Moreover Pocket's configureAudioSession can independently set ambient when its non-chat client audio is armed (audioEligible/startAwake), so disabling Multiview's request is not necessarily setting the page to auto. The relevant variable is observed page category, not the label of a toggle.

v0.2.13 keeps v0.2.12 production transport, default audio policy and ambient default unchanged. The menu no longer labels independent audio experimental, but this is not a guarantee of every transition. Self Test uses the current audio policy: single focus runs the existing nine cases; independent mode records an already-playing unmuted set before touching it, compares requested and observed ambient vs auto on the same ready embeds, records top-level media activity, category-change continuity, pauses and starts muted in slot order, unmutes in reverse order (last admitted first), then measures independent pause, silent resume/restoration, and seek. Clock windows include category readbacks and mute state. A mismatched category is blocked rather than forcing an override belonging to Pocket or another script. Original category request and audio policy are restored at cleanup; players left paused. This is a bounded targeted comparison of existing players, not a clean fresh-navigation experiment or physical speaker measurement. A successful auto trial would establish that requesting ambient is not necessary for the tested sequence on those players, not that all OS category effects are absent. A failed auto trial alone would not establish necessity without comparing equivalent successful ambient trials and history. Source syntax verified; device run pending.

## v0.2.13 device result — ambient ablation and seek-specific failure

Device report 2026-12-15 05:54:12.946–05:54:39.343 UTC (26.397 s), original SHA-256 b1c09f51a802b9ab201b1ddf7ad016740e1989f42a5cfeba9ff109967d4771e4. Both aggregate cases were labeled fail, but stage-level interpretation is much more useful:

| Stage | Ambient | Auto |
|---|---|---|
| Muted concurrent start (A/B clock displacement in seconds) | 1.205 / 1.110 | 1.203 / 1.203 |
| Reverse unmute (B then A), both advancing | 3.003 / 3.003 | 3.003 / 3.004 |
| Pause B, A continues | 1.204 / 0 | 1.204 / 0 |
| Silent resume B then restore both unmuted | 3.003 / 3.003 | 3.003 / 3.003 |
| Direct audible seek B, both should continue | 0 / 1.023 (A paused) | 0 / 1.110 (A paused) |

The same two iframe identities/generation tokens, mute/volume/rate settings, admission order (A then B), reverse unmute order, production transport, and observation procedure were used in both cases. Page AudioSession readback matched the intended category at start, end, and both ends of all five windows. No top-level DOM audio/video elements were enumerated in either condition. The auto case really relinquished Multiview's ambient ownership. Both unmuted videos had volume 100. Cleanup restored original ambient request and mute preferences; final report showed both paused. This is an informative within-session matched comparison, not a fully counterbalanced randomized experiment: ambient was first, auto second, different video positions/buffer states, and previously established authorization/category effects may carry over. No physical speaker waveform measurement or exhaustive search for other scripts' audio nodes. A fresh session that never requests ambient was not tested.

**Decision:** ambient is unnecessary for the tested concurrent start and resume sequence on these already-initialized players, and did not protect against seek interference. It is reasonable to leave ambient off for this workflow; do not assert a universal category-independent guarantee for cold startup, background or other apps. No evidence warrants warm-output or mixer reinvestigation. Default setting unchanged pending an explicit product decision.

**New discriminating evidence:** seeking alone can reproduce the peer pause in long real YouTube videos; the four-second fixture loop is not necessary. Under ambient, B seekTo command at 24037 ms, B native seeking at 24049, B seeked and A native pause observed at 24381, A API paused at 24395, B resumed at 24462. Under auto, B seekTo at 36969, B native seeking at 36981, B seeked and A native pause observed at 37345, A API paused at 37351, B resumed at 37383. Both pauses happened approximately 0.35–0.38 s after the seek command, no script pause request for A during that transaction. This is compatible with re-admission following seek/buffering; exact installed WebKit internal callback chain remains unobserved. The production seek transaction reported confirmed for B despite A's pause, because it only checks the target. The integration test caught the cross-player failure. Distinguish successful target seek from successful independent seek.

**Next intervention if sought:** compare direct audible seek (known failing control) against mute target, confirm mute, seek once, confirm target clock advancement with all initially moving peers still advancing, restore target audio once, verify both unmuted clocks. Hold observed category at auto, same ready players/generations, positive precondition both moving unmuted, equivalent seek lengths and buffered positions if feasible, counterbalance direct and silent seek order and restore the same precondition per trial. Include single-audible or muted-target seek as a positive control (already validated live in v0.2.12). Classify a missing precondition as blocked, not failed. Do not silently restart a peer or add retries. A successful target seek with a stopped peer must not count as independent seek. No production seek change or additional test made during this report interpretation.

## v0.2.14 — final matched seek intervention

The remaining practical within-workspace defect is the peer pause caused by seeking an audible player while another audible player advances. No need to repeat ambient comparison or local-media tests. In independent audio mode, Self Test now runs a matched seek experiment under verified page readback auto (temporarily relinquishes Multiview's owned ambient override; does not force another owner's setting). One-at-a-time mode retains its existing nine-stage integration test.

Design: same ready iframe generations, fixed paused anchor per slot, same target B and destination (anchor +15 seconds), same muted admission order and reverse unmute order. Each trial independently reestablishes anchored state and checks moving clocks, expected mute states, positive volumes, unchanged playback rates, and category. Five trials: muted-target seek positive control, direct, silent, silent, direct (ABBA). The positive control also primes the destination; if blocked or failed, the dependent comparisons are skipped. The two direct controls should reproduce a peer pause; the two candidates should preserve all moving peers and restore the intended audio states. Missing preconditions, category drift, or truncated intervention evidence are not successes. Compare actual target displacement, peer pause events, native frame event timing, command dispatch and completion. All results go into the existing Report. Same initial positions within tolerance do not guarantee identical buffer state, network history, prior authorization, media-session currentness or cold-start category effects; this is a matched practical experiment, not a claim of perfect confound elimination.

The exact candidate is implemented in transportAction's optional silentSeek branch: mute target, wait for acknowledgment, issue one seek, require two advancing destination-playing observations and progressing peers, restore target audio once, confirm target and peer advancement after restoration. No restart or retry. This option is **only** invoked by the candidate Self Test; ordinary seek controls remain unchanged. A future minimal production fix can enable the same branch only when an audible target is playing alongside an audible moving peer in independent mode, if device results support it. Existing single-focus and already-muted seeks should stay direct. The committed script parsed; extracted control-logic harness confirmed existing direct path unchanged, candidate order and acknowledgment, peer interruption before restore, peer interruption on restore, and cancellation before dispatch. These are mocked API timing tests, not browser proof. Device validation pending.

## New observation: ambient may matter across pages (user report, same investigation)

User reported hearing two concurrent Multiview YouTube videos plus a third playing on the normal YouTube site. This is a new cross-page concurrency capability, not equivalent to the earlier within-workspace category comparison. No new diagnostic packet establishes the exact tab/process topology, category at observation, duration, or whether ambient was necessary.

Upstream source gives a concrete mechanism: [RemoteAudioSessionProxyManager.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/GPUProcess/media/RemoteAudioSessionProxyManager.cpp#L52), categoryCanMixWithOthers returns true specifically for AmbientSound. At lines 256–285, an ambient proxy requesting activation while a session is already active mixes with active proxies; on iOS a nonambient proxy requesting activation skips itself, inactive proxies, and already-active proxies whose category can mix, and interrupts incompatible others. This is cross-WebContent-process audio-session arbitration, distinct from MediaSessionManagerInterface's per-media-session current-session admission. The same manager's updateCategory aggregates proxy categories (MediaPlayback has priority over AmbientSound); page-level JS type is not a direct measurement of the final native aggregate. The observation is consistent with ambient protecting Multiview from interruption when a separate YouTube web process activates, but actual process allocation and installed-build behavior remain unverified. Do not claim it guarantees all cross-tab/background or cross-app playback.

**Engineering decision:** retain Ambient as an available option and keep its existing default; do not remove it merely because both within-grid seek controls failed and both start/resume paths passed under auto. The focused seek test temporarily uses auto only to isolate the within-grid intervention, then restores the prior request. Cross-page ambient necessity is a distinct hypothesis; investigate only if it becomes consequential, using equivalent already-playing pages, category readback, page visibility and clock evidence with a controlled third-page activation. Do not add extra media loops, permissions or cross-tab automation merely to prove an already useful observed behavior.

## Follow-up: ambient-dependent cross-page mixing confirmed by user

The user subsequently confirmed that the observed simultaneous audio from two Multiview players and a third normal YouTube page depends on ambient mode. This is a direct user-reported confirmation, not a newly captured matched diagnostic report; the precise comparison procedure, process topology, and sustained duration were not supplied. It strengthens the cross-process interpretation above and justifies keeping ambient enabled by default. Do not conflate this with the already-demonstrated ambient-independent within-grid start/resume.

**New possibility landscape: multi-window Multiview.** iPad multitasking permits multiple Safari windows, and the user proposed two four-player workspaces (4+4), with window-local and/or global transport. Eight simultaneous streams and eight audible sources are capacity hypotheses, not verified capabilities. Resource limits, browser process allocation, background suspension, playback authorization and provider buffering remain independent constraints. No need to expand the player limit per workspace to investigate this.

Potential minimal implementation, if requested:
- Keep each existing grid an autonomous player group. Both marked example.com workspaces share an origin, so BroadcastChannel can coordinate live windows without a server; use a runtime instance ID, not the shared saved queue or URL, as the group identity.
- Reuse Pocket's heartbeat/worker identity, freshness and acknowledgement ideas (Pocket.user.js, v0.7.75, around lines 1378–1658 and 2498–2616). A missing heartbeat means unknown/stale, not paused or closed. Safari may suspend timers in hidden tabs. Do not promise remote playback from a suspended or gesture-blocked window.
- Start with global pause and per-window observed playing/ready counts. Preserve the actual previously-playing set for optional global resume; never play previously paused videos or override local audio preferences. Send one expiring command per live window, acknowledge per-player results; no retries or stale command replay. Remote play is not equivalent to a genuine user gesture. Use existing bounded transport where appropriate rather than dispatching simultaneous audible play calls.
- Existing workspace queues are written to shared localStorage KEY but also encoded in the current URL fragment by persist(). Preserve per-window queue identity; shared last-saved queue is a default, not a live synchronization contract. Do not synchronize video selections accidentally. Reports are already per-tab sessionStorage; a later aggregate report should retain runtime IDs, visibility, command IDs and observation timestamps.
- A regular YouTube top-level page is a different origin; a same-origin BroadcastChannel cannot coordinate it. Cross-origin bridging is not needed for two workspace windows and should not be added speculatively.

Standing decision: finish v0.2.14's matched seek comparison before introducing a new coordination subsystem. The 4+4 possibility is worth preserving, not a reason to disturb the working local transport or add features before their use is clear. No runtime changes made for this observation.

## 1. Causal model: distinguish the layers

| Layer | Actual responsibility | Consequence for engineering |
|---|---|---|
| Gesture and intent | Pointer handling, user activation, native player vs external controls | A scrub or speaker action must not accidentally toggle transport. |
| Element playback authorization | Whether a particular media element may begin or continue playback; depends on gesture and history | A newly created element may play muted but pause when unmuted outside a qualifying gesture. |
| Concurrent playback admission | WebKit's per-media-session restriction, classification, current session and admission ordering | An audible video's play/resume or capability transition may pause other incompatible sessions. |
| Media pipeline | Decode, MSE/ManagedMediaSource, clocks, buffering, sample routing | A moving video clock does not establish audible output or available decoded samples. |
| OS audio session | Ambient/playback category, activation and interruption | A mixable category or warm audio output does not reserve a video admission right. |

These layers interact but are not interchangeable. The central invariant is **video transport ≠ audible output ≠ audio mixer lifetime ≠ playback authorization/admission**. In particular, pausing need not close the media resource for a later play to trigger another admission check.

### Why initial playback could work but later resume anticoupled

The original observation was simultaneous playback after refresh, followed by one stream pausing when another was resumed. Early v0.2.4 reports captured competing pauses without intervening script pause commands, including near-simultaneous pauses of audible players; muted control behaved differently. This argues against a universal decoder-count limitation or a script explicitly pausing peers.

Upstream WebKit handles playback admission asynchronously and reevaluates restrictions when a playing element's ability to produce audio changes. Before metadata is known, presentation type may be used; audio-track discovery can change classification. Current upstream enforcement also depends on whether the session remains current and whether peers reached Playing. Thus history and ordering can matter. The exact initial concurrency path on the user's installed build was **not** isolated. The August 2026 WebKit [commit da06d39](https://github.com/WebKit/WebKit/commit/da06d39f11c38563a494e6a66e34a1964612a7aa) is relevant evidence of admission-state bugs, not proof that this particular commit is in Safari 26.5.

### Source map (inspect these functions, not search results alone)

The following upstream files were reread when compiling this record. Blob IDs identify the inspected contents; line numbers may drift on main. The source is not necessarily the identical revision compiled into the device's Safari.

| Source and function | Inspected lines / blob ID | Meaning |
|---|---|---|
| [HTMLMediaElement.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/HTMLMediaElement.cpp#L9872), mediaType(), presentationType(), computeCanProduceAudio() | 9872, 9910 / 5f658f7b78c728b11e8c82011b9535526f0930e2 | Once metadata is available, video with audio capability becomes VideoAudio; silent video is Video; audio-only is Audio. Zero volume and mute are significant, subject to other conditions and platform branches. Presentation type before metadata uses the video tag and mute state. |
| [HTMLMediaElement.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/HTMLMediaElement.cpp#L5145), setMutedInternal() | 5145 / same blob | Mute-state changes during a qualifying media gesture can remove behavior restrictions. Do not infer that arbitrary asynchronous unmute is authorized. |
| [MediaElementSession.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/MediaElementSession.cpp#L465), playbackStateChangePermitted() | 465 / 849c6352c8d801b0a5063a4254cdd176bbd793d7 | Element state, page consent, gestures, visibility and other restrictions can deny playback separately from concurrency. |
| [MediaSessionManagerIOS.mm](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/audio/ios/MediaSessionManagerIOS.mm#L91) | 91 / f4d88567b66fa92e1afe85b437c52ed8a12443da | Adds ConcurrentPlaybackNotPermitted for VideoAudio, along with background/lock restrictions. |
| [MediaSessionManagerInterface.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/audio/MediaSessionManagerInterface.cpp#L501), sessionWillBeginPlayback(), enforceConcurrentPlaybackRestriction(), sessionCanProduceAudioChangedWhilePlaying() | 501, 628, 663 / 5d8f94d01bfa2cedbfed5ae45d64060ffdcc07dd | Serialized admission, exclusivity only for the current session, checks compatible peer sessions and enforces on an audio-capability transition. Not a simple unconditional "pause everything" rule. |
| [PlatformMediaSession.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/audio/PlatformMediaSession.cpp#L418), canProduceAudioChanged(), canPlayConcurrently() | 418, 456 / 0a123794056ea987f06f81b8531a20292e47651d | Explicitly revisits restrictions when Video becomes VideoAudio after track discovery. Allows certain different media types where one is not playing audio; otherwise group and MediaStream-source conditions matter. |
| [DOMAudioSession.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/Modules/audiosession/DOMAudioSession.cpp#L87), setType(), typeForDocument(), currentState() | 87, 124, 149+ / 13234cbb5c3308ec512a5611554efd735e7cb190 | Setter returns without applying when microphone PermissionsPolicy denies; getter returns Auto in that case. Session belongs to the page, not simply to each document/process. Cross-site synchronization is a distinct issue. |

### Why Pocket's trick did not transfer

[Pocket.user.js](../Pocket.user.js) v0.7.75, configureAudioSession(), audioSessionInfo(), observeAudioSession() and keep-awake functions: requests ambient, remembers and restores its own override, and actually plays a low-amplitude 17-second looping WAV. Its audio-only keep-awake mechanism does not face the same VideoAudio admission constraint as multiple audible video elements. Pocket also manages audio-session conflicts during dictation. Multiview initially only requested ambient; tests later added one and four real persistent WAV outputs. They advanced together before audible video admission interrupted them. Keeping outputs warm was therefore not sufficient and may itself be interrupted.

Do not equate the frame readback with an OS category measurement. In actual YouTube frames, requested ambient returned effective auto / ambient not accepted, while the top document reported ambient. The current WebKit getter deliberately masks the value without microphone policy, and the setter is gated. **This establishes failed direct frame configuration, not proof that the effective native category differs from the parent.** The page-scoped synchronization work is relevant ([commit 318776](https://commits.webkit.org/318776@main), [cross-frame regression coverage](https://commits.webkit.org/319230@main), [bug 322497](https://bugs.webkit.org/show_bug.cgi?id=322497)). Do not grant a third-party iframe microphone permissions just to change/read the category. The successful live run retained parent ambient and rejected frame-local setting; parent ambient necessity was not isolated.

## 2. Implementation choices and their reasons

The production control flow is deliberately small and uses the supported [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference), not simulated native gestures, decrypted samples or direct stream extraction.

| Current source location (v0.2.12) | Behavior to preserve |
|---|---|
| Metadata, frame branch, workspace-marker and handoff | YouTube is collector, example.com independent-origin workspace. Only marked URLs activate workspace. DOM creation rather than TrustedHTML; no CSP bypass. |
| load(), destroy(), validOperation() | Each player has a slot, video identity and generation token; stale async completions must not act on replacements. Every player initializes muted. |
| audio(), renderAudio(), finishAudio() | Speaker reflects observed mute state, not just intent. Default single-audible-focus policy: request mute on other ready audible/unknown players, observe acknowledgements, then unmute target. Mute-off affects target only. No transport commands from audio handoff. |
| transportAction(), finishTransport(), waitObserved() | Commands are asynchronous. Request, wait for observed result, emit explicit outcome. Bounded waits, no replay loop. Distinguish state from clock movement. |
| createTransport(), renderTransport(), paintSeek() | External controls isolate gestures from iframe's native surface. Pointer capture, touch-action none, coordinate-based clamping, local preview while dragging, exactly one seek on release, no seek on cancellation. Keyboard path supported. Playback polling must not overwrite drag preview. |
| configureSession(), configureFrameSession(), frame branch | Request ambient and preserve prior owned override. Probe is scoped to direct YouTube embeds belonging to example.com; exact source window, origin, video identity and version validation. Frame configuration is optional and can fail. No frame-side native transport interception. |
| observePlayback(), trace(), checkpoint(), buildReport() | Instrumentation-first: automatic evidence, bounded journal, no human diagnostic workflow. |
| runGridTest(), runMediaTest() | Real integration versus controlled local media research. The former is default. |

### Verified resume transaction

For explicit custom Play on a previously unmuted target with ready peers in playing/buffering states:

1. Capture target identity and peer snapshot. In single-focus mode, competing unmuted sources also need muting; independent mode leaves their mute states untouched.
2. Mute target and any required competing source; wait for actual isMuted acknowledgement (100 ms polls, ordinarily up to 1800 ms).
3. Dispatch playVideo **once**. Wait for state Playing and more than 0.15 s target clock advancement, measured from the first playing observation rather than an old seek position (4500 ms limit).
4. If a previously moving peer stopped, record peer-interrupted-before-restore; do not restart it.
5. Request target unMute once. Wait for mute readback (1800 ms), then observe 650 ms later. Verify target unmuted, playing, clock advanced, no known peer lost; separately record peer clock deltas.
6. Settle and clear the operation. If confirmation fails, show status and preserve evidence; no automatic repeated restore, peer restart, or hidden recovery.

The normal seek path does not acquire audio focus or issue transport commands beyond seekTo; seek completion has its own bounded timeout (6500 ms). Pause is a direct pauseVideo; a lone target uses direct play unless audio handoff is needed. These are the actual code semantics, not claims of atomic browser operations. Peer-progress telemetry is richer than the production success predicate: current resume confirmation checks peer state but does not require every peer's clock to advance; the live test does check clocks. This is a possible future improvement if real stalls warrant it.

## 3. Evidence ledger — what the experiments actually established

All five self-test reports were re-opened for this record. Dates are UTC, not local date labels. Report SHA-256 hashes, case results and measured witnesses are in [evidence.json](evidence.json). The device reported Safari 26.5 with desktop-style UA and five touch points; that does not identify an exact OS build. Case totals are the test's own classifications, not an independent guarantee of correctness.

| Version / UTC start | Pass / fail / blocked | Key inference and limitation |
|---|---|---|
| 0.2.8 / 05:01:49 | 3 / 5 / 2 | Four muted native videos passed; ordinary audible, ambient-only, one warm and four warm outputs failed. Muted-start then unmute and split media passed. Mixer had initial signal, later zero; MSE audible play rejected with NotAllowedError. |
| 0.2.9 / 05:06:46 | 3 / 9 / 1 | Baseline reproduced. Two resume trials reused media after Web Audio routing, so their negative result is confounded. Fresh sustained mixer and muted-first MSE gave negative results. |
| 0.2.10 / 05:15:24 | 3 / 7 / 6 | Five dedicated native trials started muted, but failed initial unmute authorization before pause/resume; blocked, not a falsification of the strategies. |
| 0.2.11 / 05:21:32 | 4 / 11 / 1 | Mute-state transitions during initiating gesture enabled all five trials to reach interventions. 15/15 independent pauses and 15/15 silent resumes. All four dual-audio strategies failed at later restoration/seek; single focus passed all cycles. |
| 0.2.12 / 05:27:54 | 9 / 0 / 0 | Real YouTube embeds, two long videos, nine production operations passed in 15.086 s. This supersedes speculative local extrapolation for single-focus use. |

### Successful live test: clock evidence

Values are net media clock advancement in seconds over each approximately 1.2 s observation window **after** the operation (not total time spent executing the command). A paused result also required state 2 and nearly stationary time; actual audio waveform or speaker output was not measured.

| Stage | A delta | B delta | Unmuted source | Result |
|---|---:|---:|---|---|
| Muted concurrent start | 1.009 | 0.891 | none | pass |
| Listen A | 1.204 | 1.203 | A | pass |
| Pause muted B | 1.203 | 0 | A | pass |
| Resume muted B | 1.206 | 1.204 | A | pass |
| Seek muted B | 1.171 | 1.110 | A | pass |
| Switch audio focus to B | 1.204 | 1.201 | B | pass |
| Pause audible B | 1.201 | 0 | B (paused) | pass |
| Resume audible B via silent admission | 1.254 | 1.205 | B | pass |
| Seek audible B | 1.148 | 1.112 | B | pass |

Critical operation #7: B mute request at report-relative 16303 ms; play at 16408; silent-admitted and unMute at 16719; restoration observed at 17477. No lost peers. A clock advanced 10.219 → 10.928 s during restoration and B advanced. Subsequent observation confirmed the clocks in the table. Final report showed both paused, muted, no pending operations. Each frame still rejected direct ambient setting.

This validates one real-player workflow with one audible focus. It does not prove the workaround was necessary for every successful operation, that native gestures behave, or that simultaneous unmuted videos are stable.

### Negative paths and alternatives — do not rediscover blindly

| Proposed mechanism | Observation | Decision |
|---|---|---|
| Ambient category alone | Failed local audible concurrency repeatedly | Keep as reversible existing setting; not the primary solution. |
| 1 or 4 warm Pocket WAVs | Initially play; audible video startup interrupts warm streams and peers | Deprioritize. Warm outputs are not reserved VideoAudio rights. |
| Start muted, then unmute | Native clocks can advance simultaneously under appropriate history | Useful admission principle; not a durable dual-audio guarantee. |
| Mute after pause, zero-volume after pause, mute before pause, mute all before pause | 3/3 silent resumes each; 2/3 restorations; first seek failed and second passed; third never reached | Cannot claim reliable dual audio; single focus is demonstrated. |
| Separate audio-only elements and muted video elements | Passed local concurrency; observed B audio/video skew about 1.056 s after resume | Real architectural precedent, but independent transport requires synchronization and accessible media sources. [WebKit bug 162366 comment 44](https://bugs.webkit.org/show_bug.cgi?id=162366#c44) confirms this separation is by design, with synchronization tradeoff. |
| Persistent Web Audio mixer and downstream gain | Some native-muted input RMS about 0.0089, later zero; in fresh sustained trial 8/51 nonzero observations per input; gain gate and context clock worked, sustained input did not | Deprioritize for current YouTube design. Gain control does not imply continuous usable audio. |
| MSE/ManagedMediaSource routed into Web Audio | First run autoplay blocked; later muted clock advanced with zero RMS. Unmute paused playback, muted restart still zero RMS | No working sample path demonstrated on tested backend. [WebKit bug 266922](https://bugs.webkit.org/show_bug.cgi?id=266922) corroborates a relevant issue, not universal proof. |
| Frame-local ambient override | Direct requests rejected by policy-gated API; live test passed anyway | Do not expand microphone permissions or assume readback exposes effective category. |

A persistent mixer is still a valid architecture for media we own/control, with supported source routing, per-source gain and one warm output. The [Web Audio spec](https://webaudio.github.io/web-audio-api/#MediaElementAudioSourceNode) reroutes the media element's audio through the graph; disconnecting nodes is **not** a return to native output. See [MediaPlayerPrivateAVFoundationObjC.mm](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/graphics/avfoundation/objc/MediaPlayerPrivateAVFoundationObjC.mm) and [AudioSourceProviderAVFObjC.mm](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/graphics/avfoundation/AudioSourceProviderAVFObjC.mm) for the volume vs mute implementation asymmetry. Do not infer MSE behavior from conventional AVPlayer alone. The official YouTube iframe API does not expose decoded audio or transferable tracks; a valid local mixer is not a demonstrated YouTube mixer.

### Experimental mistakes we must not repeat

- Reused native elements after createMediaElementSource()/disconnect: subsequent native tests no longer tested ordinary native output. Dedicated elements per trial; isolated focused suite used no AudioContext.
- Created elements after the initiating gesture, then interpreted unmute-induced pauses as failed resume strategies. Gesture-time mute-state transitions in v0.2.11 allowed the trials to reach their intended interventions. This supports element-specific authorization; no synthetic click substitutes for user activation.
- Sampled RMS once at the end of a window. Sustained experiment samples every 100 ms across loops, with an explicit 80% active-window nonzero threshold. Even RMS evidence measures the analyser, not physical output.
- Four-second looping fixture was too short for cleanly identifying seek versus natural loop effects. All four dual-audio failures in the first seek window coincided with B crossing the loop (3.934–3.964 s → 0.338–0.356 s). Third restoration failures also crossed the loop (3.801–3.825 s → 0.500–0.523 s). **Loop-triggered re-admission is a strong correlation, not isolated causation.** For a future experiment, use a long non-looping fixture and deliberate loop-boundary controls with equivalent authorization.
- Autoplay rejection is a blocker, not evidence of unsupported decoding or an ineffective mechanism. Check that necessary preconditions happened before interpreting fail/pass.
- Do not require sessionStorage history to select a focused test. A lost baseline caused unnecessary repetitions in v0.2.9. Default now tests the real system; full local lab is explicitly optional.

## 4. Diagnostics, troubleshooting and maintenance workflow

Report is the only export action. Schema ai_pill_os.multiview_report.v1; selfTest schema multiview.media-self-test.v1. Observations are collected during ordinary use without extra human actions. Data includes version/run ID, page origin, UA, visibility/lifecycle, player identity and token, mute/volume/rate/time/state/buffer, request vs dispatched commands, observed result, frame native events/gesture target if available, frame and parent session readbacks, geometry, sample gaps/stalls and recent clock displacement. The journal retains 120 events, 45 recent foreground samples, representative events and two prior same-origin same-tab runs. During active tests stage evidence is collected separately and checkpointed. sessionStorage does not bridge origins or guarantee retention after tab close. Missing frame evidence is unknown, not evidence of absence. No automatic upload. Raw reports include video IDs and browser context; review before sharing.

When diagnosing, match events by slot/token/video identity and timestamp, not only the last command. The v0.2.12 trace object spreads detail after its event name, so detail.kind can overwrite the outer kind for transport events (e.g. self-test); also inspect operation number, method, outcome, and command journal. This is a known diagnostic improvement opportunity, not a playback change.

| Symptom | First evidence to inspect | Next action if necessary |
|---|---|---|
| Launcher absent or no embed | Startup/version, Console journal, CSP/Trusted Types, exact URL/match permissions, API readiness | Preserve DOM-only creation and independent-origin workspace. Do not debug audio until embeds work. |
| Native tap/seek accidentally pauses | frame.gesture.*, frame.media.pause, command requests, target classification, control geometry | Use external controls; native cross-origin gestures are not governed by the parent. Historical [WebKit bug 237750](https://bugs.webkit.org/show_bug.cgi?id=237750) was fixed and is not proof of today's cause. |
| Peer pauses during audio/play | Before/after snapshots, mute acknowledgements, admission and restoration, peer clocks, native pause events | Determine which operation occurred and whether one or multiple sources were unmuted. Do not add auto-resume loops. |
| Both states say playing but no motion | Timelines, buffering, clock-stall inference, sample gaps/visibility | Check real advancement and buffering; state alone is insufficient. |
| Speaker icon disagrees | API mute and frame native mute readbacks, pending audio outcome | Distinguish desired focus from observed state. Unknown should not claim success. |
| AudioSession discrepancies | Parent readback and frame configuration result | Read permission semantics; do not infer OS category from a masked getter. |
| Tests blocked | Per-case preconditions, promise errors, activation, readiness, current identity | Fix experimental design or isolate a real scenario, not repeat identical test. |

Use [Self Test](../YouTube-Multiview.user.js) only when it provides information needed for a change. With at least two ready embeds, it runs the nine-stage workflow above using actual production transactions; dependent stages stop when prerequisites fail. It temporarily uses single-focus, changes playback positions, requests pause at cleanup, restores initial mute preferences if pause confirmed, and restores the prior policy. It neither automatically resumes nor retries. Live test does not test physical pointer dragging, actual speaker samples, background behavior, or mixed audio; it uses the API path. Local media lab (16 cases, two embedded authored H.264/AAC fixtures, generated WAVs) remains available when a browser-level hypothesis really requires isolation. Do not run both by default.

### Acceptance and stopping conditions for changes

- Preserve the pinned known-working release. Review actual changes rather than rewriting the subsystem because a new chat lacks context.
- Design for the actual recurring use: clear 44px touch targets, 20px centered glyphs, stable geometry, contextual controls; recognizable icons, state toggles and meaningful accents. Do not add a control for a measurement that can be collected automatically.
- Preserve mute-before-unmute acknowledgement, explicit pause/resume independence, drag preview/one commit, generation-safe cancellation, bounded operations and visible failure. Do not force mute on every state event or silently retry play.
- Maintain tested single-focus behavior separately from experimental multi-audio. Only expand scope when the user wants the capability and evidence justifies the intervention.
- Syntax checks and mock acknowledgements are useful for local control logic, not proof of Safari runtime behavior. For transport changes, evaluate real player evidence; for UI-only changes, use representative touch/layout evidence. Prefer ordinary use and passive Report over needless manual experiments.
- If someone wants four *real* embeds: use four selected ready videos and the same live integration test; record resource pressure, buffering and geometry. If someone wants simultaneous audible streams: isolate long non-looping, equally gesture-authorized sources; compare actual native events and sufficient-duration clock windows, then actual YouTube if supported; retain a reliable single-focus fallback. Do not promise or infer a new capability from the existing 9/9 result.
- If only new features unrelated to media are being added, no reason to reopen the audio investigation.

## 5. Borrowed implementations and historical integration

- [PodQuad](https://github.com/DavidFliesen/podquad): original four-player official iframe API reference, independent implementation.
- [Plyr YouTube adapter](https://github.com/sampotts/plyr/blob/master/src/js/plugins/youtube.js) and [listeners](https://github.com/sampotts/plyr/blob/master/src/js/listeners.js): explicit click-to-play distinction, history of seek/touch/mute problems.
- [RangeTouch](https://github.com/sampotts/rangetouch/blob/master/src/js/rangetouch.js): coordinate-to-slider mapping; [NovaPlay](https://github.com/PrasathMK/NovaPlay/blob/main/js/app.js): pointer capture and local preview before commit.
- [Vidstack YouTube provider](https://github.com/vidstack/player/blob/main/packages/vidstack/src/providers/youtube/provider.ts): request versus observed completion; [Mux media-elements](https://github.com/muxinc/media-elements/tree/main/packages/youtube-video-element), [Media Chrome](https://github.com/muxinc/media-chrome), [Video.js](https://github.com/videojs/video.js): candidate mature media abstractions, not dependencies of this script. Do not import a large framework solely because it offers a player UI.
- [WebKit concurrency repro](https://github.com/mstyura/webkit-issues/tree/main/audible-video-concurrent-playback): independent reproduction for research. [WebKit concurrency regression test](https://github.com/WebKit/WebKit/blob/main/LayoutTests/media/video-multiple-concurrent-playback.html).
- [Pocket](../Pocket.user.js), [AI Pill](../AI_Pill.user.js), [Neural Coactivation](../Neural_Coactivation.user.js): touch layout, compact UX, versioned reports, bounded automatic instrumentation, copy/fallback and self-test cleanup. [YouTube REA](https://github.com/JadanPoll/FKEN.REA_CaseStudies/blob/main/Software/YouTube/investigation.json): timeline and diagnostic reasoning, not proof of native touch mechanics.

Development history: v0.1.2 failed TrustedHTML during startup, v0.1.3 rendered DOM-only but in-origin embeds showed 152-4 and API TrustedScriptURL rejection; independent-origin ViewGrid demonstration supported the example.com relocation (v0.2.0). v0.2.1–2 corrected UI geometry, v0.2.3 added ambient request, v0.2.4–5 introduced passive reports and removed manual Check streams, v0.2.6–7 external transport/pointer capture and acknowledged operations, v0.2.8–11 controlled experiments and bounded silent admission, v0.2.12 real integration. The standalone [index.html](index.html) is optional historical work, not the current installed userscript workspace.

**Standing engineering decision:** v0.2.12 is the verified baseline for independent transport with single audible focus. The goal is to make this tool useful over time, not to keep researching a browser restriction after a practical solution is established. Reopen a question only when new evidence or a requested capability makes it consequential.
