/**
 * @file The Mac app of the topics panel, which `apply` offers in a terminal. It is only
 * installed: nothing is opened nor left running. The answer no is kept for every repo in
 * `~/.config/agent-kitchen/computer.json`, and `apply --ask-again` asks again.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { isObject } from "./repo.js";

/** The command that installs it, always with the latest panel. */
export const APP_INSTALL = ["topics-board@latest", "app", "install"];

/** The folder of agent-kitchen's settings of this computer, the one `board.json` is in. */
export function settingsFolder(): string {
  const xdg = process.env.XDG_CONFIG_HOME;
  return join(xdg !== undefined && isAbsolute(xdg) ? xdg : join(process.env.HOME || homedir(), ".config"), "agent-kitchen");
}

/** What is kept of this computer; empty if it is missing or cannot be used. */
function kept(): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(readFileSync(join(settingsFolder(), "computer.json"), "utf8"));
    return isObject(value) ? value : {};
  } catch {
    return {};
  }
}

/**
 * Whether this is a Mac of a person without the app.
 * @returns False too in CI.
 * @example lacksApp() // true
 */
export function lacksApp(): boolean {
  const isPerson = process.platform === "darwin" && ["", "0", "false"].includes(process.env.CI ?? "");
  return isPerson && !existsSync(join(process.env.HOME || homedir(), "Applications", "Topics Board.app"));
}

/**
 * Whether the person said no to the app.
 * @returns True if so.
 * @example saidNoToApp() // false
 */
export function saidNoToApp(): boolean {
  return kept().app === false;
}

/**
 * Keeps whether the person wants the app.
 * @param wants - The answer.
 * @example keepAppAnswer(false)
 */
export function keepAppAnswer(wants: boolean): void {
  if (saidNoToApp() === !wants) return;
  const file = join(settingsFolder(), "computer.json");
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, `${JSON.stringify({ ...kept(), app: wants }, null, 2)}\n`, { mode: 0o600 });
}
