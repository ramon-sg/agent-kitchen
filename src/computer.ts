/**
 * @file What `apply` offers for the person's computer and not for the repo: the topics panel
 * (`topics-board`), its address for the phone and its Mac app. Each is a question of its own,
 * only in a terminal on macOS and never with `--yes` or in CI. A no is kept in
 * `~/.config/agent-kitchen/computer.json`, for every repo; `apply --ask-again` asks again.
 * agent-kitchen only runs the panel's own commands, which own their files.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import type { Output } from "./output.js";
import type { Step } from "./piece.js";
import { isObject } from "./repo.js";
import { ui } from "./texts/index.js";
import { compareVersions, isRelease, npmLatest, personalText, runPersonal } from "./tools.js";

/** The panel on npm, and its piece's name in the steps. */
const BOARD_PACKAGE = "topics-board";

/** The panel's LaunchAgent, from the home folder. */
export const BOARD_AGENT = join("Library", "LaunchAgents", "com.ramon-sg.topics-board.plist");

/** The first version of the panel with a page for each repo. */
const PAGES_SINCE = "0.2.0";

/** The things a person can say no to. */
type Thing = "panel" | "link" | "app";
const THINGS: Thing[] = ["panel", "link", "app"];

/** What the computer has. */
export interface ComputerState {
  /** The version of the installed panel; "" if it cannot be read, null without a panel. */
  panel: string | null;
  /** Whether the panel publishes its address. */
  link: boolean;
  app: boolean;
  tailscale: boolean;
  /** What the person said no to. */
  declined: Thing[];
}

/** What to do on the computer. */
export interface ComputerPlan {
  steps: Step[];
  /** The panel's version this run works with; null if it did not have to look. */
  version: string | null;
  /** The version whose `link` to run, or null. */
  link: string | null;
  /** Everything the person has said no to, if this run changed it: see keepAnswers. */
  declined: Thing[] | null;
}

/** Asks a yes or no; null if the person cancelled. */
export type Confirm = (message: string, initial: boolean) => Promise<boolean | null>;

/** The home folder. */
const homeOf = (env: NodeJS.ProcessEnv): string => env.HOME || homedir();

/** The folder of agent-kitchen's settings of this computer, the one `board.json` is in. */
function settingsFolder(env: NodeJS.ProcessEnv): string {
  const xdg = env.XDG_CONFIG_HOME;
  return join(xdg !== undefined && isAbsolute(xdg) ? xdg : join(homeOf(env), ".config"), "agent-kitchen");
}

/** A JSON object of the computer, or an empty one if it is missing or cannot be used. */
function readObject(file: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(readFileSync(file, "utf8"));
    return isObject(value) ? value : {};
  } catch {
    return {};
  }
}

/** Where the panel looks for `tailscale` besides PATH and two folders of the home. */
const BIN_FOLDERS = ["/opt/homebrew/bin", "/usr/local/bin"];

/** Whether a program is in PATH. */
function inPath(name: string, env: NodeJS.ProcessEnv): boolean {
  return (env.PATH ?? "").split(":").some((folder) => folder !== "" && existsSync(join(folder, name)));
}

/**
 * Whether agent-kitchen may offer things for this computer: a Mac, and not a CI.
 * @param env - The environment.
 * @returns True if so.
 * @example hasComputer(process.env) // true
 */
export function hasComputer(env: NodeJS.ProcessEnv = process.env): boolean {
  return process.platform === "darwin" && ["", "0", "false"].includes(env.CI ?? "");
}

/**
 * What the computer has, read from the disk.
 * @param env - The environment.
 * @returns It.
 * @example computerState().panel // "0.1.0"
 */
export function computerState(env: NodeJS.ProcessEnv = process.env): ComputerState {
  const home = homeOf(env);
  const settings = settingsFolder(env);
  const { version } = readObject(join(home, "Library", "Application Support", BOARD_PACKAGE, "current", "package.json"));
  const { declined } = readObject(join(settings, "computer.json"));
  return {
    panel: existsSync(join(home, BOARD_AGENT)) ? (typeof version === "string" ? version : "") : null,
    link: readObject(join(settings, "board.json")).tailscale === true,
    app: existsSync(join(home, "Applications", "Topics Board.app")),
    tailscale: inPath("tailscale", { PATH: [env.PATH ?? "", ...BIN_FOLDERS, join(home, ".local", "bin"), join(home, ".bun", "bin")].join(":") }),
    declined: Array.isArray(declined) ? THINGS.filter((thing) => declined.includes(thing)) : [],
  };
}

