#!/usr/bin/env python3
"""Assemble index.html from head.html + lexicon.js + app.js, inlining icon.png."""
import base64, pathlib
root = pathlib.Path(__file__).parent
head = (root/"head.html").read_text().replace("__ICON__", base64.b64encode((root/"icon.png").read_bytes()).decode())
out = head + "<script>\n" + (root/"lexicon.js").read_text() + "\n" + (root/"app.js").read_text() + "\n</script></body></html>\n"
(root/"index.html").write_text(out); print("index.html", len(out), "bytes")
