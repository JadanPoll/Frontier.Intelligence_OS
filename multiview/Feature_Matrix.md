# Multiview — feature and interaction matrix (v0.2.27)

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
| Add, replace, remove video | Plus, history, options | Slot identity and async token guards; stale callbacks cannot alter replacement | I,U |
| Play/pause | Selected transport | No implicit peer restart; protected admission for audible resume | I,D,U |
| Independent audio / single focus | Speaker, global options | Policy independent of selected visual object | I,D,U |
| Ambient session | Global options | Separate OS audio coexistence mechanism | I,D,U |
| Volume | Selected slider | Hear changes during drag; bounded latest-value writes, final readback, preserve explicit mute; no stale writes after replacement | H,U |
| Playback rate | Selected options | Per-video confirmed preference; no auto-dilation | I,U |
| Seek | Timeline, keyboard, caption | Protected seek when concurrent audible peers require it | I,D,U |
| Live scrub | Timeline drag | Buffered preview while moving; dwell fetch and final network seek; one mute interval if protected | H,U |
| Cancel scrub / peer interrupted | Pointer cancellation, clear, pause all | No late commit or leaked lock; may remain muted rather than restart peer | H,U |
| Caption acquisition | Text / refresh | Same-origin frame bridge, independent of transport | I,D,U |
| Caption reading | Ordered lanes | Stable spatial address and independent history/scroll | I,D,U |
| Caption timestamp | Tap earlier row | Protected seek only for that video, token guard | I,U |
| Detach/reattach lane | Lane icon | Same lane DOM/history; restored order; saved geometry | I,U |
| Whole pane float/dock | Header icon | Does not erase individual detached lanes | I,U |
| Selection | Object tap or number | Last selected object rises; blank canvas and Escape deselect | I,U |
| Native iframe interaction | Explicit video option | Normal tap/drag never activates native playback controls; outside relocks | I,U |
| Move/resize/rotate | Surface/title and handles | No iframe replacement or media command; fixed opposite anchor and aspect | I,U |
| Desktop/local controls | Mode icon | Same transport nodes; upright floating local controls; compact geometry | I,U |
| Opacity/mini/angle reset | Contextual properties | Visual properties only; never change audio | I,U |
| Background | Global options | Local file; reset layout distinct from background removal | I,U |
| Refresh/reopen | Automatic | Save position per video identity, one-second checkpoint, history fallback, no autoplay | I,U |
| Recent history | History icon | 50 distinct videos, thumbnail and resume position, explicit replacement | I,U |
| Menus | Ellipsis / properties | Overlay, no layout reflow | I,U |
| Diagnostics | Global menu | No default chrome; controls inert in historical lab | I,U |
| Recovery | Escape, object selector, reset | Recover overlapped or near-transparent objects; clear selection | I,U |

## Boundary checks performed
- v0.2.26: four actual production scrub-handler scenarios against a mocked player/timer boundary. Normal and protected drags dispatched buffered seeks at 20s/40s, a 40s dwell fetch, final 65s commit. Protected drag muted before previews. Cancellation and peer interruption produced no late commit. All four released the lock.
- v0.2.27: actual production volume handlers against a mocked player/timer boundary. Inputs 80→60→35 produced immediate 80 and coalesced 35 before release, then persisted confirmed 35. Replacing the video cancelled the operation and emitted no stale persistence; locks cleared in both cases.
- Syntax checked. These are command-path tests, not evidence of decoded frame display, speaker output, native audio continuity, real touch behavior or device layout. Current actual Safari behavior remains unverified. Earlier protected seek evidence does not prove sustained scrubbing.

## Deliberately excluded
General drawing tools, arbitrary widgets, multi-selection/group transformations, extensive shortcut catalogs, nested toolbars, remote synchronization and timeline editing. Add only for demonstrated everyday utility. Preserve the user’s reading-bandwidth thesis rather than turning the workspace into a feature catalog.
