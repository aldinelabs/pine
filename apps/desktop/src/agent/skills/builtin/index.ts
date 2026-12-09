import type { PineBuiltinSkillName } from "../../../shared/sessionMutators";
import TALK_LIKE_A_HUMAN_LICENSE from "./talk-like-a-human/LICENSE?raw";
import TALK_LIKE_A_HUMAN_SKILL from "./talk-like-a-human/SKILL.md?raw";
import AI_TELLS from "./talk-like-a-human/references/ai-tells.md?raw";
import DEFENSIVE_WRITING from "./talk-like-a-human/references/defensive-writing.md?raw";
import DEV_WRITING from "./talk-like-a-human/references/dev-writing.md?raw";
import EN_JARGON from "./talk-like-a-human/references/en-jargon.md?raw";
import GLOSSARY_TEMPLATE from "./talk-like-a-human/references/glossary-template.md?raw";
import ZH_JARGON from "./talk-like-a-human/references/zh-jargon.md?raw";

/**
 * Skills that ship inside Pine rather than in a skills folder. They are never
 * listed with the user's skills; a session mutator hands one to a
 * conversation, and read_skill_resource serves its bundled files.
 */
export interface PineBuiltinSkill {
  name: PineBuiltinSkillName;
  /** SKILL.md as published, frontmatter included. */
  skill: string;
  /** Bundled files by path relative to the skill root. */
  resources: Readonly<Record<string, string>>;
  /** What the skill mentions but Pine does not bundle, told to the model. */
  omitted?: string;
}

/**
 * talk-like-a-human by caredhieacid, MIT licensed
 * (https://github.com/caredhieacid/talk-like-a-human, commit 7f6c68f). The
 * files are kept as published; its scripts and evaluation cases are left out.
 */
const TALK_LIKE_A_HUMAN: PineBuiltinSkill = {
  name: "talk-like-a-human",
  skill: TALK_LIKE_A_HUMAN_SKILL,
  resources: {
    LICENSE: TALK_LIKE_A_HUMAN_LICENSE,
    "references/ai-tells.md": AI_TELLS,
    "references/defensive-writing.md": DEFENSIVE_WRITING,
    "references/dev-writing.md": DEV_WRITING,
    "references/en-jargon.md": EN_JARGON,
    "references/glossary-template.md": GLOSSARY_TEMPLATE,
    "references/zh-jargon.md": ZH_JARGON,
  },
  omitted:
    "scripts/check_terms.py is not bundled; to count how often each name for a thing is used, search the files with grep instead.",
};

const BUILTIN_SKILLS: Readonly<Record<PineBuiltinSkillName, PineBuiltinSkill>> =
  { "talk-like-a-human": TALK_LIKE_A_HUMAN };

export function builtinSkill(name: string): PineBuiltinSkill | undefined {
  return Object.hasOwn(BUILTIN_SKILLS, name)
    ? BUILTIN_SKILLS[name as PineBuiltinSkillName]
    : undefined;
}

/** SKILL.md without its YAML frontmatter. */
export function builtinSkillBody(skill: PineBuiltinSkill): string {
  return skill.skill.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
}
