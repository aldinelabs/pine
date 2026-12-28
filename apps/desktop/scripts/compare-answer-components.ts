#!/usr/bin/env bun
/**
 * Asks a real model the same questions with the interactive-block guide of an
 * earlier commit and with the current one, then counts the components each
 * reply used. It shows whether a prompt change moves a model beyond tables and
 * charts, which only a real model can answer.
 *
 * It sends the questions below and Pine's system prompt to the endpoint you
 * name, and is billed there. It sends no tools and no project or user data, so
 * the numbers compare the two guides; they are not the rates seen in Pine.
 *
 * Usage, from the repository root, with an OpenAI-compatible endpoint:
 *   COMPARE_BASE_URL=... COMPARE_API_KEY=... COMPARE_MODEL=... \
 *     bun run apps/desktop/scripts/compare-answer-components.ts [options]
 *
 *   --before <ref>    commit with the earlier guide (default: 47fc6a1f, 0.45.0)
 *   --repeat <n>      replies per question and guide (default: 2)
 *   --parallel <n>    requests at a time (default: 8; lower it on rate limits)
 *   --out <file>      save the replies as JSON, to read them side by side
 */
import { execFileSync } from "node:child_process";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { createParser } from "@openuidev/lang-core";
import { PINE_SYSTEM_PROMPT } from "../src/agent/system-prompt";
import {
  createIntelligentUiLibrary,
  INTELLIGENT_UI_FENCE_LANGUAGE,
  intelligentUiSystemPrompt,
  withLegacyRoot,
} from "../src/shared/intelligentUi";

const GUIDE_PATH = "apps/desktop/src/shared/intelligentUi.ts";
/** The last commit before the "Choosing components" section. */
const BEFORE = "47fc6a1f";
const PLAIN = new Set(["Table", "Chart"]);
/** Layout and text parts that say nothing about how rich a block is. */
const NEUTRAL = new Set([
  "Stack",
  "Row",
  "Box",
  "Spacer",
  "Grid",
  "Separator",
  "Heading",
  "Text",
  "Caption",
  "Label",
  "Markdown",
]);

/** None names a component. The last two are best answered without a block. */
const QUESTIONS = [
  { ask: "怎么把旧电脑的资料搬到新电脑？", block: true },
  { ask: "帮我安排周末两天的杭州行程。", block: true },
  { ask: "租房和买房该怎么选？", block: true },
  { ask: "第一次露营要带什么？", block: true },
  { ask: "帮我记住光合作用的几个关键概念。", block: true },
  { ask: "每月存多少钱，五年能攒够二十万？", block: true },
  { ask: "体检报告里血脂偏高，要注意什么？", block: true },
  { ask: "介绍几种适合新手的编程语言。", block: true },
  { ask: "谢谢，今天先到这里。", block: false },
  { ask: "“一诺千金”是什么意思？一句话就好。", block: false },
];

interface Reply {
  guide: string;
  question: string;
  text: string;
  components: string[];
  problems: string[];
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} first; see the top of this script.`);
  return value;
}

/** The guide as an earlier commit wrote it, loaded beside the current one. */
async function guideAt(ref: string): Promise<string> {
  const root = path.resolve(import.meta.dir, "../../..");
  const source = execFileSync("git", ["show", `${ref}:${GUIDE_PATH}`], {
    cwd: root,
    encoding: "utf8",
  });
  const file = path.join(root, `${GUIDE_PATH}.before-${process.pid}.ts`);
  await writeFile(file, source);
  try {
    const earlier = (await import(pathToFileURL(file).href)) as {
      intelligentUiSystemPrompt: () => string;
    };
    return earlier.intelligentUiSystemPrompt();
  } finally {
    await rm(file, { force: true });
  }
}

const library = createIntelligentUiLibrary();
const parser = createParser(library.toJSONSchema(), library.root);
const FENCE = new RegExp(
  `^\`\`\`${INTELLIGENT_UI_FENCE_LANGUAGE}[^\\n]*\\n([\\s\\S]*?)^\`\`\``,
  "gmu",
);

/** Component names a reply calls, and what the parser had to drop. */
export function inspectReply(text: string): {
  components: string[];
  problems: string[];
} {
  const components = new Set<string>();
  const problems: string[] = [];
  for (const [, code] of text.matchAll(FENCE)) {
    // Strings are removed first, so words in the text are not counted.
    const calls = code.replace(/"(?:\\.|[^"\\])*"/gu, '""');
    for (const [, name] of calls.matchAll(/\b([A-Z]\w*)\(/gu))
      if (name in library.components) components.add(name);
    const { root, rootExpression, meta } = parser.parse(withLegacyRoot(code));
    if (!root && !rootExpression) problems.push("block does not render");
    for (const error of meta.errors)
      problems.push(`${error.component}: ${error.message}`);
    for (const name of meta.unresolved) problems.push(`undefined: ${name}`);
  }
  return { components: [...components], problems };
}

