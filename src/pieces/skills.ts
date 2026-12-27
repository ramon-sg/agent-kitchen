/**
 * @file The skills, through `skills-manager`: the flow's catalog (pinned to the flow's
 * version, because its skills call the CLI) and the general catalogs (each skill at its
 * own tag). agent-kitchen reads what the catalogs offer (`--candidates`), lets the person
 * pick before any step runs, and then installs the pick with `--select`, so
 * `skills-manager` asks nothing. The first time every skill comes ticked. Later it offers
 * to move the general skills to their catalog's latest tag, and, unticked, the skills a
 * catalog has that the repo does not take yet (ticked for the flow's, if it has none of them). The flow's skills move with the flow
 * (pieces/issue-flow.ts), never here.
 *
 * A skill the repo already has as its own (a folder the lock does not know) is replaced
 * only if the person allows it (`--replace`); `skills-manager` keeps its `project.md`.
 *
 * `skills-manager` does not link the skills where Claude looks for them: the install does it
 * after it, and a repo that already has skills gets a step of its own (skills-link.ts).
 */
import { type Candidate, type Check, type Context, FLOW_CATALOG, FLOW_PACKAGE, GENERAL_CATALOGS, type PieceStatus, SKILLS_MANIFEST, type SkillPick, type Step } from "../piece.js";
import { isObject, readJson } from "../repo.js";
import { catalogSkills, lockedSkills, manifestCatalogs, ownSkills, pinCatalog, skillsManagerSpec, updateSkills } from "../skills-files.js";
import { CLAUDE_SKILLS, linkSkills, skillsLink } from "../skills-link.js";
import { ui } from "../texts/index.js";
import { captureTool, compareVersions, latestTag, npmLatest, runTool, toolText } from "../tools.js";
import { flowVersion } from "./issue-flow.js";

/** The piece's name, as `--skip` takes it. */
export const NAME = "skills";

/** The skills picked when the catalogs cannot be read: the flow's, and the audit `close-pr` uses. */
const DEFAULT_SKILLS = [
  ...["github-issues", "start-issue", "close-pr", "pr-review-comments", "pr-worktree"].map((name) => `catalog:${FLOW_CATALOG}/${name}`),
  "catalog:ramon-sg/agent-skills/code-audit",
];

/** A release tag. */
const RELEASE_TAG = /^v\d+\.\d+\.\d+$/;

/**
 * The `--catalog` flags: the flow's at a version, if there is one, and the general ones.
 * @param flow - The flow's version, or null.
 * @returns The flags.
 */
function catalogArgs(flow: string | null): string[] {
  const catalogs = [...(flow === null ? [] : [`${FLOW_CATALOG}#v${flow}`]), ...GENERAL_CATALOGS];
  return catalogs.flatMap((catalog) => ["--catalog", catalog]);
}

/**
 * Reads one candidate of `--candidates`.
 * @param value - An item of its output.
 * @returns The candidate, or null if it is not one.
 */
function toCandidate(value: unknown): Candidate | null {
  if (!isObject(value) || typeof value.id !== "string" || typeof value.name !== "string") return null;
  const names = (field: unknown): string[] => (Array.isArray(field) ? field.map(String) : []);
  return {
    id: value.id,
    name: value.name,
    catalog: typeof value.catalog === "string" ? value.catalog : "",
    description: typeof value.description === "string" ? value.description : "",
    skills: names(value.skills),
    requires: names(value.requires),
  };
}

/**
 * Every skill some candidates bring: their own and what they require, all the way down,
 * as `skills-manager` follows it.
 * @param candidates - Every candidate offered.
 * @param ids - The candidates picked.
 * @returns The skills' names.
 * @example skillsOf(candidates, ["catalog:ramon-sg/issue-flow/close-pr"]) // ["close-pr", "pr-review-comments", "github-issues"]
 */
export function skillsOf(candidates: Candidate[], ids: string[]): string[] {
  const byName = new Map(candidates.map((candidate) => [candidate.name, candidate]));
  const found = new Set<string>();
  const pending = candidates.filter((candidate) => ids.includes(candidate.id)).flatMap((candidate) => [...candidate.skills, ...candidate.requires]);
  while (pending.length > 0) {
    const name = pending.pop();
    if (name === undefined || found.has(name)) continue;
    found.add(name);
    pending.push(...(byName.get(name)?.requires ?? []));
  }
  return [...found];
}

/**
 * The catalog of a candidate's id (`catalog:<owner>/<repo>/<name>`).
 * @param id - The id.
 * @returns The catalog, as owner/repo.
 */
function catalogOf(id: string): string {
  return id.replace(/^catalog:/, "").split("/").slice(0, 2).join("/");
}

/**
 * What the catalogs offer that the manifest does not take yet, as `skills-manager` lists it.
 * @param root - The repo.
 * @param flow - The flow's version whose catalog to read, or null.
 * @returns The candidates, or null if `skills-manager` could not tell.
 */