/**
 * Keeps what the person said no to, once no question is left that could cancel the run.
 * @param plan - What askComputer gave.
 * @param out - Where to say how to change it.
 * @param env - The environment.
 * @example keepAnswers(plan, out)
 */
export function keepAnswers(plan: ComputerPlan, out: Output, env: NodeJS.ProcessEnv = process.env): void {
  const { declined } = plan;
  if (declined === null) return;
  const before = computerState(env).declined;
  const file = join(settingsFolder(env), "computer.json");
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, `${JSON.stringify({ ...readObject(file), declined }, null, 2)}\n`, { mode: 0o600 });
  if (declined.some((thing) => !before.includes(thing))) out.stdout(`${ui.computer.remembered}\n`);
}

/**
 * A step that runs a command of the panel quietly.
 * @param text - What it does.
 * @param version - The panel's version.
 * @param args - The command.
 * @returns The step.
 */
function boardStep(text: Step["text"], version: string, args: string[]): Step {
  const spec = `${BOARD_PACKAGE}@${version}`;
  return {
    piece: BOARD_PACKAGE,
    checked: true,
    downloads: [],
    text,
    run: async (context) => {
      const ran = await runPersonal(spec, args);
      if (!ran.ok) context.fail(ui.pieces.common.failed(`${BOARD_PACKAGE} ${args.join(" ")}`, personalText(spec, args)), ran.output);
      else for (const line of ran.warnings) context.note(line);
      return ran.ok;
    },
  };
}

/** What the questions need. */
export interface AskOptions {
  confirm: Confirm;
  /** Ask also what the person said no to (`--ask-again`). */
  again: boolean;
  env?: NodeJS.ProcessEnv;
  /** The computer's state and the panel's latest version; read if left out. */
  state?: ComputerState;
  latest?: string | null;
}

/**
 * Asks, one by one, for what the computer lacks: the panel (or its update), its address for
 * the phone if there is Tailscale, and its app. The panel is asked only to run in the background:
 * without that, the person opens it with `board:start`, and the link and the app serve it too.
 * Nothing is installed nor kept here.
 * @param options - See AskOptions.
 * @returns What to do, or null if the person cancelled.
 * @example (await askComputer({ confirm, again: false }))?.steps.length // 1
 */
export async function askComputer(options: AskOptions): Promise<ComputerPlan | null> {
  const { confirm, again, env = process.env } = options;
  const state = options.state ?? computerState(env);
  const said = ui.computer;
  const plan: ComputerPlan = { steps: [], version: state.panel, link: null, declined: null };
  const declined = new Set(state.declined);
  const wants = (thing: Thing): boolean => again || !state.declined.includes(thing);
  // With the link on, a repo that is new in the panel shows its page: see linkToShow.
  if (state.panel === null && !state.link && !hasQuestions(again, env, state)) return plan;
  const latest = options.latest === undefined ? await npmLatest(BOARD_PACKAGE) : options.latest;
  if (latest === null) return plan;

  /** Asks for one thing and notes the answer; null if the person cancelled. */
  const ask = async (thing: Thing, message: string, initial: boolean): Promise<boolean | null> => {
    const answer = await confirm(message, initial);
    if (answer === true) declined.delete(thing);
    if (answer === false) declined.add(thing);
    return answer;
  };

  let version = state.panel ?? latest;
  let updates = false;
  if (state.panel === null) {
    const answer = wants("panel") ? await ask("panel", said.askPanel, false) : false;
    if (answer === null) return null;
    if (answer) plan.steps.push(boardStep({ kind: "board-install", version: latest }, latest, ["service", "install"]));
  } else if (!isRelease(state.panel) || compareVersions(latest, state.panel) > 0) {
    const answer = await confirm(said.askUpdate(state.panel || "?", latest, state.app), true);
    if (answer === null) return null;
    updates = answer;
    if (answer) plan.steps.push(boardStep({ kind: "board-update", from: state.panel || null, to: latest }, latest, ["service", "install"]));
  }
  if (updates || !isRelease(version)) version = latest;
  plan.version = version;

  // The setting is on also when publishing failed, so `--ask-again` offers it again.
  if (state.tailscale && (again || !state.link) && wants("link")) {
    const answer = await ask("link", said.askLink, true);
    if (answer === null) return null;
    if (answer) plan.link = version;
  }
  if (!state.app && wants("app")) {
    const answer = await ask("app", said.askApp, false);
    if (answer === null) return null;
    if (answer) plan.steps.push(boardStep({ kind: "board-app", version }, version, ["app", "install"]));
  } else if (state.app && updates) plan.steps.push(boardStep({ kind: "board-app", version }, version, ["app", "install"]));

  const kept = THINGS.filter((thing) => declined.has(thing));
  if (kept.join() !== state.declined.join()) plan.declined = kept;
  return plan;
}

