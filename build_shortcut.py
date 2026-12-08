#!/usr/bin/env python3
"""Build the "Ask the Gita" Siri shortcut as an unsigned .shortcut (binary plist).

Chain (each action takes the previous one's output; no text tokens):
  Dictate Text -> strip to [a-z0-9-] -> lowercase -> wrap into PAGE?q=<word> -> Open URLs

usage: build_shortcut.py PAGE_URL NAME [--test "spoken text"]
  --test replaces Dictate Text with a fixed Text action and returns the URL
  instead of opening it, so `shortcuts run NAME -o out.txt` shows the result.
Sign afterwards with: shortcuts sign --mode anyone --input X.unsigned.shortcut --output X.shortcut
"""
import plistlib, uuid, sys
args = sys.argv[1:]
test = None
if "--test" in args:
    i = args.index("--test"); test = args[i + 1]; del args[i:i + 2]
PAGE = args[0] if args else "https://aidancbb.github.io/gita-lexicon/"
NAME = args[1] if len(args) > 1 else "Ask the Gita"

def action(ident, **params):
    params.setdefault("UUID", str(uuid.uuid4()).upper())
    return {"WFWorkflowActionIdentifier": ident, "WFWorkflowActionParameters": params}
def replace(find, repl):
    return action("is.workflow.actions.text.replace", WFReplaceTextFind=find, WFReplaceTextReplace=repl,
                  WFReplaceTextRegularExpression=True, WFReplaceTextCaseSensitive=False)

first = (action("is.workflow.actions.gettext", WFTextActionText=test) if test is not None
         else action("is.workflow.actions.dictatetext", WFDictateTextStopListening="After Pause", WFSpeechLanguage="en-US"))
actions = [
    first,
    replace("[^A-Za-z0-9]+", "-"),      # punctuation and spaces -> hyphen
    replace("^-+|-+$", ""),             # trim hyphens at the ends
    action("is.workflow.actions.text.changecase", WFCaseType="lowercase"),
    replace("^(.*)$", PAGE + "?q=$1"),  # wrap the word into the page address
]
if test is None:
    actions.append(action("is.workflow.actions.openurl"))
wf = {
    "WFWorkflowName": NAME,
    "WFWorkflowClientVersion": "2605.0.5",
    "WFWorkflowMinimumClientVersion": 900,
    "WFWorkflowMinimumClientVersionString": "900",
    "WFWorkflowIcon": {"WFWorkflowIconStartColor": 463140863, "WFWorkflowIconGlyphNumber": 59511},
    "WFWorkflowTypes": ["WatchKit"],
    "WFWorkflowInputContentItemClasses": [],
    "WFWorkflowImportQuestions": [],
    "WFWorkflowHasShortcutInputVariables": False,
    "WFWorkflowHasOutputFallback": False,
    "WFWorkflowOutputContentItemClasses": [],
    "WFWorkflowActions": actions,
}
fn = NAME + ".unsigned.shortcut"
with open(fn, "wb") as f:
    plistlib.dump(wf, f, fmt=plistlib.FMT_BINARY)
print("wrote", fn)
