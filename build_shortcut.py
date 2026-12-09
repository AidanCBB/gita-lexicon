#!/usr/bin/env python3
"""Build the "Ask the Gita" Siri shortcut as an unsigned .shortcut (binary plist).

Shortest chain that real-world shortcuts use for "ask, then open a search URL":
  Ask for Input -> URL Encode -> URL (text "PAGE?q=<encoded>") -> Open URLs
The web page itself cleans the spoken text (case, punctuation, fuzzy match).

usage: build_shortcut.py PAGE_URL NAME [--test "spoken text" | --echo]
  --test  starts from a fixed Text instead of Ask for Input and copies the URL
          to the clipboard instead of opening it (Mac check: `pbpaste`).
  --echo  Ask for Input -> Show Result "You said: ..." (phone check of Siri's answer).
Sign afterwards: shortcuts sign --mode anyone --input X.unsigned.shortcut --output X.shortcut

Encoding rules (from real shortcut files): a parameter that is a text field
(WFInput of URL Encode, WFURLActionURL, Text of Show Result) holds a
WFTextTokenString whose string contains U+FFFC where a variable goes; a plain
variable slot (WFInput of Open URLs / Set Clipboard) holds a WFTextTokenAttachment.
"""
import plistlib, uuid, sys
args = sys.argv[1:]
test, echo = None, "--echo" in args
if echo: args.remove("--echo")
if "--test" in args:
    i = args.index("--test"); test = args[i + 1]; del args[i:i + 2]
PAGE = args[0] if args else "https://aidancbb.github.io/gita-lexicon/"
NAME = args[1] if len(args) > 1 else "Ask the Gita"

OUT_NAME = {"is.workflow.actions.gettext": "Text", "is.workflow.actions.ask": "Provided Input",
            "is.workflow.actions.urlencode": "URL Encoded Text", "is.workflow.actions.url": "URL"}

def action(ident, **params):
    params.setdefault("UUID", str(uuid.uuid4()).upper())
    return {"WFWorkflowActionIdentifier": ident, "WFWorkflowActionParameters": params}
def ref(a):
    return {"OutputName": OUT_NAME[a["WFWorkflowActionIdentifier"]],
            "OutputUUID": a["WFWorkflowActionParameters"]["UUID"], "Type": "ActionOutput"}
def ts(*parts):
    """Text with embedded variables: strings stay, actions become U+FFFC placeholders."""
    s, att = "", {}
    for p in parts:
        if isinstance(p, str): s += p
        else: att["{%d, 1}" % len(s)] = ref(p); s += "￼"
    return {"Value": {"string": s, "attachmentsByRange": att}, "WFSerializationType": "WFTextTokenString"}
def att(a):
    return {"Value": ref(a), "WFSerializationType": "WFTextTokenAttachment"}

if test is not None:
    first = action("is.workflow.actions.gettext", WFTextActionText=test)
else:
    first = action("is.workflow.actions.ask", WFAskActionPrompt="Which word?", WFInputType="Text")
if echo:
    actions = [first, action("is.workflow.actions.showresult", Text=ts("You said: ", first))]
else:
    enc = action("is.workflow.actions.urlencode", WFInput=ts(first), WFEncodeMode="Encode")
    url = action("is.workflow.actions.url", WFURLActionURL=ts(PAGE + "?q=", enc))
    last = (action("is.workflow.actions.setclipboard", WFInput=att(url)) if test is not None
            else action("is.workflow.actions.openurl", WFInput=att(url)))
    actions = [first, enc, url, last]

wf = {
    "WFWorkflowName": NAME,
    "WFWorkflowClientVersion": "2605.0.5",
    "WFWorkflowMinimumClientVersion": 900,
    "WFWorkflowMinimumClientVersionString": "900",
    "WFWorkflowIcon": {"WFWorkflowIconStartColor": 463140863, "WFWorkflowIconGlyphNumber": 59511},
    "WFWorkflowTypes": [],
    "WFWorkflowInputContentItemClasses": [],
    "WFWorkflowImportQuestions": [],
    "WFWorkflowHasOutputFallback": False,
    "WFWorkflowOutputContentItemClasses": [],
    "WFWorkflowActions": actions,
}
fn = NAME + ".unsigned.shortcut"
with open(fn, "wb") as f:
    plistlib.dump(wf, f, fmt=plistlib.FMT_BINARY)
print("wrote", fn)