async function readCandidates(root: string, flow: string | null): Promise<Candidate[] | null> {
  const command = readJson(root, SKILLS_MANIFEST) === null ? "init" : "add";
  const result = await captureTool(root, [await skillsManagerSpec(root), command, "--candidates", ...catalogArgs(flow)], true);
  let found: unknown;
  try {
    found = JSON.parse(result?.out ?? "");
  } catch {
    return null;
  }
  if (!Array.isArray(found)) return null;
  return found.flatMap((item) => toCandidate(item) ?? []);
}

/**
 * The repo's own skills a pick would replace: each picked skill and what it requires.
 * @param root - The repo.
 * @param pick - The pick.
 * @returns Their names.
 * @example ownInPick(root, step.skills) // ["planning"]
 */
export function ownInPick(root: string, pick: SkillPick): string[] {
  return ownSkills(root, skillsOf(pick.candidates, pick.picked));
}

/**
 * Drops from a pick the skills that would replace one of the repo's own (or that require
 * one), for when the person does not allow replacing them.
 * @param pick - The pick.
 * @param own - The repo's own skills that stay.
 * @returns The pick without them.
 * @example keepOwn(pick, ["planning"]).picked
 */
export function keepOwn(pick: SkillPick, own: string[]): SkillPick {
  const picked = pick.picked.filter((id) => !skillsOf(pick.candidates, [id]).some((name) => own.includes(name)));
  return { ...pick, picked, replace: [] };
}

/**
 * Links the skills where Claude looks for them, if they are not.
 * @param context - Where it runs.
 * @returns Whether it could.
 */
function link(context: Context): boolean {
  try {
    if (linkSkills(context.root).kind === "elsewhere") context.note(ui.pieces.skills.linkedElsewhere(CLAUDE_SKILLS));
    return true;
  } catch (error) {
    context.fail(ui.pieces.skills.linkFailed(CLAUDE_SKILLS, error instanceof Error ? error.message : String(error)));
    return false;
  }
}

/**
 * Installs the picked skills with `--select`, replacing the own ones the person allowed.
 * @param context - Where it runs.
 * @param pick - What to install.
 * @returns Whether `skills-manager` worked, or true if nothing was picked.
 */
async function install(context: Context, pick: SkillPick): Promise<boolean> {
  const flow = flowVersion(context.root);
  const picked = flow === null ? pick.picked.filter((id) => catalogOf(id) !== FLOW_CATALOG) : pick.picked;
  if (picked.length < pick.picked.length) context.note(ui.pieces.skills.withoutFlow);
  if (picked.length === 0) {
    context.note(ui.pieces.skills.none);
    return true;
  }
  const spec = await skillsManagerSpec(context.root);
  const command = readJson(context.root, SKILLS_MANIFEST) === null ? "init" : "add";
  const args = [spec, command, ...catalogArgs(flow), "--select", picked.join(","), ...(pick.replace.length === 0 ? [] : ["--replace", pick.replace.join(",")])];
  const run = await runTool(context.root, args);
  if (!run.ok) {
    context.fail(ui.pieces.skills.installFailed(toolText(context.root, args)), run.output);
    return false;
  }
  const names = pick.candidates.filter((candidate) => picked.includes(candidate.id)).map((candidate) => candidate.name);
  context.note(names.length === 0 ? ui.pieces.skills.count(picked.length) : names.join(", "));
  if (pick.replace.length > 0) context.note(ui.pieces.skills.replaced(pick.replace));
  return link(context);
}

/**
 * The step that moves a general catalog's skills to its latest tag, if they are behind. A
 * catalog that follows a branch has no tag to move to, so it gets no step.
 * @param root - The repo.
 * @param catalog - The catalog.
 * @param ref - The ref the manifest pins it to, or null.
 * @returns The step, or null.
 */
async function updateStep(root: string, catalog: string, ref: string | null): Promise<Step | null> {
  if (ref !== null && !RELEASE_TAG.test(ref)) return null;
  const latest = await latestTag(catalog);
  if (latest === null) return null;
  const behind = catalogSkills(root, catalog).filter((skill) => skill.tag !== null && RELEASE_TAG.test(skill.tag) && compareVersions(latest, skill.tag.replace(/^v/, "")) > 0);
  if (behind.length === 0) return null;
  const from = [...new Set(behind.map((skill) => skill.tag ?? "?"))].join(", ");
  return {
    piece: NAME,
    checked: true,
    downloads: [await skillsManagerSpec(root)],
    text: { kind: "skills-update", catalog, from, to: latest, names: behind.map((skill) => skill.name) },
    run: async (context) => {
      if (ref !== null) pinCatalog(context.root, catalog, `v${latest}`);
      const failed = await updateSkills(context.root, behind.map((skill) => skill.name));
      if (failed === null) return true;
      context.fail(ui.pieces.skills.updateFailed(catalog, failed.command), failed.run.output);
      return false;
    },
  };
}