/** A path without links nor `~`, or as it is if it does not exist. */
function realPath(path: string, env: NodeJS.ProcessEnv): string {
  const whole = path.startsWith("~/") ? join(homeOf(env), path.slice(2)) : path;
  try {
    return realpathSync(whole);
  } catch {
    return whole;
  }
}

/**
 * The name a checkout has in the panel's settings, where `issue-flow topics register` notes it.
 * @param root - The checkout.
 * @param env - The environment.
 * @returns `owner/name`, or null if it is not there.
 * @example repoOnBoard("/code/widgets") // "acme/widgets"
 */
export function repoOnBoard(root: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const { repos } = readObject(join(settingsFolder(env), "board.json"));
  const here = realPath(root, env);
  return Object.entries(isObject(repos) ? repos : {}).find(([, repo]) => isObject(repo) && typeof repo.path === "string" && realPath(repo.path, env) === here)?.[0] ?? null;
}

/**
 * The version whose `link` shows the repo's page when the person was not asked for the link
 * because it is already on: the repo is new in the panel, or the panel now has a page for each.
 * @param plan - What askComputer gave.
 * @param isNew - Whether this run added the repo to the panel.
 * @param env - The environment.
 * @returns The version, or null if there is nothing new to show.
 * @example linkToShow(plan, true) // "0.2.0"
 */
export function linkToShow(plan: ComputerPlan, isNew: boolean, env: NodeJS.ProcessEnv = process.env): string | null {
  if (plan.link !== null) return plan.link;
  const { link, declined } = computerState(env);
  // A no to the link wins, also over a setting that is still on.
  if ((plan.declined ?? declined).includes("link")) return null;
  const { version } = plan;
  const update = plan.steps.map(({ text }) => text).find((text) => text.kind === "board-update");
  if (!link || version === null || !isRelease(version) || compareVersions(version, PAGES_SINCE) < 0) return null;
  const gotPages = update !== undefined && (update.from === null || !isRelease(update.from) || compareVersions(update.from, PAGES_SINCE) < 0);
  return isNew || gotPages ? version : null;
}

/**
 * Whether something of this computer is still to be asked, by what is on the disk.
 * @param again - Ask also what the person said no to (`--ask-again`).
 * @param env - The environment.
 * @param state - What the computer has.
 * @returns True if so.
 * @example hasQuestions(false) // true
 */
export function hasQuestions(again: boolean, env: NodeJS.ProcessEnv = process.env, state: ComputerState = computerState(env)): boolean {
  const open = (thing: Thing): boolean => again || !state.declined.includes(thing);
  return (state.panel === null && open("panel")) || (state.tailscale && !state.link && open("link")) || (!state.app && open("app"));
}

/**
 * Publishes the panel for the phone, with its address and QR straight on the terminal: the
 * page of the repo, if the panel has one for each.
 * @param version - The panel's version.
 * @param repo - The repo's name in the panel, or null if it is not there.
 * @param out - Where to write.
 * @returns Whether it worked.
 */
export async function publishLink(version: string, repo: string | null, out: Output): Promise<boolean> {
  const spec = `${BOARD_PACKAGE}@${version}`;
  out.stdout(`\n${ui.computer.linkHeading}\n`);
  const args = ["link", ...(repo !== null && isRelease(version) && compareVersions(version, PAGES_SINCE) >= 0 ? ["--repo", repo] : [])];
  const { ok } = await runPersonal(spec, args, true);
  if (!ok) out.stderr(`  ${ui.pieces.common.failed(`${BOARD_PACKAGE} link`, personalText(spec, args))}\n`);
  return ok;
}

/**
 * What only the person can do on this computer, with the command or the page.
 * @param env - The environment.
 * @returns The lines; none if nothing is missing.
 * @example leftToPerson() // ["gh no tiene sesión: corre 'gh auth login'"]
 */
export function leftToPerson(env: NodeJS.ProcessEnv = process.env): string[] {
  const said = ui.computer;
  const lines: string[] = [];
  if (!inPath("gh", env)) lines.push(said.noGh);
  else if (spawnSync("gh", ["auth", "status"], { env, stdio: "ignore", timeout: 10_000 }).status === 1) lines.push(said.noGhSession);
  if (hasComputer(env)) {
    const state = computerState(env);
    if (state.panel !== null && !state.tailscale && !state.declined.includes("link")) lines.push(said.noTailscale);
  }
  return lines;
}
