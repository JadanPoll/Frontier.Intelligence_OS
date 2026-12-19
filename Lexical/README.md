# Lexical salience

A reusable English frequency-rank layer for rapid visual navigation. Accent words outside the top N rather than maintaining an exhaustive uncommon-word list.

- `english.frequency.json`: 25,000 ranked word forms; array index + 1 is rank.
- `lexical.js`: dependency-free ES module, `createLexicon(data)` returns `rank(word)`, `tokens(text)`, and `size`. Unknown words have rank Infinity. Tokens preserve all original characters.
- `index.html`: paste a passage and compare accent density and style. Serve over HTTP (not file://).

Source: [Allison Parrish's wordfreq export](https://github.com/aparrish/wordfreq-en-25000), CC BY-SA 4.0. See [wordfreq source attributions](https://github.com/rspeer/wordfreq#sources). Replaces the subtitle-only FrequencyWords baseline. The Google web list scored better on a small diagnostic sample, but redistribution permission was not established.

Reproduce: read wordfreq-en-25000-log.json at the recorded source blob and extract the first field of each row in original order. Preserve attribution and license. On the 12-word diagnostic sample, sparse mode accents 3 words rather than 12; FPGA, bufferless, serverless and heterogeneous remain accented. This is a targeted comparison, not a general benchmark.

Defaults: balanced top 3,000 unaccented; sparse 10,000; dense 1,000. Color is default to avoid changing line wrapping. Rarity is not importance; names, inflections and non-English text may be overaccented. Future integrations can combine ranks with glossary activation and document-local salience without changing the dataset.
