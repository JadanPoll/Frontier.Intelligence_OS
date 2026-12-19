# Lexical salience

A reusable English frequency-rank layer for rapid visual navigation. Accent words outside the top N rather than maintaining an exhaustive uncommon-word list.

- `english.frequency.json`: 20,000 ranked word forms; array index + 1 is rank.
- `lexical.js`: dependency-free ES module, `createLexicon(data)` returns `rank(word)`, `tokens(text)`, and `size`. Unknown Latin-script words have rank Infinity; non-Latin and mixed-script tokens are unranked (rank 0, `word: false`). Tokens preserve all original characters.
- `index.html`: paste a passage and compare accent density and style. Serve over HTTP (not file://).

Source: [Hermit Dave / FrequencyWords 2018](https://github.com/hermitdave/FrequencyWords), English 50k list, derived from [OPUS OpenSubtitles](https://opus.nlpl.eu/OpenSubtitles.php). Data is CC BY-SA 4.0; attribution, source blob and modifications are embedded in JSON. The original proposed word_lists dataset has noncommercial restrictions; this source avoids those restrictions. Subtitle frequency is a conversational baseline, not a technical vocabulary or word prevalence measure.

Reproduce: read the first 30,000 lines of content/2018/en/en_50k.txt at the recorded blob, take the first space-separated field, lowercase, keep ASCII letters with optional internal apostrophe, deduplicate preserving order, take the first 20,000. Preserve metadata and license.

Defaults: balanced top 3,000 unaccented; sparse 10,000; dense 1,000. Color is default to avoid changing line wrapping. Rarity is not importance; names, inflections and other Latin-script languages may be overaccented. Patent Pocket pins the original 20,000-word corpus revision; no synthetic technical vocabulary is added. Future integrations can combine ranks with glossary activation and document-local salience without changing the dataset.
