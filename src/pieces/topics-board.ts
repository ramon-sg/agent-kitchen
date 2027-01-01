/**
 * @file The topics panel of this computer (`topics-board`), which is not of the repo.
 * agent-kitchen never updates nor starts it, and only installs its Mac app if the person says yes: `apply` leaves its scripts in
 * package.json (see scripts.ts) and says how to use them, and that one is open if so.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { lacksApp, settingsFolder } from "../board-app.js";
import type { Check } from "../piece.js";
import { isObject, packageManager, readJson } from "../repo.js";
import { repoMode } from "../tools.js";
import { ui } from "../texts/index.js";
import { flowVersion } from "./issue-flow.js";
import { canSetUp, hasTopics } from "./topics.js";

/** The check's name, and the panel's in its answer. */
export const NAME = "topics-board";

const DEFAULT_PORT = 4790;
const TIMEOUT_MS = 2000;

/** The `port` of the board's config, or the default if the file does not give a usable one. */
function boardPort(): number {
  try {
    const { port } = JSON.parse(readFileSync(join(settingsFolder(), "board.json"), "utf8"));
    return Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : DEFAULT_PORT;
  } catch {
    return DEFAULT_PORT;
  }
}

/** The port the panel is open in, or null if it is not. */
async function openPort(): Promise<number | null> {
  const port = boardPort();
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) });
    const body: unknown = await response.json();
    return response.ok && isObject(body) && body.name === NAME && body.ok === true ? port : null;
  } catch {
    return null;
  }
}

/**
 * That the panel is open, for a repo with topics. A closed one is as usual, so it is not told.
 * @param topics - Whether the repo has topics.
 * @returns The check, if it is open.
 * @example (await topicsBoardChecks(true))[0]?.status // "ok"
 */
export async function topicsBoardChecks(topics: boolean): Promise<Check[]> {
  const port = topics ? await openPort() : null;
  return port === null ? [] : [{ name: NAME, status: "ok", detail: ui.pieces.topicsBoard.answers(port) }];
}

/**
 * How to use the panel, for the end of `apply`: how to open it, how to have its Mac app if it
 * is missing and, if one is open, how to turn it off.
 * @param root - The repo.
 * @returns The lines; none in a repo without topics.
 * @example await boardUse(root) // ["Panel de temas: ábrelo con 'bun run board' …"]
 */
export async function boardUse(root: string): Promise<string[]> {
  const scripts = readJson(root, "package.json")?.scripts;
  const has = (script: string): boolean => isObject(scripts) && /\btopics-board@/.test(String(scripts[script]));
  // Without them, only a repo where topics can be set up: the folder alone may be of something else.
  if (!hasTopics(root) || (!has("board") && !(repoMode(root).kind === "runner" && canSetUp(flowVersion(root))))) return [];
  const command = (script: string, args: string): string => (has(script) ? `${packageManager(root)} run ${script}` : `npx ${NAME} ${args}`);
  const said = ui.pieces.topicsBoard;
  return [said.use(command("board", "serve")), ...(lacksApp() ? [said.app(command("board:app", "app install"))] : []), ...((await openPort()) === null ? [] : [said.isOpen(command("board:off", "off"))])];
}