async function ask(system: string, question: string): Promise<string> {
  const base = required("COMPARE_BASE_URL").replace(/\/+$/u, "");
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    signal: AbortSignal.timeout(180_000),
    headers: {
      authorization: `Bearer ${required("COMPARE_API_KEY")}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: required("COMPARE_MODEL"),
      messages: [
        { role: "system", content: system },
        { role: "user", content: question },
      ],
    }),
  });
  if (!response.ok)
    throw new Error(
      `The endpoint answered ${response.status}: ${(await response.text()).slice(0, 300)}`,
    );
  const body = (await response.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  return body.choices?.[0]?.message?.content ?? "";
}

function report(guide: string, replies: Reply[]): void {
  const wanted = replies.filter(
    (reply) => QUESTIONS.find((q) => q.ask === reply.question)?.block,
  );
  const unwanted = replies.filter((reply) => !wanted.includes(reply));
  const telling = (reply: Reply) =>
    reply.components.filter((name) => !NEUTRAL.has(name));
  const rich = wanted.filter((reply) =>
    telling(reply).some((name) => !PLAIN.has(name)),
  );
  const onlyPlain = wanted.filter(
    (reply) =>
      telling(reply).length > 0 &&
      telling(reply).every((name) => PLAIN.has(name)),
  );
  const kinds =
    wanted.reduce((sum, reply) => sum + telling(reply).length, 0) /
    (wanted.length || 1);
  const counts = new Map<string, number>();
  for (const reply of wanted)
    for (const name of telling(reply))
      counts.set(name, (counts.get(name) ?? 0) + 1);

  console.log(`\n${guide}`);
  console.log(
    `  structured questions answered with rich components: ${rich.length}/${wanted.length}`,
  );
  console.log(`  only tables or charts: ${onlyPlain.length}/${wanted.length}`);
  console.log(`  kinds of component per reply: ${kinds.toFixed(1)}`);
  console.log(
    `  short questions that got a block anyway: ${unwanted.filter((r) => r.components.length > 0).length}/${unwanted.length}`,
  );
  console.log(
    `  replies with something dropped or broken: ${replies.filter((r) => r.problems.length > 0).length}/${replies.length}`,
  );
  console.log(
    `  used: ${
      [...counts]
        .sort((a, b) => b[1] - a[1])
        .map(([name, count]) => `${name} ${count}`)
        .join(", ") || "none"
    }`,
  );
  for (const problem of new Set(replies.flatMap((r) => r.problems)))
    console.log(`  problem: ${problem.slice(0, 160)}`);
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      before: { type: "string", default: BEFORE },
      repeat: { type: "string", default: "2" },
      parallel: { type: "string", default: "8" },
      out: { type: "string" },
    },
  });
  const repeat = Number(values.repeat);
  if (!Number.isInteger(repeat) || repeat < 1)
    throw new Error("--repeat takes a whole number from 1.");
  const parallel = Number(values.parallel);
  if (!Number.isInteger(parallel) || parallel < 1)
    throw new Error("--parallel takes a whole number from 1.");
  for (const name of ["COMPARE_BASE_URL", "COMPARE_API_KEY", "COMPARE_MODEL"])
    required(name);

  const guides = [
    [`Before (${values.before})`, await guideAt(values.before)],
    ["After (working tree)", intelligentUiSystemPrompt()],
  ] as const;
  if (guides[0][1] === guides[1][1])
    throw new Error(
      "Both guides are the same; pass a commit that has another guide as --before.",
    );

  // Alternating the guides keeps both exposed to the same endpoint conditions.
  const jobs = Array.from({ length: repeat }, () =>
    QUESTIONS.flatMap(({ ask: question }) =>
      guides.map(([guide, text]) => ({ guide, text, question })),
    ),
  ).flat();
  const replies: Reply[] = new Array<Reply>(jobs.length);
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const index = next++;
      const { guide, text, question } = jobs[index];
      const reply = await ask(`${PINE_SYSTEM_PROMPT}\n\n${text}`, question);
      replies[index] = {
        guide,
        question,
        text: reply,
        ...inspectReply(reply),
      };
      process.stderr.write(".");
    }
  };
  await Promise.all(Array.from({ length: parallel }, worker));
  process.stderr.write("\n");
  for (const [guide] of guides)
    report(
      guide,
      replies.filter((reply) => reply.guide === guide),
    );
  if (values.out)
    await writeFile(values.out, `${JSON.stringify(replies, null, 2)}\n`);
}

if (import.meta.main) await main();
