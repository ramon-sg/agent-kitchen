/**
 * @file Topics: the repo's work on big goals, in `docs/topics/`. The files are the issue
 * flow's: `issue-flow topics setup` writes the folder's README, the CI workflow and one line
 * in the repo's `pre-push`, overwriting nothing, and this piece only runs it, at the version
 * and with the runner of the repo. It is offered to a repo in runner mode whose issue flow is
 * 0.8.0 or later by the end of the run. Doctor checks only a repo that has `docs/topics/`: it
 * asks `setup --dry-run` what is still missing, and reads the hooks and workflows itself, so
 * nothing depends on the words of `kept`.
 * From 0.9.0, `issue-flow topics register` notes on the person's computer where the repo's
 * checkout is. It runs after `setup`, or as a step of its own when the topics are already set
 * up, and writes nothing in the repo. The clone of `--pr` and a CI are not the person's
 * checkout: nothing is registered there, and doctor says it later.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { type Check, type Context, DECISIONS, FLOW_PACKAGE, type PieceStatus, type Step } from "../piece.js";
import { dependencyVersion, isObject, isPrClone, packageManager, readJson, repoHooks } from "../repo.js";
import { toolVersion } from "../runner-mode.js";
import { lockedSkills } from "../skills-files.js";
import { captureTool, compareVersions, isRelease, repoMode, toolText } from "../tools.js";
import { currentLang, ui } from "../texts/index.js";
import { NAME as SKILLS } from "./skills.js";

/** The piece's name, as `--skip` takes it. */
export const NAME = "topics";

/** The first version of the flow with `topics setup`. */
const SETUP_SINCE = "0.8.0";

/** The first version of the flow with `topics register`. */
const REGISTER_SINCE = "0.9.0";

/** Where a repo keeps its topics. */
const FOLDER = "docs/topics";

/** A line that runs the flow's `topics check` and is not a comment, as `topics setup` tells its own. */
const OUR_LINE = new RegExp(String.raw`^(?![ \t]*#).*${FLOW_PACKAGE}@[^\s"']+.*\btopics check\b`, "m");

/** The linters whose repos the lint plugin is for, and the plugin. */
const LINTERS = ["oxlint", "eslint"];
const PLUGIN = "@ramon-sg/eslint-plugin";

/** How each package manager adds a development dependency. */
const ADD: Record<string, string> = { npm: "npm install -D", pnpm: "pnpm add -D", yarn: "yarn add -D", bun: "bun add -d" };

/** What `topics setup --json` tells. */
interface Report {
  changes: string[];
  kept: string[];
}

/** What `topics register --json` says: whether the checkout was noted, and the path noted before. */
interface Registered {
  status: string;
  path: string;
  was: string | null;
}

/**
 * Whether the repo has topics.
 * @param root - The repo.
 * @returns True if `docs/topics/` is a folder.
 */
function hasTopics(root: string): boolean {
  const path = join(root, FOLDER);
  return existsSync(path) && statSync(path).isDirectory();
}

/**
 * Whether a version of the flow has `topics setup`.
 * @param version - The version, or null.
 * @returns True for a release from 0.8.0 on.
 */
function canSetUp(version: string | null): version is string {
  return version !== null && isRelease(version) && compareVersions(version, SETUP_SINCE) >= 0;
}

/**
 * Whether to register the repo with a version of the flow: only the person's own checkout, so
 * not the clone of `--pr`, nor in CI.
 * @param root - The repo.
 * @param version - The version, or null.
 * @returns True for a release from 0.9.0 on, in a checkout of the person.
 */
function canRegister(root: string, version: string | null): version is string {
  if (version === null || !isRelease(version) || compareVersions(version, REGISTER_SINCE) < 0) return false;
  return ["", "0", "false"].includes(process.env.CI ?? "") && !isPrClone(root);
}

/**
 * The flow's version a repo in runner mode pins now.
 * @param root - The repo.
 * @returns The version, or null in legacy mode or without the flow.
 */
function pinnedFlow(root: string): string | null {
  return repoMode(root).kind === "runner" ? toolVersion(root, FLOW_PACKAGE) : null;
}

