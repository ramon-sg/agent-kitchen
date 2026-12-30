/** @file What `apply` runs on the person's computer after the repo's steps, if the person chose it. */
import { homedir } from "node:os";
import { type ComputerPlan, publishLink } from "../computer.js";
import type { Output } from "../output.js";
import type { Progress } from "../progress.js";
import { runStep } from "../run-step.js";
import { stepLabel, ui } from "../texts/index.js";

/**
 * Runs what the person chose for the computer. If the panel fails, the rest waits for it.
 * @param plan - It.
 * @param progress - How progress is shown.
 * @param out - Where to write.
 * @returns What failed, as the interface names it.
 * @example await runComputer(plan, progress, out) // []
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
