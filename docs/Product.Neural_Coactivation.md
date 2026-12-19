# FKEN Neural Coactivation

## FKEN Neural Coactivation (v0.1.20)

[Install / update userscript](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Neural_Coactivation.user.js) · [Source](../Userscript.Neural_Coactivation.user.js) · [Design and validation](research/Neural_Coactivation.md)

A docked, resizable right-hand reading sidebar activates existing FKEN vocabularies, equations, questions and resources from the viewport. Drag the left edge to resize, pull the title left to float, drag near the right edge to re-dock, or use ⋯ → Dock sidebar / Float panel. Close to restore the page. Narrow screens use an overlay rather than squeezing the article excessively.

Glossary uses fixed Matched, Related and Other senses filters with counts; tap items to expand inline. Provenance is always visible. Expand an item for Why activated and Copy activation; Copy diagnostics includes actual captured text and ranked evidence. Sparse passages also use a bounded, labeled article overview. Optional glossary grades (`term|0` through `term|5`, or numeric `grade` in Kami records) separate recognition from display priority: grade 0 supports domain inference but is omitted from automatic activation; grades 2–4 receive a bounded preference; graded terms carry difficulty colors. Ungraded terms retain their existing ranking behavior. Refresh sources after updating the script to load newly graded vocabularies. Viewport and nearby section text drive updates, including SPA navigation; question and resource matches require independent technical or subject evidence. Favorites and independently titled Markdown notes persist locally. Notes render with Pocket's DOM-only Markdown renderer. Vocabulary is authored in GitHub; no local vocabulary editing.

Equations use [Symbolic Fast's generated canonical index](https://github.com/JadanPoll/Study.Symbolic_Fast/blob/main/coactivation-index.json), not just filenames. Explicit existing glossary IDs, shared technical phrases, and distinctive local evidence qualify equations; a generic matching word does not. KaTeX is bundled from Symbolic Fast and lazily converts formulas to native MathML, with a text fallback. No inference API is required.

Use ⋯ → Paste token & unlock for private FKEN.Ecosystem (fine-grained token, Contents: read). Credentials expire locally after seven days; private sources are not persistently cached. Settings also contain refresh, autoplay, diagnostics, and export.

