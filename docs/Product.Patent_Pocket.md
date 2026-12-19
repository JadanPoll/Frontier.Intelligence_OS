# Patent Pocket

[Install the userscript](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Patent_Pocket.user.js)

Patent Pocket turns the live Google Patents result list into an investigation workspace, using the same design idea as GitHub Pocket: keep the source accessible while adding useful projections, relationships and persistent human annotations.

## Working interface (0.1.0)

| Surface | Capability |
|---|---|
| Gallery | Native search cards reflowed into a masonry grid; Read, save, note and compare actions |
| Database | Current loaded results in a sortable, searchable table; copy rows as TSV |
| Reader | In-place abstract, metadata, timeline, description sections, claims, drawings, CPC classifications, relationships and definitions |
| Drawings | Select drawing or source figure-callout; inspect explicit reference labels and linked source passages |
| Relationships | Keep citing, cited, family and similar patent groups separate; follow a relationship without losing the originating reader |
| Saved | Star a patent; attach multiple independently titled notes, search and export JSON or copy notes |
| Compare | Select 2–4 patents across search pages; browse the same source sections in independently scrollable columns |
| Original | Return to Google's native result presentation; direct original-page and PDF links remain available |

## Implementation boundaries

- Migrated the ideas and verified selectors of [Patent.Card 1.9.0](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Patent.Card.user.js). Disable the older userscript to avoid competing CSS and controls.
- Search and pagination remain native. Database filtering/sorting operates only on loaded results, not the complete search corpus.
- On-demand same-origin `/xhr/result` reader requests; bounded session cache, no background corpus crawl or hidden retries. Google may change this internal endpoint.
- Metadata is scoped to the patent's own info section; patent ID checked against the requested ID. Drawing labels are extracted from metadata attributes and matched to explicit figure-callout markup, not guessed from the pixels. Missing references remain missing.
- Render source text safely into local DOM rather than injecting fetched markup. Notes and selections are stored locally through the userscript storage API, with explicit export.
- The single-patent page has a launcher rather than replacing its native reader.

## Next capabilities

- Evidence-linked semantic sketches of constituent mechanisms, claim decomposition, patent-to-patent differences, and design-space exploration.
- Connect extracted evidence with Intelligence OS and FKEN without confusing original source evidence with inferred explanations.
- Patent-to-lab: transform a mechanism into an inspectable model, simulation or reproducible experiment when the mechanism admits it.

These are future capabilities, not AI features implemented in 0.1.0. Initial version syntax-checked; interaction validation is through live user feedback.