/**
 * The flow's version whose catalog to offer: the repo's, or the latest when the repo does
 * not have the flow yet (it is installed before the skills), unless the flow is left out.
 * @param root - The repo.
 * @param withFlow - Whether this run may install the flow.
 * @returns The version, or null if there is none.
 */
async function offeredFlow(root: string, withFlow: boolean): Promise<string | null> {
  return flowVersion(root) ?? (withFlow ? await npmLatest(FLOW_PACKAGE) : null);
}

/**
 * What the repo has of the skills, and the steps it can take.
 * @param root - The repo.
 * @param withFlow - Whether this run may install the flow (it is not left out with `--skip`).
 * @returns The piece's status.
 * @example (await skillsStatus(root, true)).state // "6 instaladas"
 */
export async function skillsStatus(root: string, withFlow: boolean): Promise<PieceStatus> {
  const said = ui.pieces.skills;
  const summary = said.summary;
  const flow = await offeredFlow(root, withFlow);
  const candidatesRead = readCandidates(root, flow);
  if (readJson(root, SKILLS_MANIFEST) === null) {
    const candidates = await candidatesRead;
    const fallback = DEFAULT_SKILLS.filter((id) => flow !== null || catalogOf(id) !== FLOW_CATALOG).map((id) => {
      const name = id.split("/").at(-1) ?? id;
      return { id, name, catalog: catalogOf(id), description: "", skills: [name], requires: [] };
    });
    const offered = candidates ?? fallback;
    const catalogs = [...new Set(offered.map((candidate) => candidate.catalog))];
    const skills = { candidates: offered, picked: offered.map((candidate) => candidate.id), replace: [] };
    const state = `${said.notInstalled}${candidates === null ? said.catalogsUnread : ""}`;
    return { name: NAME, summary, installed: false, state, steps: [{ piece: NAME, checked: true, downloads: [], text: { kind: "skills-install", count: offered.length, catalogs }, skills, run: (context) => install(context, skills) }] };
  }
  const general = manifestCatalogs(root).filter((source) => source.catalog !== FLOW_CATALOG);
  const steps = (await Promise.all(general.map((source) => updateStep(root, source.catalog, source.ref)))).flatMap((step) => step ?? []);
  const locked = lockedSkills(root);
  const candidates = await candidatesRead;
  const fresh = (candidates ?? []).filter((candidate) => locked[candidate.name] === undefined);
  const spec = await skillsManagerSpec(root);
  // A repo whose skills came before the flow has none of the flow's, and the flow does not work without them: those come ticked.
  const flowMissing = catalogSkills(root, FLOW_CATALOG).length === 0;
  for (const checked of [true, false]) {
    const offered = fresh.filter((candidate) => (flowMissing && candidate.catalog === FLOW_CATALOG) === checked);
    if (offered.length === 0) continue;
    const skills: SkillPick = { candidates: offered, picked: checked ? offered.map((candidate) => candidate.id) : [], replace: [] };
    steps.push({ piece: NAME, checked, downloads: [spec], text: { kind: "skills-add", names: offered.map((candidate) => candidate.name) }, skills, run: (context) => install(context, skills) });
  }
  const count = manifestCatalogs(root).reduce((total, source) => total + catalogSkills(root, source.catalog).length, 0);
  const behind = steps.filter((step) => step.text.kind === "skills-update").length;
  const unread = candidates === null ? said.catalogsUnread : "";
  const missing = skillsLink(root).kind;
  const unlinked = missing === "whole" || missing === "some";
  if (unlinked) steps.push({ piece: NAME, checked: true, downloads: [], text: { kind: "skills-link" }, run: (context) => Promise.resolve(link(context)) });
  return { name: NAME, summary, installed: true, state: `${said.installed(count, behind > 0)}${unlinked ? said.unlinked : ""}${unread}`, steps };
}

/**
 * Whether `skills-manager check` passes (disk, lock and manifest agree), and a note if Claude
 * does not see the skills.
 * @param root - The repo.
 * @returns The checks.
 * @example (await skillsChecks(root))[0].status // "ok"
 */
export async function skillsChecks(root: string): Promise<Check[]> {
  if (readJson(root, SKILLS_MANIFEST) === null) return [{ name: NAME, status: "info", detail: ui.pieces.skills.notInstalled }];
  const spec = await skillsManagerSpec(root);
  const result = await captureTool(root, [spec, "check"]);
  const missing = skillsLink(root).kind;
  const detail = missing === "elsewhere" ? ui.pieces.skills.linkedElsewhere(CLAUDE_SKILLS) : ui.pieces.skills.checkUnlinked(CLAUDE_SKILLS);
  const linked: Check[] = missing === "ok" ? [] : [{ name: `${NAME}: ${CLAUDE_SKILLS}`, status: "info", detail }];
  if (result?.status === 0) return [{ name: NAME, status: "ok", detail: ui.pieces.skills.checkOk }, ...linked];
  return [{ name: NAME, status: "fail", detail: ui.pieces.skills.checkFailed(toolText(root, [spec, "check"])) }, ...linked];
}