/**
 * Runs `topics setup --json` at a version of the flow.
 * @param root - The repo.
 * @param version - The version.
 * @param flags - `--dry-run`, or nothing.
 * @param lookup - True to give up after the lookups' time limit, as the status does.
 * @returns Its report, or null if it failed or did not say, and what it printed.
 */
async function setup(root: string, version: string, flags: string[], lookup = false): Promise<{ report: Report | null; output: string; failed: boolean }> {
  const result = await captureTool(root, [`${FLOW_PACKAGE}@${version}`, "topics", "setup", ...flags, "--json"], lookup, { ISSUE_FLOW_LANG: currentLang() });
  const output = `${result?.out ?? ""}${result?.err ?? ""}`;
  if (result === null || result.status !== 0) return { report: null, output, failed: true };
  let found: unknown;
  try {
    found = JSON.parse(result.out);
  } catch {
    found = null;
  }
  const report = isObject(found) && Array.isArray(found.changes) && Array.isArray(found.kept) ? { changes: found.changes.map(String), kept: found.kept.map(String) } : null;
  return { report, output, failed: false };
}

/**
 * Runs `topics register --json` at a version of the flow.
 * @param root - The repo.
 * @param version - The version.
 * @param flags - `--dry-run`, or nothing.
 * @param lookup - True to give up after the lookups' time limit, for a read that only informs.
 * @returns What it did (or would do), or null if it failed or did not say; and then the reason, in one line.
 */
async function register(root: string, version: string, flags: string[], lookup = false): Promise<{ report: Registered | null; reason: string }> {
  const result = await captureTool(root, [`${FLOW_PACKAGE}@${version}`, "topics", "register", ...flags, "--json"], lookup, { ISSUE_FLOW_LANG: currentLang() });
  const silent = ui.pieces.topics.registerSilent;
  // The runner may write its own lines before the tool's, so the reason is the last one.
  if (result === null || result.status !== 0) return { report: null, reason: result?.err.trim().split("\n").at(-1)?.trim() || silent };
  let found: unknown;
  try {
    found = JSON.parse(result.out);
  } catch {
    found = null;
  }
  // In the cloud there is no computer to note it in: neither repo nor path.
  if (isObject(found) && found.status === "cloud") return { report: { status: "cloud", path: "", was: null }, reason: "" };
  if (!isObject(found) || typeof found.status !== "string" || typeof found.path !== "string") return { report: null, reason: silent };
  return { report: { status: found.status, path: found.path, was: typeof found.was === "string" ? found.was : null }, reason: "" };
}

/**
 * Asks the flow, writing nothing, whether the checkout is still to be registered.
 * @param root - The repo.
 * @param version - The flow's version to ask, or null.
 * @returns What it would do, or null if there is nothing to register or it cannot tell.
 */
async function unregistered(root: string, version: string | null): Promise<Registered | null> {
  if (!canRegister(root, version)) return null;
  const { report } = await register(root, version, ["--dry-run"], true);
  return report !== null && isPending(report) ? report : null;
}

/**
 * Whether a report of `topics register` is of a checkout that was not noted, or not there.
 * @param report - The report.
 * @returns True for `new` and `moved`; false for `registered` and `cloud`.
 */
function isPending(report: Registered): boolean {
  return report.status === "new" || report.status === "moved";
}

/**
 * The command that registers the repo, for the person.
 * @param root - The repo.
 * @param version - The flow's version.
 * @returns The command.
 */
function registerText(root: string, version: string): string {
  return toolText(root, [`${FLOW_PACKAGE}@${version}`, "topics", "register"]);
}

/**
 * Registers the checkout and notes how it went.
 * @param context - Where it runs.
 * @param version - The flow's version.
 * @returns Null if it worked, or what to say if it did not.
 */
async function registerCheckout(context: Context, version: string): Promise<string | null> {
  const { report, reason } = await register(context.root, version, []);
  if (report === null) return ui.pieces.topics.notRegistered(reason, registerText(context.root, version));
  if (isPending(report)) context.note(ui.pieces.topics.registered(report.path, report.was));
  return null;
}

/**
 * Whether the repo lacks the flow's `topics` skill and has not said no to the skills. A new
 * skill is an unticked step, so a repo with skills can get topics without it.
 * @param root - The repo.
 * @returns True if it is worth saying.
 */
