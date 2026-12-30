/**
 * @file doctor's check of the topics panel of this computer (`topics-board`), which is not of
 * the repo: on macOS, with its LaunchAgent in HOME, whether it answers on its port. Without it,
 * a repo with topics gets a note with how to install it, unless the person said no.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Check } from "../piece.js";
import { BOARD_AGENT, computerState, hasComputer } from "../computer.js";
import { ui } from "../texts/index.js";

/** The check's name, and the panel's in its answer. */
export const NAME = "topics-board";

const DEFAULT_PORT = 4790;
const TIMEOUT_MS = 2000;
const STATUS_COMMAND = "npx topics-board service status";

/** The `port` of the board's config, or the default if the file does not give a usable one. */
function boardPort(home: string): number {
  try {
    const { port } = JSON.parse(readFileSync(join(home, ".config", "agent-kitchen", "board.json"), "utf8"));
    return Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : DEFAULT_PORT;
  } catch {
    return DEFAULT_PORT;
  }
}

/** What is on the port: the panel, something else, or nothing that answers (the panel down). */
async function probe(port: number): Promise<"panel" | "other" | "silent"> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(`http://127.0.0.1:${port}/api/health`, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) });
    text = await response.text();
  } catch {
    return "silent";
  }
  try {
    const body = JSON.parse(text);
    if (body?.name !== NAME) return "other";
    return response.ok && body.ok === true ? "panel" : "silent";
  } catch {
    return "other";
  }
}

/**
 * Whether the installed panel answers; a failure is only noted.
 * @param topics - Whether the repo has topics.
 * @returns The check; none without the panel in a repo without topics.
 * @example (await topicsBoardChecks(true))[0]?.status // "ok"
 */
export async function topicsBoardChecks(topics: boolean): Promise<Check[]> {
  const home = process.env.HOME;
  if (process.platform !== "darwin" || !home) return [];
  if (!existsSync(join(home, BOARD_AGENT))) return topics && hasComputer() && !computerState().declined.includes("panel") ? [{ name: NAME, status: "info", detail: ui.pieces.topicsBoard.missing }] : [];
  const port = boardPort(home);
  const said = ui.pieces.topicsBoard;
  const found = await probe(port);
  if (found === "panel") return [{ name: NAME, status: "ok", detail: said.answers(port) }];
  return [{ name: NAME, status: "info", detail: (found === "other" ? said.portTaken : said.silent)(port, STATUS_COMMAND) }];
}
