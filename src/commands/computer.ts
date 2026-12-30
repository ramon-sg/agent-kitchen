/**
 * @file What runs on the person's computer: the end of an `apply` that offered it, and
 * `agent-kitchen apply --computer`, which does only that, in any folder, and asks again for
 * what the person said no to.
 */
import { homedir } from "node:os";
import { show } from "../banner.js";
import { askComputer, BOARD_PACKAGE, type ComputerPlan, hasComputer, keepAnswers, leftToPerson, publishLink } from "../computer.js";
import { askYesNo } from "../menu.js";
import type { Output } from "../output.js";
import { type Progress, progressFor } from "../progress.js";
import { runStep } from "../run-step.js";
import { npmLatest, setVerbose } from "../tools.js";
import { stepLabel, ui } from "../texts/index.js";

/**
 * Runs what the person chose for the computer. If the panel fails, the rest waits for it.
 * @param plan - It.
 * @param progress - How progress is shown.
 * @param out - Where to write.
 * @returns What failed, as the interface names it.
 */
export async function runComputer(plan: ComputerPlan, progress: Progress, out: Output): Promise<string[]> {
  if (plan.steps.length > 0) out.stdout(`\n${ui.computer.heading}\n`);
  const failed: string[] = [];
  for (const step of plan.steps) {
    if (await runStep(homedir(), step, progress, out)) continue;
    failed.push(stepLabel(step));
    if (step.text.kind !== "board-app") return failed;
  }
  if (plan.link !== null && !(await publishLink(plan.link, out))) failed.push(ui.computer.linkHeading);
  return failed;
}

/**
 * Runs `agent-kitchen apply --computer`.
 * @param verbose - Whether the tools' output goes to the terminal.
 * @param out - Where to write and ask; it has a terminal.
 * @returns 0, or 1 if something failed, the person cancelled or there is no Mac or npm.
 * @example await computer(false, out)
 */
export async function computer(verbose: boolean, out: Output): Promise<number> {
  const end = (mood: "ok" | "error", title: string, lines: string[] = []): number => {
    show(out, { mood, title, lines }, process.cwd());
    return mood === "ok" ? 0 : 1;
  };
  if (!hasComputer()) return end("error", ui.computer.onlyMac);
  if ((await npmLatest(BOARD_PACKAGE)) === null) return end("error", ui.computer.npmDown);
  setVerbose(verbose);
  const plan = await askComputer({ confirm: askYesNo, again: true });
  if (plan === null) return end("error", ui.nothingChanged);
  keepAnswers(plan, out);
  const failed = await runComputer(plan, progressFor(out, verbose), out);
  const idle = plan.steps.length === 0 && plan.link === null;
  return end(failed.length === 0 ? "ok" : "error", idle ? ui.computer.nothing : ui.summary(failed), leftToPerson());
}
