# Gita Lexicon

A voice-friendly Sanskrit dictionary for studying the Bhagavad Gita. Single-page web app, no build step.

- `head.html`, `lexicon.js`, `app.js`, `icon.png` are the sources; `python3 build.py` assembles `index.html`.
- `build_shortcut.py [page-url]` writes the Siri shortcut ("Ask the Gita"); sign it on a Mac with `shortcuts sign --mode anyone`.
- Open the page on a word with `#word`, e.g. `index.html#brahman`.
