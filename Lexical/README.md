# FKEN lexical accents

FKEN owns the shared word-accent rules. Neural Coactivation and Patent Pocket use the same engine and editable lists.

- [inclusion.json](inclusion.json) — words to always accent while accents are enabled, including common words. Add a word as a JSON string.
- [exclusion.json](exclusion.json) — words to never accent. Exclusion wins if a word appears in both lists.
- [english.frequency.json](english.frequency.json) — the 20,000 ranked OpenSubtitles word forms plus a small `commonFormSupplements.words` list for frequent apostrophe contractions that the source tokenizer split into fragments. The base ranks remain unchanged; supplement forms are treated as nominal in every accent profile.
- [runtime.js](runtime.js) — shared normalization, tokenization, ranking and accent decisions. [lexical.js](lexical.js) exposes it as a browser module.
- [index.html](index.html) — preview the accent settings over a passage. Serve over HTTP.

Explicit inclusions appear orange. Ordinary frequency accents appear purple. Exclusions remain unaccented.

For example, `["quantum", "photolithography"]` in inclusion accents both words even when the frequency threshold would suppress them. Lists are case-insensitive and accept single Latin-script words with optional internal apostrophes. Non-Latin and mixed-script tokens are left alone. Turning accents off also disables inclusions.

The userscripts pin the engine revision through `@require` and read the lists from `main`. Lists are cached for five minutes and applied when the script next initializes its lexical layer. Reload an open page to pick up changes. If the network fails, the last cached lists are used when available. Invalid edits surface as a loading error.

Source: [Hermit Dave / FrequencyWords 2018](https://github.com/hermitdave/FrequencyWords), derived from [OPUS OpenSubtitles](https://opus.nlpl.eu/OpenSubtitles.php). Data is CC BY-SA 4.0. Attribution, source blob and modifications are embedded in the JSON. The corpus is a conversational baseline. The contraction supplement records a tokenization repair, not an inclusion or an idea fingerprint.

Defaults are sparse top 10,000 unaccented, balanced top 3,000, and dense top 1,000. Rarity does not establish conceptual importance. Glossary activation and word accents remain independent.