function lacksSkill(root: string): boolean {
  const pieces = readJson(root, DECISIONS)?.pieces;
  return lockedSkills(root)[NAME] === undefined && !(isObject(pieces) && pieces[SKILLS] === false);
}

/**
 * Runs `topics setup` with the flow the repo has by then. When its install or update was left
 * out or failed, nothing is set up, so the step fails: it must not read as done, nor go into
 * the commit. Then it registers the checkout; if that fails the topics are set up all the same,
 * so it is only noted.
 * @param context - Where it runs.
 * @returns Whether it worked.
 */
async function prepare(context: Context): Promise<boolean> {
  const version = pinnedFlow(context.root);
  if (!canSetUp(version)) {
    context.fail(ui.pieces.topics.skipped(SETUP_SINCE));
    return false;
  }
  const { report, output, failed } = await setup(context.root, version, []);
  if (report === null) {
    const retry = toolText(context.root, [`${FLOW_PACKAGE}@${version}`, "topics", "setup"]);
    context.fail(failed ? ui.pieces.common.failed("issue-flow topics setup", retry) : ui.pieces.topics.silent(retry), output);
    return false;
  }
  for (const line of [...report.changes, ...report.kept]) context.note(line);
  // The skills' steps run before this one, so what this run installs is already in the lock.
  if (lacksSkill(context.root)) context.note(ui.pieces.topics.noSkill);
  const problem = canRegister(context.root, version) ? await registerCheckout(context, version) : null;
  if (problem !== null) context.note(problem);
  return true;
}

/**
 * The step that sets topics up.
 * @param version - The flow's version the repo ends at.
 * @returns The step.
 */
function setupStep(version: string): Step {
  return { piece: NAME, checked: true, downloads: [`${FLOW_PACKAGE}@${version}`], text: { kind: "topics-setup", version }, run: prepare };
}

/**
 * The step that only registers the checkout, for a repo with its topics already set up. It
 * writes nothing in the repo. Registering is all it does, so it fails if that fails.
 * @param version - The flow's version the repo ends at.
 * @returns The step.
 */
function registerStep(version: string): Step {
  const run = async (context: Context): Promise<boolean> => {
    const problem = await registerCheckout(context, version);
    if (problem !== null) context.fail(problem);
    return problem === null;
  };
  return { piece: NAME, checked: true, downloads: [`${FLOW_PACKAGE}@${version}`], text: { kind: "topics-register", version }, run };
}

/**
 * What the repo has of topics, and the step that sets them up. A repo with topics and a flow
 * that already sets them up gets the step only if `setup --dry-run` has changes; without
 * changes, it gets the one that registers the checkout if `register --dry-run` says it is not.
 * @param root - The repo.
 * @param coming - The flow's version this run installs or updates to, or null if it does neither.
 * @returns The piece's status, or null for a legacy repo, or one whose flow ends below 0.8.0.
 * @example (await topicsStatus(root, "0.8.0"))?.state // "no instalado"
 */
export async function topicsStatus(root: string, coming: string | null): Promise<PieceStatus | null> {
  if (repoMode(root).kind !== "runner") return null;
  const pinned = pinnedFlow(root);
  const end = coming ?? pinned;
  if (!canSetUp(end)) return null;
  const said = ui.pieces.topics;
  const base = { name: NAME, summary: said.summary };
  if (!hasTopics(root)) return { ...base, installed: false, state: ui.pieces.common.notInstalled, steps: [setupStep(end)] };
  // The flow this run brings will set up what is missing: the one the repo has cannot say what that is.
  if (!canSetUp(pinned)) return { ...base, installed: true, state: said.missing, steps: [setupStep(end)] };
  const { report } = await setup(root, pinned, ["--dry-run"], true);
  if (report === null) return { ...base, installed: true, state: said.unread, steps: [] };
  if (report.changes.length === 0) {
    if ((await unregistered(root, end)) !== null) return { ...base, installed: true, state: said.unregistered, steps: [registerStep(end)] };
    return { ...base, installed: true, state: said.upToDate, steps: [] };
  }
  return { ...base, installed: true, state: said.missing, steps: [setupStep(end)] };
}

/**
 * The repo's `pre-push`, where `topics setup` writes its line: the one of `core.hooksPath` if
 * that is inside the repo, else husky's (see repoHooks).
 * @param root - The repo.
 * @returns The path from the root, whether it exists or not.
 */
