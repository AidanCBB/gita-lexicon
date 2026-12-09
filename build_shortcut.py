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
open_test = "--open-test" in args
if open_test: args.remove("--open-test")
dictate = "--dictate" in args
if dictate: args.remove("--dictate")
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

if open_test:
    first = action("is.workflow.actions.gettext", WFTextActionText="Brahman, Yoga.")
elif test is not None:
    first = action("is.workflow.actions.gettext", WFTextActionText=test)
elif dictate:
    first = action("is.workflow.actions.dictatetext", WFDictateTextStopListening="After Pause", WFSpeechLanguage="en-US")
else:  # Siri reads the prompt aloud and takes the spoken answer itself
    first = action("is.workflow.actions.ask", WFAskActionPrompt="Which word?", WFInputType="Text", WFAllowsMultilineText=False)
actions = [
    first,
    replace("[^A-Za-z0-9]+", "-"),      # punctuation and spaces -> hyphen
    replace("^-+|-+$", ""),             # trim hyphens at the ends
    action("is.workflow.actions.text.changecase", WFCaseType="lowercase"),
    replace("^(.*)$", PAGE + "?q=$1"),  # wrap the word into the page address
]
if test is None:
    actions.append(action("is.workflow.actions.url"))
    actions.append(action("is.workflow.actions.openurl"))
else:
    actions.append(action("is.workflow.actions.setclipboard"))
    actions.append(action("is.workflow.actions.output", WFNoOutputSurfaceBehavior="Do Nothing"))
# Wire each action's input explicitly to the previous action's output.
INPUT_PARAM = {"is.workflow.actions.text.replace": "WFInput", "is.workflow.actions.text.changecase": "text",
               "is.workflow.actions.url": "WFURLActionURL",
               "is.workflow.actions.openurl": "WFInput", "is.workflow.actions.setclipboard": "WFInput",
               "is.workflow.actions.output": "WFOutput"}
OUT_NAME = {"is.workflow.actions.gettext": "Text", "is.workflow.actions.dictatetext": "Dictated Text",
            "is.workflow.actions.ask": "Provided Input", "is.workflow.actions.text.replace": "Updated Text",
            "is.workflow.actions.text.changecase": "Updated Text", "is.workflow.actions.setclipboard": "Clipboard",
            "is.workflow.actions.url": "URL"}
chain = [a for a in actions if a["WFWorkflowActionIdentifier"] != "is.workflow.actions.output"]
# Replace Text's input is a text field, so its variable must be a text string holding the
# attachment; the other inputs are plain variable slots.
TEXT_FIELD = {"is.workflow.actions.text.replace", "is.workflow.actions.url"}
for prev, cur in zip(chain, chain[1:]):
    pid, cid = prev["WFWorkflowActionIdentifier"], cur["WFWorkflowActionIdentifier"]
    ref = {"OutputName": OUT_NAME[pid], "OutputUUID": prev["WFWorkflowActionParameters"]["UUID"], "Type": "ActionOutput"}
    if cid in TEXT_FIELD:
        cur["WFWorkflowActionParameters"][INPUT_PARAM[cid]] = {
            "Value": {"string": "\ufffc", "attachmentsByRange": {"{0, 1}": ref}}, "WFSerializationType": "WFTextTokenString"}
    else:
        cur["WFWorkflowActionParameters"][INPUT_PARAM[cid]] = {"Value": ref, "WFSerializationType": "WFTextTokenAttachment"}
if test is not None:
    last_text = [a for a in actions if a["WFWorkflowActionIdentifier"] == "is.workflow.actions.text.replace"][-1]
    actions[-1]["WFWorkflowActionParameters"]["WFOutput"] = {
        "Value": {"OutputName": "Updated Text", "OutputUUID": last_text["WFWorkflowActionParameters"]["UUID"], "Type": "ActionOutput"},
        "WFSerializationType": "WFTextTokenAttachment"}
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
