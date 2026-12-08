#!/usr/bin/env python3
"""Build the "Ask the Gita" Siri shortcut as an unsigned .shortcut (binary plist).
Steps: Dictate Text -> strip to [a-z0-9-] -> lowercase -> open PAGE#word.
Sign afterwards with: shortcuts sign --mode anyone --input X.unsigned.shortcut --output X.shortcut
"""
import plistlib, uuid, sys
PAGE = sys.argv[1] if len(sys.argv) > 1 else "https://claude.ai/artifact/VACrNYVg8NdASBnrXjCPkd"
NAME = sys.argv[2] if len(sys.argv) > 2 else "Ask the Gita"
prefix = PAGE + "#"

def out(name, uid):
    return {"OutputName": name, "OutputUUID": uid, "Type": "ActionOutput"}
def att(name, uid):
    return {"Value": out(name, uid), "WFSerializationType": "WFTextTokenAttachment"}
def action(ident, **params):
    return {"WFWorkflowActionIdentifier": ident, "WFWorkflowActionParameters": params}

u_dict, u_r1, u_r2, u_case, u_url = (str(uuid.uuid4()).upper() for _ in range(5))
actions = [
    action("is.workflow.actions.dictatetext", UUID=u_dict,
           WFDictateTextStopListening="After Pause", WFSpeechLanguage="en-US"),
    # anything that is not a letter or digit becomes a single hyphen
    action("is.workflow.actions.text.replace", UUID=u_r1,
           WFInput=att("Dictated Text", u_dict),
           WFReplaceTextFind="[^A-Za-z0-9]+", WFReplaceTextReplace="-",
           WFReplaceTextRegularExpression=True, WFReplaceTextCaseSensitive=False),
    # drop hyphens at the ends
    action("is.workflow.actions.text.replace", UUID=u_r2,
           WFInput=att("Updated Text", u_r1),
           WFReplaceTextFind="^-+|-+$", WFReplaceTextReplace="",
           WFReplaceTextRegularExpression=True, WFReplaceTextCaseSensitive=False),
    action("is.workflow.actions.text.changecase", UUID=u_case,
           text=att("Updated Text", u_r2), WFCaseType="lowercase"),
    action("is.workflow.actions.url", UUID=u_url,
           WFURLActionURL={"Value": {"string": prefix + "￼",
                                     "attachmentsByRange": {"{%d, 1}" % len(prefix): out("Updated Text", u_case)}},
                           "WFSerializationType": "WFTextTokenString"}),
    action("is.workflow.actions.openurl", WFInput=att("URL", u_url)),
]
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
with open(NAME + ".unsigned.shortcut", "wb") as f:
    plistlib.dump(wf, f, fmt=plistlib.FMT_BINARY)
print("wrote", NAME + ".unsigned.shortcut ->", prefix)