function hookFile(root: string): string {
  return join(repoHooks(root).folders[0] ?? ".husky", "pre-push");
}

/**
 * The repo's workflows.
 * @param root - The repo.
 * @returns Their paths from the root; none without the folder.
 */
function workflows(root: string): string[] {
  const folder = join(".github", "workflows");
  if (!existsSync(join(root, folder))) return [];
  return readdirSync(join(root, folder)).filter((name) => /\.ya?ml$/.test(name)).map((name) => join(folder, name));
}

/**
 * Whether a file has a line that runs the flow's `topics check` and is not a comment.
 * @param root - The repo.
 * @param path - The file, relative to the repo.
 * @returns False too if there is no such file.
 */
function runsCheck(root: string, path: string): boolean {
  const file = join(root, path);
  return existsSync(file) && statSync(file).isFile() && OUR_LINE.test(readFileSync(file, "utf8"));
}

/**
 * The note that says how to add the lint plugin, for a repo with Oxlint or ESLint and without it.
 * @param root - The repo.
 * @returns The check, or nothing. The linter's config is never touched.
 */
function linterChecks(root: string): Check[] {
  const pkg = readJson(root, "package.json");
  if (!LINTERS.some((name) => dependencyVersion(pkg, name) !== null) || dependencyVersion(pkg, PLUGIN) !== null) return [];
  return [{ name: `${NAME}: linter`, status: "info", detail: ui.pieces.topics.checkLinter(`${ADD[packageManager(root)] ?? ADD.npm} ${PLUGIN}`) }];
}

/**
 * Whether `topics setup` has nothing left to write, at the repo's version.
 * @param root - The repo.
 * @returns The check.
 */
async function setupCheck(root: string): Promise<Check> {
  const said = ui.pieces.topics;
  const version = pinnedFlow(root);
  if (!canSetUp(version)) return { name: NAME, status: "info", detail: said.checkNeedsFlow(SETUP_SINCE) };
  const { report } = await setup(root, version, ["--dry-run"]);
  if (report === null) return { name: NAME, status: "fail", detail: said.checkUnread(toolText(root, [`${FLOW_PACKAGE}@${version}`, "topics", "setup", "--dry-run"])) };
  return report.changes.length === 0 ? { name: NAME, status: "ok", detail: said.upToDate } : { name: NAME, status: "fail", detail: said.checkMissing(report.changes) };
}

/**
 * The note that says how to register the checkout on this computer, if it is not, or why the flow cannot tell.
 * @param root - The repo.
 * @returns The check, or nothing if it is registered or there is nothing to register.
 */
async function registerChecks(root: string): Promise<Check[]> {
  const version = pinnedFlow(root);
  if (!canRegister(root, version)) return [];
  const said = ui.pieces.topics;
  const command = registerText(root, version);
  const { report, reason } = await register(root, version, ["--dry-run"], true);
  if (report !== null && !isPending(report)) return [];
  const detail = report === null ? said.notRegistered(reason, command) : said.checkUnregistered(report.was, command);
  return [{ name: `${NAME}: register`, status: "info", detail }];
}

/**
 * Whether the repo's topics are set up, and what only gets noted: the missing skill, a push
 * hook or CI that does not run the check, a checkout not registered on this computer, and the
 * lint plugin.
 * @param root - The repo.
 * @returns The checks; none without `docs/topics/`.
 * @example (await topicsChecks(root))[0].status // "ok"
 */
export async function topicsChecks(root: string): Promise<Check[]> {
  if (!hasTopics(root)) return [];
  const said = ui.pieces.topics;
  const checks: Check[] = [await setupCheck(root)];
  if (lacksSkill(root)) checks.push({ name: `${NAME}: skill`, status: "info", detail: said.noSkill });
  if (!runsCheck(root, hookFile(root))) checks.push({ name: `${NAME}: hook`, status: "info", detail: said.checkNoHook });
  if (!workflows(root).some((path) => runsCheck(root, path))) checks.push({ name: `${NAME}: CI`, status: "info", detail: said.checkNoCi });
  return [...checks, ...(await registerChecks(root)), ...linterChecks(root)];
}
