# Gita Lexicon

A voice-friendly Sanskrit dictionary for studying the Bhagavad Gita. Single-page web app, no build step.

- `head.html`, `lexicon.js`, `app.js`, `icon.png` are the sources; `python3 build.py` assembles `index.html`.
- `build_shortcut.py [page-url]` writes the Siri shortcut ("Ask the Gita"); sign it on a Mac with `shortcuts sign --mode anyone`.
- Open the page on a word with `#word` or `?q=word`, e.g. `index.html#brahman`.
- Each entry ends with three pathways (text, practice, lexicon); the data lives in `lexicon.js` under `paths`.
- Wording was audited against Annie Besant's public-domain translation (1895; 4th ed. 1922, Wikisource).
- Coverage rule: every Sanskrit word Besant leaves untranslated (names, epithets, beings, places, objects) has its own entry, so the page can stand in for the glossary her edition lacks. Name entries use the groups `epithet`, `people`, `beings`, `places`; for them `teach` lists where the word occurs and `apply` is optional.
