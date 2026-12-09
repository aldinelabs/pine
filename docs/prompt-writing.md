# Writing Pine's prompts

How to write the text Pine sends to models: the system prompt, user-profile and
work-style sections, tool and parameter descriptions, Pine notices and reminders,
and the prompts of side models (reviewer, titles, summaries, rewrites, live
translation, the assistant, WeChat replies). Vendor code under
`@earendil-works/pi-*` is out of scope.

The rules follow the published prompting guides of Anthropic, OpenAI and Google
and plain-language standards (ISO 24495-1, GOV.UK, CDC Clear Communication
Index). They are written for current frontier models, which follow instructions
literally and closely.

## Cache stability comes first

- The system prompt and tool definitions are part of the cached prompt prefix.
  Their text is fixed per build and must not depend on the time, the session,
  the project, the active mode or anything else that changes during a
  conversation.
- State that changes goes into the conversation as a Pine notice or message,
  appended after the cached prefix. A fixed prompt may describe how to read
  those notices; it never carries their values.
- Variants chosen once per user (communication style, technical background,
  work style) are fixed strings selected by key, so a prompt only changes when
  the user changes the setting.

## Content

- **Give the reason.** When a rule is not self-evident, add the why in a short
  clause. Models generalize from the purpose of a rule; a bare command is
  applied too narrowly or too broadly.
- **Say what to do.** Phrase instructions positively and specifically. Use
  "do not" for real boundaries, and pair it with what to do instead.
- **Describe properties, not examples.** Do not add sample outputs, sample
  phrasings or "for example, say X instead of Y". Models copy examples and
  overfit to them. Describe the reader, the qualities the output needs and the
  decision rule instead. Exact formats that must be reproduced (a footnote
  syntax, a JSON shape) are specifications, not examples, and stay.
- **Describe the reader.** Text a person reads (replies, command descriptions,
  approval explanations, progress updates, questions) is written for the reader
  the user profile describes. Tool fields whose text the user sees say so, so
  the model applies the profile there too.
- **Calibrate, don't shout.** No capitals for emphasis, no "CRITICAL",
  "IMPORTANT" or "MUST" stacking. Current models over-apply emphasized rules.
  Reserve "always" and "never" for hard boundaries such as safety and access;
  where judgment is wanted, state the trade-off and let the model weigh it.
- **One home per rule.** Each rule lives in one place: the system prompt for
  behavior across tools, a tool's description for how to use that tool.
  Remove duplicates and contradictions instead of restating a rule more
  forcefully elsewhere.
- **Keep meaning when rewording.** A rewrite keeps every rule's effect unless
  the rule is obsolete or already covered elsewhere. Safety, access, approval
  and privacy rules are never weakened by an edit to their wording.

## Form

- Plain, concise English. Cut filler ("please", "make sure to", "it is
  important that", "note that"). Prefer short sentences and common words.
- One name per thing. Use tool names exactly as registered, and the same term
  for the same concept everywhere (for example, one name for the workbench,
  one for a sub-session).
- Structure longer prompts with `##` headings and short bullet lists, general
  rules before special cases. State conditional rules as condition, then
  action.
- Model-facing prompts are written in English. Prompts that ask for output in
  the user's language name that language or say to match the user.

## Tool descriptions

- First sentence: what the tool does, in terms of its effect.
- Then, as needed: when to use it, when a sibling tool fits better, what it
  returns, side effects, approvals, and limits. Leave out what the schema
  already says.
- Parameter descriptions give the meaning, format, units, defaults and
  constraints of the value. They do not repeat the type.
- Guidance that only applies when another tool is present is phrased
  conditionally ("when you have web_search"), because tool sets vary.
- Text returned by a tool that the model will read (errors, notices,
  reminders) says what happened and what to do next.

## Checking a change

- Update the tests that pin prompt text, and keep the assertions on meaning
  (key phrases, tool names) rather than whole paragraphs.
- Run `bun run verify:pi` after changing the system prompt or tool
  definitions; it checks that both still reach the model.
