/** @file Runs one step, of the repo or of the person's computer, and shows how it went. */
import { KitError, type Output } from "./output.js";
import type { Context, Step } from "./piece.js";
import type { Progress } from "./progress.js";
import { download, failedOutput } from "./tools.js";

/**
 * Runs one step and shows how it went: its notes, and what to do if it failed.
 * @param root - The repo.
 * @param step - The step.
 * @param progress - How progress is shown.
 * @param out - Where to write.
 * @returns Whether it worked.
 * @throws What the step throws that is not a KitError.
 * @example await runStep(root, step, progress, out) // true
 */
export async function runStep(root: string, step: Step, progress: Progress, out: Output): Promise<boolean> {
  const notes: string[] = [];
  const failures: string[] = [];
  const context: Context = {
    root,
    note: (text) => notes.push(text),
    fail: (text, output) => failures.push(`  ${text}\n${output === undefined ? "" : failedOutput(output)}`),
  };
  progress.start(step.text);
  let ok: boolean;
  try {
    await Promise.all(step.downloads.map((spec) => download(root, spec)));
    ok = await step.run(context);
  } catch (error) {
    if (!(error instanceof KitError)) {
      progress.stop(step.text, false);
      throw error;
    }
    failures.push(`  ${error.message}\n`);
    ok = false;
  }
  progress.stop(step.text, ok);
  for (const note of notes) out.stdout(`  · ${note}\n`);
  for (const failure of failures) out.stderr(failure);
  return ok;
}
