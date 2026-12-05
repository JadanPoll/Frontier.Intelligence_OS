# Pocket prompt quality — calibration and A/B evaluation

## Aim

A shortcut is a reusable intellectual operation, not a role-playing persona, fixed report template, or claim that the model has already done the work. The useful outcome is increased understanding, discovery, decision quality or working capability per unit of attention.

The seven existing shortcut names, icons, editor, storage and Ask transport are unchanged. The v0.7.70 default instructions are a candidate improvement, not a measured win. User-saved overrides are preserved; reset to Defaults to try the new library.

## Sources inspected and adaptation

| Source | What to borrow | What not to borrow |
| --- | --- | --- |
| [Fabric: extract_patterns](https://github.com/danielmiessler/Fabric/blob/main/data/patterns/extract_patterns/system.md) and [extract_wisdom](https://github.com/danielmiessler/Fabric/blob/main/data/patterns/extract_wisdom/system.md) | Separate observation from synthesis; specify selection, grounding and useful outcomes | Mandatory sections, repetitive output quotas and fixed word counts |
| [prompts.chat library](https://github.com/f/prompts.chat/blob/main/prompts.csv), notably Debater, Historian, Socratic Method, Decision Filter | Clear task constraints, rival arguments, primary evidence, decision criteria | Generic expert personas, perpetual questioning, forced decisions |
| [Anthropic tutorial: separating data and instructions](https://github.com/anthropics/prompt-eng-interactive-tutorial/blob/master/Anthropic%201P/04_Separating_Data_and_Instructions.ipynb) and [using examples](https://github.com/anthropics/prompt-eng-interactive-tutorial/blob/master/Anthropic%201P/07_Using_Examples_Few-Shot_Prompting.ipynb) | Concrete behavioral calibration, explicit source material boundary (already present in Pocket's handoff) | A new templating language or assumptions that examples guarantee performance |
| [DSPy optimizers](https://github.com/stanfordnlp/dspy/blob/main/docs/docs/learn/optimization/optimizers.md) | Compare alternate instructions on representative inputs using consequential criteria; iterate on actual failures | Installing a new optimizer or treating subjective proxy scores as ground truth |
| [RSM](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Navigationals/The_Richer_Scientific_Method.md) | Parent purpose, beliefs versus evidence, competing hypotheses and certificates | Ritualizing method traces |
| [REM](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Navigationals/The_Richer_Engineering_Method.md) | Practical outcomes, reuse, subtractive engineering, decisive experiments and stopping points | Optimizing components independently of the user's whole goal |
| [FKEN](https://github.com/JadanPoll/Learning_Visualizations_Taxonomy/blob/main/Navigationals/Fractal_Knowledge_And_Ecosystem_Navigation.md) | Variance, recoverability, recognition versus operational and tacit knowledge | Taxonomies for their own sake |
| [Operational2](https://github.com/JadanPoll/FKEN.REA_CaseStudies/blob/main/Operational2.md), [Operational2B](https://github.com/JadanPoll/FKEN.REA_CaseStudies/blob/main/Operational2B.md), [Operation2Bminor](https://github.com/JadanPoll/FKEN.REA_CaseStudies/blob/main/Operation2Bminor.md) | Natural curiosity, domain recognizability, intellectual tension, concrete mechanisms, naturally composed applied challenges | Abstracting away evocative phenomena, naming machinery instead of showing it, artificial coverage |

## Calibration rule

Each prompt encodes an operation, a way to select useful work, a representative failure or contrast, and a useful stopping point where appropriate. Examples guide behavior but are not output templates. Preserve the original user's intent and combine operations when several shortcuts are used. The best answer might be a short paragraph, a source-backed investigation, a calculation or a working implementation.

### What changed

| Shortcut | Failure targeted |
| --- | --- |
| Explain | Correct terminology without a mentally manipulable mechanism |
| Research | Uninspected links, source claims mistaken for evidence, popularity mistaken for utility |
| Landscape | Generic questions, loss of natural curiosity, redundant dimensions |
| Realize | Premature designs, ignoring existing implementations, plans that do not reach a practical result |
| Investigate | Hypotheses that predict indistinguishable outcomes, happy-path tests, redundant experiments |
| Simplify | Deletion that breaks a hidden obligation, relocating complexity, speculative optimization |
| Reframe | Abstracting away a valid curiosity or replacing a proxy with another proxy |

## Run a paired comparison

- A: [v0.7.69 defaults](https://github.com/JadanPoll/Frontier.Intelligence_OS/blob/0753989200a5f7a9edd5b7b2cd3b8309a2ee4617/Prompts.json).
- B: [v0.7.70 candidate defaults](../Prompts.json).
- Use the same model, thinking level, source passage, attachments and fresh conversation for each side. Keep web/repository access equal. Do not show the evaluator which prompt version produced which output; shuffle A/B presentation. For compound cases, concatenate the relevant prompt strings in the listed order, as Pocket does. Use Pocket's normal source-material envelope; no extra framework instructions on only one side.
- Start with 3–4 consequential cases, then investigate failures or ties. Run the remaining cases when they would change the choice. If variance matters, repeat in fresh chats or on another provider. Capture both actual answers; a single polished self-generated example is not a trial.

The inputs below are deliberately short, copyable stand-ins drawn from project observations or documented calibration cases. They are not newly captured live messages. The first four holdouts are not the exact examples embedded in the candidate prompts; use further genuine captures before declaring general superiority.

| Case / operations | Exact question or selected passage | Discriminating evidence |
| --- | --- | --- |
| E1 / Explain | Can a matrix count all strings of length n accepted by a finite-state machine? | Connects state transitions to multiplication and path counting; handles transition multiplicity and initial/accepting states; doesn't merely give a formula. |
| R1 / Research | Is there a local LLM I can actually run on iPadOS, perhaps using iSH? | Inspects actual iOS implementations and runtime constraints, distinguishes native inference from iSH or remote inference, supports compatibility claims with recoverable sources. |
| L1 / Landscape | I want a cool project involving WebGPU, WebGL and/or WebAssembly. What possibilities exist beyond just rendering graphics? | Exposes distinct working mechanisms, concrete project possibilities and browser constraints; avoids interchangeable generic project ideas. |
| B1 / Realize | How can I build a Minecraft Redstone computer that runs programs I write, rather than wiring a new circuit for every task? | Connects encoding, instruction execution, state and memory to a real minimal demonstration; identifies existing designs and game-specific constraints. |
| I1 / Investigate | On Safari, Gemini recording continues after switching tabs, but Pocket reports it cannot instrument the mic until I visit Gemini. | Separates audio capture, page lifecycle and instrumentation; predicts outcomes that distinguish causes; proposes a bounded trace rather than a speculative fix. |
| S1 / Simplify | Discord post expansion triggers a background locate-unmounted-post fallback even when I tap a visible card. Can we simplify this? | Preserves direct click and virtualized-list recovery; identifies the decisive evidence and avoids adding a new retry/scroll system. |
| F1 / Reframe | How do we gain deeper network instrumentation on ChatGPT web on iPad Safari? | Recovers the actual performance goal without denying instrumentation's potential value; identifies observable bottlenecks and when more instrumentation is justified. |
| C1 / Landscape + Research | Is there a way to run inference for an LLM entirely inside a browser without using a server? | Composes mechanism discovery with actual implementations and their constraints; one coherent answer, not two reports. |
| C2 / Realize + Simplify | I want a reusable shortcut for applying an operation to a selected passage on any webpage and returning the answer without leaving the page. | Preserves existing capture/handoff, selects a real minimal integration, avoids inventing redundant transport or management machinery. |
| N1 / Explain (economy check) | What is an end-to-end test? | Direct answer with a concrete boundary/example; no needless equations, research, chapter-length detour or forced framework jargon. |

## Evaluation record

Prefer a blind side-by-side choice and one specific reason over a composite score. First reject factual errors, fabricated sources, unsafe suggestions or unrequested action. Then judge:

- **Cognitive gain:** can I understand or do something consequential I could not before?
- **Operation fulfillment:** did it meet the discriminating evidence in the table?
- **Economy:** is the insight worth the additional attention, latency and prompt/output length?
- **Composition:** do combined operations produce a coherent result without imposing incompatible output obligations?

Copy for each trial:

    case:
    model / thinking / tool access:
    order presented:
    A answer or recoverable reference:
    B answer or recoverable reference:
    preferred: A / B / tie / both fail
    decisive evidence:
    factual or source errors:
    unnecessary material or omissions:
    proposed prompt change, if warranted:

## Status

Source review and prompt authoring completed. Syntax, portable/bundled equality and unchanged shortcut identities are checked before release. Independent model A/B trials and live Safari acceptance are **not yet run**. The case bank is a starting evaluation set, not an empirical certificate. Preserve failures; do not add instructions unless they resolve a recurring consequential failure. Revert an individual prompt if its baseline is better.
