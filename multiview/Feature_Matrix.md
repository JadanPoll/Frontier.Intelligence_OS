# Multiview — feature and interaction matrix (v0.2.44)

## Product rule
Use established editor/player interactions before inventing new ones. This is an attention canvas, not a general drawing editor. The normal interface should be understandable in a live demo without narration, remain useful after a month, and be recoverable after a year away. Direct manipulation for spatial changes; recognizable icons and state accents for frequent actions; contextual menus for infrequent properties. No duplicate controls without a distinct benefit.

## Reference implementations actually consulted

| Source | Relevant working pattern | Adoption |
|---|---|---|
| [Plyr listeners](https://github.com/sampotts/plyr/blob/master/src/js/listeners.js) (blob 8bdaab8722fef219beb65bdd8f423d31ef1cea98) | Seek input updates currentTime, volume input updates media volume; change remembers settled volume | Live scrub and live volume; don't copy single-player pause/resume into simultaneous playback |
| [YouTube IFrame API seekTo](https://developers.google.com/youtube/iframe_api_reference#seekTo) | Buffered preview with allowSeekAhead=false, network seek with true | Bounded previews, dwell fetch and final seek |
| [tldraw EmbedShapeUtil](https://github.com/tldraw/tldraw/blob/main/packages/tldraw/src/lib/shapes/embed/EmbedShapeUtil.tsx) (blob ae01cbb64ed56abcd3206f17b55c363b415b54ef) | Embedded pointer interaction only when deliberately editing | Lock iframe input by default; explicit native interaction |
| [Moveable Resizable](https://github.com/daybrush/moveable/blob/master/packages/react-moveable/src/ables/Resizable.ts) (blob 9c8d879259ab4853babd20c84de09cb6f77bb404) | Ratio and fixed opposite direction | Resize in object coordinates, preserve video ratio |
| [Golden Layout stack](https://github.com/golden-layout/golden-layout/blob/master/src/ts/items/stack.ts) (blob e0a16888ae4cf3e8928f609317b6c8a493baaea3) | Popout/reattach | Independent in-page caption objects |
| Pocket / AI Pill / GitHub Pocket | Captured pointer drag, clamped geometry, bounded deduplicated history | Reuse project patterns |

References inform independently implemented behavior; no external editor framework added.

## Inventory and regression contracts

I = inspected/implemented, H = actual handler exercised at mocked API boundary, D = earlier device evidence, U = current device verification outstanding.

| Feature | Everyday access | Important interaction / expected invariant | Evidence |
|---|---|---|---|
| Collector → workspace | Open canvas | Additive, deduplicated merge; never replace existing players; named tab best effort, durable targeted inbox and receipt fallback; existing tab title identifies receiver | H,U |
| Canvas extent and placement | Canvas mode | Fixed toolbar-bounded workspace independent of Text or inspector size/visibility; old positions clamped; new video placement avoids overlap where possible | H,U |
| Per-video repeat | Repeat beside timeline | Persistent independent toggle; one guarded restart per natural observed end; preserve actual mute state; cancel on pause all / replacement; no automatic retry of failed restart | H,U |
| Add, replace, remove video | Plus, history, options | Slot identity and async token guards; stale callbacks cannot alter replacement | I,U |
| Play/pause | Selected transport | Explicit Play restores intended audio after mute-first admission; explicit mute persists by video ID; no peer restart | H,D,U |
| Group play/pause | Global play/pause icon | Icon follows observed playback; pause remembers running IDs; group resume admits players sequentially, respects audio policy, stops on failed admission | I,U |
| Stream capacity | Plus / history | Eight allocated slots, independent stable video/caption object IDs; old 4-slot layout and saved custom migrated; no new iframe for empty slots | H,U |
| Independent audio / single focus | Speaker, global options | Policy independent of selected visual object | I,D,U |
| Ambient session | Global options | Separate OS audio coexistence mechanism | I,D,U |
| Volume | Selected slider | Hear changes during drag; bounded latest-value writes, final readback, preserve explicit mute; no stale writes after replacement | H,U |
| Playback rate | Selected options | Per-video confirmed preference; no auto-dilation | I,U |
| Seek | Timeline, keyboard, caption | Protected seek when concurrent audible peers require it | I,D,U |
| Live scrub | Timeline drag | Immediate thumb feedback; buffered previews, bounded moving fetch (≥220 ms), dwell and final network seek; one mute interval if protected | H,U |
| Cancel scrub / peer interrupted | Pointer cancellation, clear, pause all | No late commit or leaked lock; may remain muted rather than restart peer | H,U |
| Caption acquisition | Text / refresh | Same-origin frame bridge, independent of transport | I,D,U |
| Caption reading | Ordered lanes | Known rows retained; number tap recenters current/nearest known cue and resumes following; drag still reorders/detaches; manual review independent of playback | I,U |
| Caption timestamp | Tap earlier/future row | Accent/center without resetting rows, protected seek only for that video, token guard | I,U |
| Detach/reattach/reorder lane | Drag numbered lane handle | Threshold separates tap from drag; drop on Text to attach/reorder; drop outside to float; same lane DOM/history | I,U |
| Whole pane move/snap/dock | Text header drag / header icon | Canvas snap is an overlay, never reserves layout space; drag frees snapped Text in same gesture; attached lanes travel together, detached lanes unaffected; conventional non-canvas docking retained | H,U |
| Selection | Object tap or number | Last selected object rises; blank canvas and Escape deselect | I,U |
| Native iframe interaction | Explicit video option | Normal tap/drag never activates native playback controls; outside relocks | I,U |
| Move/resize/rotate | Surface/title and handles | No iframe replacement or media command; fixed opposite anchor and aspect | I,U |
| Desktop/iPad controls | Mode icon | Desktop shared toolbar; iPad no reserved toolbar height, 44px local transport and properties, larger touch handles | I,U |
| Video double-tap/click | Video surface | Two short stationary taps toggle selected video through existing protected transport; drag or native mode cannot trigger | I,U |
| Layout presets | Layout picker | Grid, Side by side, Focus + stack; Custom restores previous arrangement, geometry edits become Custom | H,U |
| Opacity/mini/angle reset | iPad local widget / desktop contextual properties | One shared opacity control, inline on iPad; visual properties only; never change audio | I,U |
| Background | Background + conditional × | Local file; clearing only removes image, not geometry | I,U |
| Refresh/reopen | Automatic | Save position per video identity, one-second checkpoint, history fallback, no autoplay | I,U |
| Recent history | History icon | 50 distinct videos, thumbnail and resume position, explicit replacement | I,U |
| Menus | Ellipsis / properties | Overlay, no layout reflow | I,U |
| Diagnostics | Global menu | No default chrome; controls inert in historical lab | I,U |
| Recovery | Escape, object selector, layout picker | Recover overlapped or near-transparent objects; clear selection | I,U |

## Boundary checks performed
- v0.2.44: shared magnetic plan exercised with right and bottom adjacency, perpendicular alignment and an out-of-range no-snap; row insertion exercised 2×2 and 1×4 arrangements. Existing vertical ordering migrates to singleton rows, and Custom saves row composition. No persistent rigid bonds, rotated-edge snapping or automatic equal-size resizing in this iteration. Native single-video playlist loop added to live Self Test; the trial distinguishes admission failure from failure to wrap and advance, and records commands at boundary, peers and audio state. Production loop unchanged. Source syntax passed; device-level snapping, mosaic layout, and actual native-loop behavior not yet measured.
- v0.2.42: screenshot confirms paragraph grouping in v0.2.41. Production group and cursor functions exercised against five raw cues, including overlap and duplicate, yielding four visible parts and cursor sequence 0→1→2→2→3→1 (backward seek); exactly one marker, joined text unchanged. Number-tap handler tested for double tap, separated taps and stale slot token. Syntax passed. Inline fragment seeking and drag/tap arbitration in actual Safari remain unverified.
- v0.2.41: v0.2.40 screenshot revealed short rows despite larger character limit; start-to-start 5s grouping gate was still restrictive. Use measured inter-cue silence or 18s unknown-duration start spacing; target 440 chars, cap 600 for combined rows, span 55s. Reconstructed screenshot-like 8–9s intervals produce one 488-character group from five source cues, with both known and missing duration. Long actual silence still splits, intentional repetitions retained. Live-only tail grouping exercised separately. Report now includes source group row count, mean/median/max characters and mapped cue count. Syntax passed; on-device caption distribution and reading comfort remain unverified.
- v0.2.40: production grouping tested with 16 sentence cues (265/230/116 chars, all 16 cue mappings retained). Default calculation tested with two ready foreground clips, one loading foreground clip, one mini music clip and an empty slot with stale mini geometry: 60% opacity and 40% volume; mini excluded, stale lane cleared. Drop-plan function tested before, between, after and outside with hidden/detached lanes excluded. Actual preview rendering, touch hit testing, media volume application and perceived reading efficiency remain unverified on Safari.
- v0.2.37: inspected remaining docked Text flex row and the `objectExists(-1)` drag gate. Extracted production drag handlers tested for canvas-snapped, free-floating and conventional docked Text; each moved by the gesture delta with attached lane identities unchanged in the fixture. Separate Chromium CSS fixture (not full application) verified unchanged 1164×636 canvas bounds when Text moved, resized, or hid, and when inspector hid. Source syntax passed. Added Text/inspector rect and overlay/snap state to geometry report. Real Safari interaction and full application layout remain unverified.
- v0.2.36: device screenshots show the toolbar scrolling away; source linked the scroll extent to largest-tile × row-count minimum height. Replaced with bounded flex canvas; actual extracted placement code checked with 600/400/240/240px mixed video widths, 1160×610 canvas, stale 450px panel scroll, persisted coordinates and repeated placement (no drift). Loop queue checks cover busy handoff, audible vs muted restart intent, stale slot token, duplicate end, and no repeat after failed loop. Syntax passed. Mocked geometry is not browser layout verification, and loop scheduling does not prove actual YouTube decoding/audio continuity.
- v0.2.34: source syntax parsed; extracted actual merge function checked for duplicate IDs, repeat request, stable existing slot identities and clock values, and capacity overflow. No actual Safari navigation, tab activation or storage event tested. Pocket v0.7.75 source reviewed (GM wrapper, receiver binding, mailbox, openBrowserTab, tab title, heartbeat, wakeTransport). Its content-world GM transport cannot simply be added to the page-world player without testing that boundary. Current transfer uses a marked fragment, same-origin addressed inbox and correlated receipt; a relay can remain queued until the target resumes. The title identifies the receiving canvas.
- v0.2.31: complete source parsed; extracted production transport functions exercised on mocked players: startup-muted A receives mute → play → unmute; explicitly muted B receives play without unmute. Actual migration function tested with old selected caption 3, reordered lanes and saved Custom layout: caption maps to 1002; video slot 5 remains separate; eight-slot arrays restored. Screenshot v0.2.29 confirms detached/reordered lanes, rotated video and local controls, not current release. Eight simultaneous embeds, group resume, header spacing and touch behavior still require device evidence. Eight is a provisional application cap, not a measured hardware limit.
- v0.2.29: complete userscript parsed with V8. Actual production layout snapshot/selection functions exercised: Grid → Focus → Custom restored prior video widths, positions, rotation, detached lane order, and iPad control mode. Actual scrub scheduler exercised against mocked player and clock: 21 moving samples over 800 ms produced 8 total commands and 5 network-enabled requests including the final dwell at the latest position; network preview requests separated by at least 220 ms. These are handler checks only, not live iPad frame-latency evidence. Caption click/drag, double-tap, touch toolbar geometry and long-transcript rendering still need real-device verification.
- v0.2.26: four actual production scrub-handler scenarios against a mocked player/timer boundary. Normal and protected drags dispatched buffered seeks at 20s/40s, a 40s dwell fetch, final 65s commit. Protected drag muted before previews. Cancellation and peer interruption produced no late commit. All four released the lock.
- v0.2.27: actual production volume handlers against a mocked player/timer boundary. Inputs 80→60→35 produced immediate 80 and coalesced 35 before release, then persisted confirmed 35. Replacing the video cancelled the operation and emitted no stale persistence; locks cleared in both cases.
- Syntax checked. These are command-path tests, not evidence of decoded frame display, speaker output, native audio continuity, real touch behavior or device layout. Current actual Safari behavior remains unverified. Earlier protected seek evidence does not prove sustained scrubbing.

## Deliberately excluded
General drawing tools, arbitrary widgets, multi-selection/group transformations, extensive shortcut catalogs, nested toolbars, remote synchronization and timeline editing. Add only for demonstrated everyday utility. Preserve the user’s reading-bandwidth thesis rather than turning the workspace into a feature catalog.
