/**
 * @file `agent-kitchen doctor`: whether each piece the repo has works, with the doctor of each
 * tool at the repo's own version: the version of skills-manager agent-kitchen needs, the
 * issue flow (and its skills at its tag),
 * `skills-manager check`, the version `.claude/cloud.json` pins, claude-repo-guard, and, in a
 * repo with topics, `issue-flow topics setup --dry-run` and, from 0.9.0, `topics register --dry-run`. It changes nothing. A piece the repo does not have, or a newer release, is only noted, and so is
 * a missing rule in AGENTS.md. A piece the repo decided against (`.agents/kitchen.json`) is
 * only noted, and its tool is not asked (topics then says nothing at all). It ends in a block with Kuro that says whether some
 * check failed. A repo with `.agents/runner.json` also gets one line for its runner; one whose
 * runner.json cannot be used ends in the error block. On macOS with the topics panel installed, it
 * also notes whether it answers.
 */
import { colorOn, paint, show } from "../banner.js";
import { readDecisions } from "../decisions.js";
import { type Output, warn } from "../output.js";
import type { Check } from "../piece.js";
import { agentsMdChecks, NAME as AGENTS_MD } from "../pieces/agents-md.js";
import { cloudChecks, NAME as CLOUD } from "../pieces/cloud.js";
import { guardChecks, NAME as GUARD } from "../pieces/guard.js";
import { issueFlowChecks, NAME as FLOW } from "../pieces/issue-flow.js";
import { runnerChecks } from "../pieces/runner.js";
import { NAME as SKILLS, skillsChecks } from "../pieces/skills.js";
import { skillsManagerChecks } from "../pieces/skills-manager.js";
import { linterChecks, NAME as LINTER } from "../pieces/linter.js";
import { hasTopics, NAME as TOPICS, topicsChecks } from "../pieces/topics.js";
import { topicsBoardChecks } from "../pieces/topics-board.js";
import { mainCheckout } from "../repo.js";
import { repoMode } from "../tools.js";
import { ui } from "../texts/index.js";

/** The mark of each check's status, and its color on a terminal (green, red, dim). */
const MARKS: Record<Check["status"], [mark: string, color: number]> = { ok: ["✓", 32], fail: ["✗", 31], info: ["·", 2] };

/**
 * Checks the repo; see the file's header.
 * @param cwd - Where it runs.
 * @param out - Where to write.
 * @returns 0 if nothing failed, 1 if something did.
 * @throws KitError outside a checkout or with a broken file.
 * @example await doctor(process.cwd(), out)
 */
export async function doctor(cwd: string, out: Output): Promise<number> {
  const root = mainCheckout(cwd, "agent-kitchen doctor");
  repoMode(root); // an unusable runner.json stops here, before any tool runs
  const saved = readDecisions(root);
  for (const warning of saved?.warnings ?? []) warn(out, warning);
  /** The checks of a piece, or a note if the repo left it out. */
  const unless = (name: string, run: () => Promise<Check[]>): Promise<Check[]> =>
    saved?.pieces[name] === false ? Promise.resolve([{ name, status: "info", detail: ui.status.offByRepo }]) : run();
  const checks = [...runnerChecks(root), ...(await Promise.all([skillsManagerChecks(root), unless(FLOW, () => issueFlowChecks(root)), unless(SKILLS, () => skillsChecks(root)), unless(CLOUD, () => cloudChecks(root)), unless(GUARD, () => guardChecks(root)), saved?.pieces[TOPICS] === false ? Promise.resolve([]) : topicsChecks(root), topicsBoardChecks(saved?.pieces[TOPICS] !== false && hasTopics(root)), unless(AGENTS_MD, () => agentsMdChecks(root)), Promise.resolve(saved?.pieces[LINTER] === false ? [] : linterChecks(root))])).flat()];
  const color = colorOn(out, "stdout");
  for (const check of checks) {
    const [mark, code] = MARKS[check.status];
    out.stdout(`${paint(mark, code, color)} ${check.name}: ${check.detail}\n`);
  }
  const failed = checks.filter((check) => check.status === "fail").length;
  show(out, failed === 0 ? { mood: "ok", title: ui.doctor.allOk } : { mood: "error", title: ui.doctor.failed(failed) }, root);
  return failed > 0 ? 1 : 0;
}
