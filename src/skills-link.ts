/**
 * @file The link that lets Claude find the repo's skills. `skills-manager` copies them to
 * `.agents/skills`, and Claude Code only looks in `.claude/skills`: without the link no skill
 * shows up as a command. A repo with nothing of its own in `.claude/skills` gets one link for
 * the whole folder, which covers the skills that come later; one with skills of its own there
 * gets a link for each skill that is missing, and nothing it has is touched.
 */
import { existsSync, lstatSync, mkdirSync, readdirSync, realpathSync, rmdirSync, symlinkSync, unlinkSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";
import { throughLink } from "./repo.js";
import { skillsDir } from "./skills-files.js";

/** Where Claude Code looks for a repo's skills. */
export const CLAUDE_SKILLS = ".claude/skills";

/**
 * What is missing for Claude to see the skills: nothing (`ok`), one link for the whole folder
 * (`whole`), a link for some skills (`some`), or `elsewhere` when `.claude/skills` is a file or
 * a link to another place, or either folder leads out of the repo: nothing is written then.
 */
export type SkillsLink = { kind: "ok" } | { kind: "whole" } | { kind: "some"; names: string[] } | { kind: "elsewhere" };

/**
 * A path with its symlinks resolved.
 * @param path - The path.
 * @returns The real path, or null if it leads nowhere.
 */
function real(path: string): string | null {
  return existsSync(path) ? realpathSync(path) : null;
}

/**
 * Whether an existing folder is really below the repo, its symlinks resolved.
 * @param root - The repo.
 * @param dir - The folder.
 * @returns True if it is.
 */
function inside(root: string, dir: string): boolean {
  const path = relative(realpathSync(root), realpathSync(dir));
  return path !== "" && path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}

/**
 * Whether Claude sees the repo's skills, and what is missing if not.
 * @param root - The repo.
 * @returns What is missing.
 * @example skillsLink(root) // { kind: "whole" }
 */
export function skillsLink(root: string): SkillsLink {
  const dir = join(root, skillsDir(root));
  const skills = existsSync(dir) ? readdirSync(dir).filter((name) => existsSync(join(dir, name, "SKILL.md"))) : [];
  if (skills.length === 0) return { kind: "ok" };
  const claude = join(root, CLAUDE_SKILLS);
  if (real(claude) === real(dir)) return { kind: "ok" };
  if (throughLink(root, dirname(CLAUDE_SKILLS)) || !inside(root, dir)) return { kind: "elsewhere" };
  const stat = lstatSync(claude, { throwIfNoEntry: false });
  if (stat === undefined) return { kind: "whole" };
  if (!stat.isDirectory()) return { kind: "elsewhere" };
  const entries = readdirSync(claude);
  const names = skills.filter((name) => !entries.includes(name));
  if (names.length === 0) return { kind: "ok" };
  const onlyLinks = entries.every((name) => lstatSync(join(claude, name)).isSymbolicLink() && real(join(claude, name)) === real(join(dir, name)) && existsSync(join(dir, name)));
  return onlyLinks ? { kind: "whole" } : { kind: "some", names };
}

/**
 * Links what is missing. A folder that only had links to the repo's skills becomes the link to
 * all of them.
 * @param root - The repo.
 * @returns What was missing.
 * @example linkSkills(root) // { kind: "some", names: ["topics"] }
 */
export function linkSkills(root: string): SkillsLink {
  const missing = skillsLink(root);
  const claude = join(root, CLAUDE_SKILLS);
  const dir = join(root, skillsDir(root));
  if (missing.kind === "whole") {
    if (existsSync(claude)) {
      for (const name of readdirSync(claude)) unlinkSync(join(claude, name));
      rmdirSync(claude);
    }
    mkdirSync(dirname(claude), { recursive: true });
    symlinkSync(relative(dirname(claude), dir), claude);
  }
  if (missing.kind === "some") for (const name of missing.names) symlinkSync(relative(claude, join(dir, name)), join(claude, name));
  return missing;
}
