/**
 * @file The package.json scripts of the tools, together under a separator of their own
 * (`"// --- Agent Kitchen ---": ""`), so they are told from the repo's. Each tool writes its
 * own scripts; this only moves them, and adds the ones that start and stop the topics panel in
 * a repo with topics. A script of the repo is never moved nor overwritten.
 */
import { toolCommandText } from "@ramon-sg/runner";
import { type PieceStatus, type Step } from "./piece.js";
import { NAME as GUARD } from "./pieces/guard.js";
import { NAME as FLOW } from "./pieces/issue-flow.js";
import { hasTopics, NAME as TOPICS } from "./pieces/topics.js";
import { editPackage, isObject, readJson } from "./repo.js";
import { repoMode } from "./tools.js";
import { ui } from "./texts/index.js";

/** The separator: a script that does nothing. */
export const SEPARATOR = "// --- Agent Kitchen ---";

/** The scripts the tools write, in the order they are shown, and what tells them from one of the repo with that name. */
const TOOL_SCRIPTS: Record<string, RegExp> = {
  "issue:start": /@ramon-sg\/issue-flow@/,
  "issue:start:free": /@ramon-sg\/issue-flow@/,
  "worktree:prune": /@ramon-sg\/issue-flow@/,
  "pr:worktree": /@ramon-sg\/issue-flow@/,
  "claude:auto": /^claude --settings \.claude\/repo-guard\./,
  "claude:free": /^echo 'claude:free: /,
};

/**
 * The scripts of the topics panel: `board` keeps the terminal until Ctrl-C, `board:on` and
 * `board:off` are of the one in the background, `board:link` gives its address for the
 * phone, and `board:app` installs its Mac app. They ask for the latest version, since the panel is one for the whole Mac: a version
 * fixed in a repo could take it back to an older one.
 * @param runner - The repo's runner.
 * @returns Script name to command.
 * @example boardScripts("node")["board:off"] // "npx --yes topics-board@latest off"
 */
export function boardScripts(runner: "bun" | "node"): Record<string, string> {
  const run = (...args: string[]): string => toolCommandText(runner, "topics-board", "latest", args);
  return { board: run("serve"), "board:on": run("on"), "board:off": run("off"), "board:link": run("link"), "board:app": run("app", "install") };
}

/** The panel's scripts of agent-kitchen 0.18, with the end of what it wrote: they give way to the ones above. */
const OLD_SCRIPTS: Record<string, string> = {
  "board:start": "topics-board@latest serve",
  "board:start:background": "topics-board@latest service install",
  "board:stop": "topics-board@latest service remove",
  "board:status": "topics-board@latest service status",
};

/** What arranging the scripts gives. */
interface Arranged {
  scripts: Record<string, unknown>;
  /** The panel's scripts whose name the repo already uses. */
  taken: string[];
}

/**
 * The scripts with the tools' ones together after the separator, which stays where it is, or
 * goes at the end if there is none.
 * @param all - The scripts as they are.
 * @param board - The panel's scripts to have; empty for none.
 * @returns The new scripts.
 * @example arrangeScripts({ dev: "x", "claude:auto": "claude --settings .claude/repo-guard.auto-mode.json" }, {}).scripts // { dev, "// --- Agent Kitchen ---": "", "claude:auto" }
 */
export function arrangeScripts(all: Record<string, unknown>, board: Record<string, string>): Arranged {
  const isOld = (name: string): boolean => Object.hasOwn(OLD_SCRIPTS, name) && String(all[name]).endsWith(` ${OLD_SCRIPTS[name]}`);
  const scripts = Object.keys(board).length === 0 ? all : Object.fromEntries(Object.entries(all).filter(([name]) => !isOld(name)));
  const isBoard = (name: string): boolean => /\btopics-board@/.test(String(scripts[name]));
  const taken = Object.keys(board).filter((name) => Object.hasOwn(scripts, name) && !isBoard(name));
  const group: [string, unknown][] = Object.entries(TOOL_SCRIPTS).flatMap(([name, own]) => (Object.hasOwn(scripts, name) && own.test(String(scripts[name])) ? [[name, scripts[name]] as [string, unknown]] : []));
  group.push(...Object.entries(board).filter(([name]) => !taken.includes(name)));
  if (group.length === 0) return { scripts, taken };
  const names = new Set(group.map(([name]) => name));
  const others = Object.entries(scripts).filter(([name]) => name !== SEPARATOR && !names.has(name));
  const before = Object.keys(scripts).slice(0, Math.max(0, Object.keys(scripts).indexOf(SEPARATOR)));
  const at = Object.hasOwn(scripts, SEPARATOR) ? before.filter((name) => !names.has(name)).length : others.length;
  return { scripts: Object.fromEntries([...others.slice(0, at), [SEPARATOR, ""], ...group, ...others.slice(at)]), taken };
}

/**
 * The repo's scripts, arranged.
 * @param root - The repo.
 * @param topics - Whether topics are in this run.
 * @returns Them, and whether they changed; null without package.json, in legacy mode or if `scripts` is not an object.
 */
function arranged(root: string, topics: boolean): (Arranged & { changed: boolean }) | null {
  const mode = repoMode(root);
  const pkg = readJson(root, "package.json");
  if (mode.kind !== "runner" || pkg === null) return null;
  const scripts = pkg.scripts ?? {};
  if (!isObject(scripts)) return null;
  const result = arrangeScripts(scripts, topics && hasTopics(root) ? boardScripts(mode.runner) : {});
  return { ...result, changed: JSON.stringify(result.scripts) !== JSON.stringify(scripts) };
}

/**
 * The step that puts the tools' scripts under their separator. It goes last, after the tools
 * wrote theirs, and is offered if there is something to move or a tool with scripts is coming.
 * @param root - The repo.
 * @param statuses - What each piece found.
 * @param topics - Whether topics are in this run.
 * @returns The step, or null if there is nothing to do.
 * @example scriptsStep(root, statuses, true)?.text // { kind: "scripts-group" }
 */
export function scriptsStep(root: string, statuses: PieceStatus[], topics: boolean): Step | null {
  if (readJson(root, "package.json") === null) return null;
  const moves = statuses.some((status) => status.steps.some((step) => step.text.kind === "runner-migrate"));
  const comes = statuses.some((status) => [FLOW, GUARD, TOPICS].includes(status.name) && !status.installed && status.steps.some((step) => step.checked));
  if (!moves && (repoMode(root).kind !== "runner" || (!comes && arranged(root, topics)?.changed !== true))) return null;
  return {
    piece: "package-scripts",
    checked: true,
    downloads: [],
    text: { kind: "scripts-group" },
    run: async (context) => {
      const now = arranged(context.root, topics);
      if (now === null) return true;
      if (now.taken.length > 0) context.note(ui.scriptsTaken(now.taken));
      if (now.changed) editPackage(context.root, (pkg) => (pkg.scripts = now.scripts));
      return true;
    },
  };
}
