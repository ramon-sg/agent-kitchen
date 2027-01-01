/**
 * @file `agent-kitchen apply [--yes] [--dry-run] [--pr | --here] [--verbose] [--skip <piece>,...]`:
 * the one command that changes the repo (and, for now, also the bare `agent-kitchen`).
 * First it settles where to work: `--pr` in a clone of `origin/<base>` that ends in a PR in
 * draft (see pr-clone.ts), `--here` in the person's checkout, leaving the changes uncommitted.
 * In a terminal, without either, it asks; with `--yes` or without a terminal, or without an
 * origin, it works here. Here it warns if the checkout has changes or is behind its upstream.
 * Then it looks at each piece (the move of a legacy repo to `.agents/runner.json`, the version
 * of skills-manager, the issue flow, agent-cloud-kit, claude-repo-guard, the skills, topics, the
 * rule in AGENTS.md) with
 * every lookup at once, shows what the repo has, and offers the steps that install what is
 * missing or update what is behind. In a terminal it asks first, all in one go: everything
 * suggested, or pick the steps and the skills; whether to replace the repo's own skills.
 * While the person answers, the tools download. Then the steps run in order (skills-manager
 * first, since the flow moves its skills with it; the skills and topics after the flow, since
 * they follow its version), one line each, with the
 * tools' output only when one fails; one that fails does not stop the rest. With `--yes`
 * it does what is suggested without asking (and keeps the repo's own skills); without a
 * terminal it only shows the steps. Here, it installs at the end if the steps changed
 * package.json. In the clone it always installs (the repo's hooks may need node_modules),
 * commits, pushes and opens the PR, also when the only change is the decisions file below;
 * if a step, the install or the commit fails, nothing is pushed and the clone is kept.
 * What the repo decided of each piece, in `.agents/kitchen.json`, is respected: a piece set to
 * false is left out as with `--skip`, and one with no decision is marked as new. Without
 * asking (`--yes` or no terminal), a new piece that is not installed is left out for the run.
 * In a terminal, once the person has answered, the pieces without a decision get one and the
 * file is written; `--yes`, `--dry-run` and `--skip` never write it.
 * `--pieces` (terminal only, not with `--yes` or `--dry-run`) first asks which pieces the repo
 * uses, writes all of them to the file, and then goes on as usual.
 * `--ask-again` (terminal only) offers also what the repo left out by a no: every step goes
 * in one list, the ones left out unticked.
 * In a terminal, with the rest of the questions, it also asks whether to prepare the
 * cloud. A run of `--pr` registers the person's checkout at its end. The topics panel is never
 * installed nor started: the run ends by saying how to open it (pieces/topics-board.ts).
 * The run ends in a block with Kuro (banner.ts): how it went and what is left to do.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { type Block, show } from "../banner.js";
import { DECIDABLE, decide, DECISIONS, off, readDecisions, type Saved, undecided, writeDecisions } from "../decisions.js";
import { behindUpstream, baseBranch, changedPaths, cloneFromOrigin, originUrl, publish, removeClone } from "../pr-clone.js";
import { askNoBun, askPath, askPieces, askPlace, askReplace, askSkills, askSteps, askYesNo, type Place } from "../menu.js";
import { KitError, type Output, UsageError, warn } from "../output.js";
import { FLOW_PACKAGE, type PieceStatus, SKILLS_MANAGER as SKILLS_MANAGER_PACKAGE, SKILLS_MANIFEST, type Step } from "../piece.js";
import { cloudPrepared, cloudStatus, NAME as CLOUD } from "../pieces/cloud.js";
import { guardStatus, NAME as GUARD } from "../pieces/guard.js";
import { issueFlowStatus, NAME as FLOW } from "../pieces/issue-flow.js";
import { keepOwn, NAME as SKILLS, ownInPick, skillsStatus } from "../pieces/skills.js";
import { agentsMdStatus, NAME as AGENTS_MD } from "../pieces/agents-md.js";
import { linterStatus, NAME as LINTER } from "../pieces/linter.js";
import { hasTopics, NAME as TOPICS, registerAfterPr, topicsStatus } from "../pieces/topics.js";
import { APP_INSTALL, keepAppAnswer, lacksApp, saidNoToApp } from "../board-app.js";
import { boardUse } from "../pieces/topics-board.js";
import { NAME as SKILLS_MANAGER, skillsManagerStatus } from "../pieces/skills-manager.js";
import { MOVED_PIECES, NAME as RUNNER, runnerStatus } from "../pieces/runner.js";
import { dependencyEntries, dependencyVersion, mainCheckout, ownDependencies, packageManager, packageText, readJson } from "../repo.js";
import { download, failedOutput, isExactVersion, previewRunner, repoMode, runInstall, runShown, setVerbose, toolText } from "../tools.js";
import { CLOUD_CONFIG, CLOUD_PACKAGE, GUARD_MANIFEST, toolVersion } from "../runner-mode.js";
import { commitLine, DECISIONS_LINE, runnerLine } from "../commit-texts.js";
import { chooseRunner, RUNNER_FILE, type Runner, writeRunnerConfig } from "@ramon-sg/runner";
import { type Progress, progressFor } from "../progress.js";
import { runStep } from "../run-step.js";
import { scriptsStep } from "../scripts.js";
import { phrases, stepLabel, ui } from "../texts/index.js";

/** Options of the command. */
export interface SyncOptions {
  cwd: string;
  yes: boolean;
  dryRun: boolean;
  verbose: boolean;
  skip: string[];
  /** Work in a clone of origin and open a PR. */
  pr: boolean;
  /** Work in the checkout, leaving the changes uncommitted. */
  here: boolean;
  /** Ask which pieces the repo uses, save the answer, then go on as usual. */
  pieces: boolean;
  /** Ask again for what the repo said no to. */
  askAgain: boolean;
  /** Force the runner: a new repo starts with it, a legacy repo moves with it, a repo in runner mode changes to it. */
  runner?: Runner;
}

/** The kinds of the steps `--runner` makes: the move, and the change or rewrite of a repo in runner mode. */
const RUNNER_CHANGES = ["runner-change", "runner-rewrite"];
const RUNNER_STEPS = ["runner-migrate", ...RUNNER_CHANGES];

/** Every piece, in the order its steps run: the move to runner.json first, so the rest run after it. */
const PIECES = [RUNNER, SKILLS_MANAGER, FLOW, CLOUD, GUARD, SKILLS, TOPICS, AGENTS_MD, LINTER];

/**
 * The names `--skip` takes.
 * @returns The pieces' names.
 * @example pieceNames() // ["runner", "skills-manager", "issue-flow", "agent-cloud-kit", "claude-repo-guard", "skills", "topics", "agents-md", "linter"]
 */
export function pieceNames(): string[] {
  return [...PIECES];
}

/**
 * Each piece's status, with every lookup at once. skills-manager, the guard's step and the
 * rule in AGENTS.md depend on whether the flow is about to be installed (it writes
 * package.json), so they wait for the flow's status, as topics does for the version the flow
 * ends at. While the move to runner.json is offered,
 * the tools it moves offer no step of their own: it takes each one to its latest.
 * @param root - The repo.
 * @param skip - The pieces left out.
 * @param runnerOption - The runner `--runner` names, if it did.
 * @returns The statuses, in the pieces' order.
 */
async function statusesOf(root: string, skip: string[], runnerOption?: Runner): Promise<PieceStatus[]> {
  const flow = skip.includes(FLOW) ? null : issueFlowStatus(root);
  const flowComing = (flow ?? Promise.resolve(null)).then((status) => status !== null && !status.installed && status.steps.length > 0);
  const skillsManager = skip.includes(SKILLS_MANAGER) ? null : flowComing.then((coming) => skillsManagerStatus(root, !skip.includes(SKILLS), coming));
  const cloud = skip.includes(CLOUD) ? null : cloudStatus(root);
  const skills = skip.includes(SKILLS) ? null : skillsStatus(root, !skip.includes(FLOW));
  const guard = skip.includes(GUARD) ? null : flowComing.then((coming) => guardStatus(root, coming));
  // The version the flow ends this run at, if it installs or updates it.
  const flowTarget = (flow ?? Promise.resolve(null)).then((status) => status?.steps.flatMap(({ text }) => (text.kind === "flow-install" ? [text.version] : text.kind === "flow-update" ? [text.to] : []))[0] ?? null);
  const topics = skip.includes(TOPICS) ? null : flowTarget.then((coming) => topicsStatus(root, coming));
  const agentsMd = skip.includes(AGENTS_MD) ? null : flowComing.then((coming) => agentsMdStatus(root, coming));
  const runner = skip.includes(RUNNER) ? null : runnerStatus(root, skip, runnerOption);
  const linter = skip.includes(LINTER) ? null : linterStatus(root);
  const [moving, ...rest] = await Promise.all([runner, skillsManager, flow, cloud, guard, skills, topics, agentsMd, linter]);
  // In runner mode, finishing a move cut short runs last, after the tools it left without an entry; a change of runner runs first, so the other steps already use the new one.
  const changing = moving?.steps.some((step) => step.text.kind === "runner-change" || step.text.kind === "runner-rewrite") === true;
  const statuses = (moving?.installed === true && !changing ? [...rest, moving] : [moving, ...rest]).flatMap((status) => status ?? []);
  if (moving === null || !moving.steps.some((step) => step.text.kind === "runner-migrate")) return statuses;
  for (const status of statuses.filter((each) => MOVED_PIECES.includes(each.name) && each.steps.length > 0)) {
    status.steps = [];
    if (status.installed) status.state += ui.pieces.runner.movedByRunner;
  }
  return statuses;
}

/**
 * Prints what the repo has of each piece, in the pieces' order, and the pieces the repo
 * decided not to have, with how to change that.
 * @param statuses - The pieces' statuses.
 * @param decidedOff - The pieces left out by the repo's decision.
 * @param out - Where to write.
 */
function printStatus(statuses: PieceStatus[], decidedOff: string[], out: Output): void {
  const width = Math.max(...statuses.map((status) => status.name.length), ...decidedOff.map((name) => name.length));
  const stateWidth = Math.max(...statuses.map((status) => status.state.length));
  out.stdout(`\n${ui.status.heading}\n`);
  for (const name of PIECES) {
    for (const status of statuses.filter((each) => each.name === name)) out.stdout(`  ${status.name.padEnd(width)}  ${status.state.padEnd(stateWidth)}  · ${status.summary}\n`);
    if (decidedOff.includes(name)) out.stdout(`  ${name.padEnd(width)}  ${ui.status.offByRepo}\n`);
  }
  if (decidedOff.length > 0) out.stdout(`\n${ui.status.changePieces(DECISIONS)}\n`);
  out.stdout("\n");
}

/**
 * Settles the pieces without a decision and writes the file, unless nothing changed or
 * nothing was decided.
 * @param root - The repo.
 * @param saved - What was read, or null if there is no file.
 * @param statuses - What each piece found.
 * @param chosen - The steps the person picked.
 * @param commits - Whether the run ends in a PR, so the file need not be committed by hand.
 * @param out - Where to write.
 * @returns True if the file was written.
 */
function saveDecisions(root: string, saved: Saved | null, statuses: PieceStatus[], chosen: Step[], commits: boolean, out: Output): boolean {
  const previous = saved?.pieces ?? {};
  // A no only changes if one of its steps was picked (--ask-again).
  const kept = Object.fromEntries(Object.entries(previous).map(([name, value]) => [name, value || chosen.some((step) => step.piece === name)]));
  const pieces = decide(statuses, chosen, kept);
  const same = Object.keys(pieces).length === Object.keys(previous).length && Object.entries(pieces).every(([name, value]) => previous[name] === value);
  if (Object.keys(pieces).length === 0 || (saved !== null && same)) return false;
  writeDecisions(root, pieces, saved?.raw ?? {});
  out.stdout(savedMessage(commits));
  return true;
}

/**
 * The closing line when no step ran, which must not contradict a file written in this run.
 * @param why - "leave" if the person left without changing anything, "none" if they picked no steps.
 * @param wrote - Whether the decisions file was written in this run.
 * @returns The line, with its newline.
 * @example noStepsMessage("none", true) // "No elegiste pasos; solo guardé qué piezas usa el repo.\n"
 */
export function noStepsMessage(why: "leave" | "none", wrote: boolean): string {
  return `${ui.noSteps(why, wrote)}\n`;
}

/**
 * The line that says the decisions were saved.
 * @param commits - Whether the run ends in a PR, so the file need not be committed by hand.
 * @returns The line.
 */
function savedMessage(commits: boolean): string {
  return `${ui.saved(DECISIONS, commits)}\n`;
}

/**
 * What the commit of `--pr` lists: the steps that worked, and the decisions file if this
 * run wrote it, in the commit's texts (not the interface's).
 * @param done - The steps that worked.
 * @param wrote - Whether the decisions file was written in this run.
 * @param runner - The runner of the runner.json this run created, if it did.
 * @returns The lines.
 * @example commitLabels([], true) // ["Guardar qué piezas usa el repo en .agents/kitchen.json"]
 */
export function commitLabels(done: Pick<Step, "text">[], wrote: boolean, runner: string | null = null): string[] {
  const lines = [...(runner === null ? [] : [runnerLine(runner)]), ...done.map((step) => commitLine(step.text))];
  return wrote ? [...lines, DECISIONS_LINE] : lines;
}

/**
 * The pieces `--pieces` asks about, and those ticked at the start. Topics and the linter's
 * rules are left out where the repo cannot have them yet and has not decided on them: an unticked box would write a no, and the
 * piece would never show as new.
 * @param saved - What was read, or null if there is no file.
 * @param statuses - What each piece found.
 * @returns The names to list, and the ticked ones.
 * @example pieceChoices(null, []).names // ["issue-flow", "agent-cloud-kit", "claude-repo-guard", "skills", "agents-md"]
 */
export function pieceChoices(saved: Saved | null, statuses: Pick<PieceStatus, "name" | "installed">[]): { names: string[]; ticked: string[] } {
  const names = DECIDABLE.filter((name) => ![TOPICS, LINTER].includes(name) || saved?.pieces[name] !== undefined || statuses.some((status) => status.name === name));
  const ticked = names.filter((name) => saved?.pieces[name] === true || (saved?.pieces[name] === undefined && statuses.some((status) => status.name === name && status.installed)));
  return { names, ticked };
}

/**
 * Asks which pieces the repo uses and writes the answer for each one asked about.
 * @param root - The repo.
 * @param saved - What was read, or null if there is no file.
 * @param commits - Whether the run ends in a PR.
 * @param out - Where to write.
 * @returns False if the person cancelled.
 */
async function choosePieces(root: string, saved: Saved | null, commits: boolean, out: Output): Promise<boolean> {
  out.stdout(`${ui.checking}\n`);
  // No skip here: an installed, undecided piece passed in --skip still starts ticked.
  const statuses = await statusesOf(root, []);
  const { names, ticked } = pieceChoices(saved, statuses);
  const picked = await askPieces(names, ticked);
  if (picked === null) return false;
  writeDecisions(root, Object.fromEntries(names.map((name) => [name, picked.includes(name)])), saved?.raw ?? {});
  out.stdout(savedMessage(commits));
  return true;
}

/**
 * Leaves the repo's own skills out of a step's pick, saying so.
 * @param root - The repo.
 * @param step - A step that installs skills.
 * @param out - Where to write.
 */
function keepOwnSkills(root: string, step: Step, out: Output): void {
  if (step.skills === undefined) return;
  const own = ownInPick(root, step.skills);
  if (own.length === 0) return;
  Object.assign(step.skills, keepOwn(step.skills, own));
  out.stdout(`${ui.ownSkillsKept(own)}\n`);
}

/**
 * Asks, for a step that installs skills, which ones, and whether to replace the repo's own.
 * @param root - The repo.
 * @param step - The step.
 * @param chooseSkills - Whether to show the skills menu, or keep the step's pick.
 * @returns False if the person cancelled.
 */
async function askAboutSkills(root: string, step: Step, chooseSkills: boolean): Promise<boolean> {
  const pick = step.skills;
  if (pick === undefined) return true;
  if (chooseSkills) {
    const picked = await askSkills(pick.candidates, pick.picked.length > 0 ? pick.picked : pick.candidates.map((candidate) => candidate.id));
    if (picked === null) return false;
    pick.picked = picked;
  }
  const own = ownInPick(root, pick);
  if (own.length === 0) return true;
  const replace = await askReplace(own);
  if (replace === null) return false;
  if (replace) pick.replace = own;
  else Object.assign(pick, keepOwn(pick, own));
  return true;
}

/**
 * The suggested steps, plus the ones with a question of their own that get a yes.
 * @param steps - The steps offered.
 * @returns Them in their order, or null if the person cancelled.
 */
async function askAlone(steps: Step[]): Promise<Step[] | null> {
  const chosen: Step[] = [];
  for (const step of steps) {
    const wanted = step.asks === undefined ? step.checked : await askYesNo(step.asks, false);
    if (wanted === null) return null;
    if (wanted) chosen.push(step);
  }
  return chosen;
}

/**
 * The steps to run: the suggested ones with `--yes`, what the person picks in a terminal,
 * or none (only shown) with `--dry-run` or without a terminal.
 * @param root - The repo.
 * @param steps - The steps offered.
 * @param options - The options.
 * @param out - Where to write.
 * @returns The steps, "leave" if the person chose to leave, or null if nothing should run (only shown, or cancelled).
 */
async function chooseSteps(root: string, steps: Step[], options: SyncOptions, out: Output): Promise<Step[] | "leave" | null> {
  const suggested = steps.filter((step) => step.checked);
  if (options.yes) {
    for (const step of suggested) keepOwnSkills(root, step, out);
    return suggested;
  }
  if (options.dryRun || !out.interactive) {
    out.stdout(`${ui.suggested(options.dryRun)}\n${steps.map((step) => `  [${step.checked ? "x" : " "}] ${stepLabel(step)}\n`).join("")}`);
    return null;
  }
  for (const step of suggested) for (const spec of step.downloads) void download(root, spec);
  // With only questions of their own left, there is no menu to show first.
  const path = options.askAgain ? "pick" : steps.every((step) => step.asks !== undefined) ? "all" : await askPath(suggested.length);
  if (path === null || path === "leave") return path;
  const chosen = path === "all" ? await askAlone(steps) : await askSteps(steps);
  if (chosen === null) return null;
  for (const step of chosen) {
    if (!(await askAboutSkills(root, step, path === "pick"))) return null;
  }
  return chosen;
}

/** Where the run works: the checkout, or a clone of origin that ends in a PR. */
type Workplace = { kind: "here"; root: string } | { kind: "pr"; root: string; repo: string; base: string; keep: boolean };

/**
 * Settles where to work: the flag, or the person's answer in a terminal, or the checkout.
 * @param root - The repo.
 * @param options - The options.
 * @param out - Where to write and ask.
 * @returns The place, or null if the person cancelled.
 * @throws KitError with `--pr` and no origin.
 */
async function choosePlace(root: string, options: SyncOptions, out: Output): Promise<Place | null> {
  if (options.pr) {
    if (originUrl(root) === null) throw new KitError(ui.cli.prNeedsOrigin);
    return "pr";
  }
  if (options.here || options.yes || options.dryRun || !out.interactive || originUrl(root) === null) return "here";
  return askPlace(baseBranch(root));
}

/**
 * Warns about what the checkout already has before working on it: changes that will mix with
 * the run's, or a branch behind its upstream.
 * @param root - The repo.
 * @param out - Where to write.
 */
function warnHere(root: string, out: Output): void {
  const changed = changedPaths(root);
  if (changed.length > 0) warn(out, ui.here.dirty(changed));
  const behind = behindUpstream(root);
  if (behind > 0) warn(out, ui.here.behind(behind));
}

/**
 * Runs the command; see the file's header.
 * @param options - The options.
 * @param out - Where to write and ask.
 * @returns 0, or 1 if a step failed or the person cancelled.
 * @throws KitError outside the main checkout or with a broken file; UsageError for an unknown piece.
 * @example await sync({ cwd, yes: false, dryRun: true, verbose: false, skip: [], pr: false, here: false, pieces: false, askAgain: false }, out)
 */
export async function sync(options: SyncOptions, out: Output): Promise<number> {
  const unknown = options.skip.find((name) => !pieceNames().includes(name));
  if (unknown !== undefined) throw new UsageError(ui.cli.unknownPiece(unknown, pieceNames()));
  if (options.yes && options.dryRun) throw new UsageError(ui.cli.yesAndDryRun);
  if (options.pr && options.here) throw new UsageError(ui.cli.prAndHere);
  if (options.askAgain && (options.yes || options.dryRun || options.pieces)) throw new UsageError(ui.cli.askAgainAlone);
  if (options.askAgain && !out.interactive) throw new UsageError(ui.cli.askAgainNeedsTerminal);
  if (options.pieces && (options.yes || options.dryRun)) throw new UsageError(ui.cli.piecesAlone);
  if (options.pieces && !out.interactive) throw new UsageError(ui.cli.piecesNeedsTerminal);
  const root = mainCheckout(options.cwd, "agent-kitchen apply");
  repoMode(root); // an unusable runner.json stops the run here, before anything is asked or changed
  setVerbose(options.verbose);
  try {
    return await syncIn(root, options, out);
  } finally {
    previewRunner(null);
  }
}

/**
 * The rest of the command, once the repo is known and usable.
 * @param root - The repo.
 * @param options - The options.
 * @param out - Where to write and ask.
 * @returns 0, or 1 if a step failed or the person cancelled.
 */
async function syncIn(root: string, options: SyncOptions, out: Output): Promise<number> {
  const place = await choosePlace(root, options, out);
  if (place === null) {
    out.stdout(`${ui.nothingChanged}\n`);
    return 1;
  }
  const beyond: Beyond = { app: null, cloud: false, left: false };
  if (place === "here") {
    if (!options.dryRun) warnHere(root, out);
    const code = await applyIn({ kind: "here", root }, options, beyond, out);
    return finishBeyond(root, place, options, beyond, code, out);
  }
  const base = baseBranch(root);
  out.stdout(`${ui.cloning(base)}\n`);
  const work: Workplace = { kind: "pr", root: cloneFromOrigin(root, base), repo: root, base, keep: false };
  try {
    const code = await applyIn(work, options, beyond, out);
    // The steps only saw the clone: the checkout is what this computer has to know.
    if (code === 0 && !beyond.left && !topicsOff(options, readDecisions(work.root))) {
      const said = await registerAfterPr(work.root, root);
      if (said !== null) out.stdout(`  · ${said}\n`);
    }
    return await finishBeyond(root, place, options, beyond, code, out);
  } finally {
    if (!work.keep) removeClone(work.root);
  }
}

/** What a run does beyond the repo's files, asked with the rest of the questions. */
interface Beyond {
  /** Whether to install the panel's Mac app; null if it was not asked. */
  app: boolean | null;
  /** Whether to prepare the repo for the cloud at the end. */
  cloud: boolean;
  /** Whether the run ended with nothing to do by the person's choice, or only showed the steps. */
  left: boolean;
}

/**
 * Whether topics are out of this run.
 * @param options - The options.
 * @param saved - The repo's decisions.
 * @returns True if so.
 */
function topicsOff(options: SyncOptions, saved: Saved | null): boolean {
  return options.skip.includes(TOPICS) || saved?.pieces[TOPICS] === false;
}

/**
 * Asks for what goes beyond the repo's files: the panel's Mac app, if the repo has topics and
 * the Mac lacks it, and preparing the cloud, for a run in the checkout of a repo that is not
 * prepared yet.
 * @param work - Where the run works.
 * @param beyond - Where the answers go.
 * @param cloud - Whether the repo ends the run with agent-cloud-kit.
 * @param app - Whether the app may be asked for.
 * @returns False if the person cancelled.
 */
async function askBeyond(work: Workplace, beyond: Beyond, cloud: boolean, app: boolean): Promise<boolean> {
  if (app && lacksApp()) {
    const answer = await askYesNo(ui.appAsk, true);
    if (answer === null) return false;
    beyond.app = answer;
  }
  if (cloud && work.kind === "here" && !cloudPrepared(work.root, baseBranch(work.root))) {
    const answer = await askYesNo(ui.cloudAsk, false);
    if (answer === null) return false;
    beyond.cloud = answer;
  }
  return true;
}

/**
 * Says how to use the topics panel and what is left to the person, after the repo's steps, and
 * does what was asked beyond its files. The cloud goes last, since it takes the terminal, and only if the steps worked.
 * @param root - The checkout.
 * @param where - Where the run worked.
 * @param options - The options.
 * @param beyond - What was asked.
 * @param code - How the repo's steps ended.
 * @param out - Where to write.
 * @returns The exit code of the whole run.
 */
async function finishBeyond(root: string, where: Place, options: SyncOptions, beyond: Beyond, code: number, out: Output): Promise<number> {
  if (beyond.left) return code;
  if (beyond.app !== null) keepAppAnswer(beyond.app);
  let worked = code;
  if (beyond.app === true && code === 0) {
    out.stdout(`\n${ui.appStarting}\n`);
    if (!(await runShown(root, APP_INSTALL))) worked = 1;
  }
  // In a clone, the scripts are in the checkout only once the PR is merged.
  const use = where === "here" && !topicsOff(options, readDecisions(root)) ? await boardUse(root) : [];
  if (use.length > 0) out.stdout(`${use.join("\n")}\n`);
  const left = out.interactive ? leftToPerson() : [];
  if (left.length > 0) out.stdout(`\n${ui.leftToYou.heading}\n${left.map((line) => `  · ${line}\n`).join("")}`);
  const prepare = beyond.cloud && code === 0 ? cloudPrepare(root) : null;
  if (prepare === null) return worked;
  out.stdout(`\n${ui.cloudStarting}\n`);
  return (await runShown(root, prepare)) ? worked : 1;
}

/**
 * What only the person can do, with the command or the page.
 * @returns The lines; none if nothing is missing.
 */
function leftToPerson(): string[] {
  const { error, status } = spawnSync("gh", ["auth", "status"], { stdio: "ignore", timeout: 10_000 });
  if ((error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") return [ui.leftToYou.noGh];
  return status === 1 ? [ui.leftToYou.noGhSession] : [];
}

/**
 * Whether the repo is new to the kitchen: no runner.json and none of the tools or the skills
 * in the places a legacy repo keeps them. It reads the disk only, before any piece is looked at:
 * the pieces' own lookups would run legacy versions of the tools (with npx, which a repo that
 * is about to run on Bun may not have), and `--skip` or the repo's decisions cannot hide a tool.
 * @param root - The repo.
 * @returns True if it should be born in runner mode.
 */
function isNewRepo(root: string): boolean {
  if (repoMode(root).kind !== "legacy") return false;
  const pkg = readJson(root, "package.json");
  if ([FLOW_PACKAGE, SKILLS_MANAGER_PACKAGE].some((name) => dependencyVersion(pkg, name) !== null)) return false;
  return [CLOUD_CONFIG, GUARD_MANIFEST, SKILLS_MANIFEST].every((file) => readJson(root, file) === null);
}

/**
 * Settles the runner of a new repo: Bun if it is installed; without it, the person's answer in
 * a terminal, else Node with a warning. With `--dry-run` nothing is written or asked: the repo
 * only pretends to have that runner, so the pieces show what the real run would do.
 * Otherwise `.agents/runner.json` is written, so every tool installs in runner mode.
 * @param root - The repo.
 * @param asks - Whether there is a terminal to ask in.
 * @param dryRun - Whether to write nothing.
 * @param out - Where to write.
 * @param forced - The runner `--runner` names: it is used as it is, with no look at Bun and no question.
 * @returns The runner, or null if the person chose to leave.
 */
async function startRunnerMode(root: string, asks: boolean, dryRun: boolean, out: Output, forced?: Runner): Promise<Runner | null> {
  const chosen = forced === undefined ? await chooseRunner(asks ? { ask: askNoBun } : {}) : { runner: forced, warning: null };
  if (chosen === null) return null;
  if (chosen.warning !== null) warn(out, chosen.warning);
  if (dryRun) {
    previewRunner(chosen.runner);
    out.stdout(`${ui.runnerWillWrite(RUNNER_FILE, chosen.runner)}\n`);
  } else writeRunnerConfig(root, { runner: chosen.runner, tools: {}, extra: {} });
  return chosen.runner;
}

/**
 * Looks at the pieces, asks, runs the steps and ends as the place says.
 * @param work - Where to work.
 * @param options - The options.
 * @param beyond - Where what goes beyond the repo is noted.
 * @param out - Where to write and ask.
 * @returns 0, or 1 if a step failed or the person cancelled.
 */
async function applyIn(work: Workplace, options: SyncOptions, beyond: Beyond, out: Output): Promise<number> {
  const { root } = work;
  const pr = work.kind === "pr";
  let saved = readDecisions(root);
  let wrote = false;
  for (const warning of saved?.warnings ?? []) warn(out, warning);
  if (options.pieces) {
    if (!(await choosePieces(root, saved, pr, out))) {
      beyond.left = true;
      out.stdout(`${ui.nothingChanged}\n`);
      return 0;
    }
    saved = readDecisions(root);
    wrote = true;
  }
  // What the repo said no to is offered again with --ask-again, unticked.
  const declined = off(saved);
  const skip = [...options.skip, ...(options.askAgain ? [] : declined)];
  const asks = out.interactive && !options.yes && !options.dryRun;
  // Until the run has something to do: with --dry-run, without a terminal or if the person leaves, it stays so.
  beyond.left = !asks && !options.yes;
  const saves = asks && options.skip.length === 0;
  if (out.interactive) out.stdout(`${ui.checking}\n`);
  // A new repo is written in runner mode before the pieces are looked at, so none of them works in legacy terms.
  let created: Runner | null = null;
  const agentsDir = join(root, dirname(RUNNER_FILE));
  const hadAgentsDir = existsSync(agentsDir);
  if (isNewRepo(root)) {
    created = await startRunnerMode(root, asks, options.dryRun, out, options.runner);
    if (created === null) {
      out.stdout(`${ui.nothingChanged}\n`);
      return 1;
    }
  }
  // The file this run wrote is only worth keeping if a step runs: a run that ends without one leaves nothing behind.
  const wroteRunner = created !== null && !options.dryRun;
  const dropRunner = (): void => {
    if (!wroteRunner) return;
    rmSync(join(root, RUNNER_FILE), { force: true });
    // The folder goes too when this run made it for the file and nothing else landed in it.
    if (!hadAgentsDir && readdirSync(agentsDir).length === 0) rmSync(agentsDir, { recursive: true });
  };
  // A new repo was just written with its runner: nothing in it is there to rewrite.
  const forced = created === null ? options.runner : undefined;
  let statuses = await statusesOf(root, skip, forced);
  if (saved !== null && !asks && !options.dryRun) {
    const left = undecided(saved).filter((name) => statuses.some((status) => status.name === name && !status.installed));
    if (left.length > 0) {
      skip.push(...left);
      statuses = await statusesOf(root, skip, forced);
      out.stdout(`${ui.undecided(left)}\n`);
    }
  }
  if (saved !== null) {
    const fresh = undecided(saved);
    for (const status of statuses.filter((each) => fresh.includes(each.name))) {
      status.state += ui.fresh;
      for (const step of status.steps) step.fresh = true;
    }
  }
  if (options.runner !== undefined && created === null && !statuses.some((status) => status.steps.some((step) => RUNNER_STEPS.includes(step.text.kind)))) {
    const state = statuses.find((status) => status.name === RUNNER)?.state;
    warn(out, ui.runnerIgnored(skip.includes(RUNNER) ? ui.runnerIgnoredSkipped : (state ?? ui.runnerIgnoredNone)));
  }
  // A repo that said no to topics sees nothing of them.
  printStatus(statuses, (options.askAgain ? [] : declined).filter((name) => name !== TOPICS && !options.skip.includes(name)), out);
  // The end of a move cut short runs last, after the steps that pin what it waits for.
  const all = statuses.flatMap((status) => status.steps);
  for (const step of all) if (declined.includes(step.piece)) step.checked = false;
  // The scripts go after everything that writes or takes them out.
  const scripts = scriptsStep(root, statuses, !skip.includes(TOPICS));
  const steps = [...all.filter((step) => step.text.kind !== "runner-finish"), ...all.filter((step) => step.text.kind === "runner-finish"), ...(scripts === null ? [] : [scripts])];
  const progress = progressFor(out, options.verbose);
  // The next step for the cloud, said at the end of a run in the checkout; read then, since a step may install it.
  const cloud = (): Pick<Block, "next"> => (work.kind === "here" && !options.dryRun && !beyond.cloud ? cloudNext(root, skip) : {});
  // In a clone, a run that only wrote the decisions file still ends in a PR.
  const endWithoutSteps = async (title: string, lines: string[] = []): Promise<number> => {
    dropRunner();
    if (work.kind === "pr" && wrote) {
      out.stdout(`${[title, ...lines].join("\n")}\n`);
      return openPr(work, commitLabels([], true), [], progress, out);
    }
    show(out, { mood: "ok", title, lines, ...cloud() }, root);
    return 0;
  };
  const hasCloud = !skip.includes(CLOUD) && statuses.some((status) => status.name === CLOUD && status.installed);
  const offersApp = !topicsOff(options, saved) && (options.askAgain || !saidNoToApp());
  if (steps.length === 0) {
    if (asks && !(await askBeyond(work, beyond, hasCloud, offersApp && hasTopics(root)))) {
      beyond.left = true;
      dropRunner();
      if (wrote) return endWithoutSteps(ui.noSteps("leave", wrote));
      warn(out, ui.nothingChangedWarning);
      return 1;
    }
    if (saves) wrote = saveDecisions(root, saved, statuses, [], pr, out) || wrote;
    return endWithoutSteps(ui.upToDate);
  }
  let chosen = await chooseSteps(root, steps, options, out);
  // Leaving when nothing was suggested only says no to the optional steps.
  const leaves = chosen === null || (chosen === "leave" && steps.some((step) => step.checked));
  if (leaves) beyond.left = true;
  else if (asks) {
    const cloudComes = hasCloud || (Array.isArray(chosen) && chosen.some((step) => step.piece === CLOUD));
    const topicsCome = hasTopics(root) || (Array.isArray(chosen) && chosen.some((step) => step.piece === TOPICS));
    if (!(await askBeyond(work, beyond, cloudComes, offersApp && topicsCome))) {
      beyond.left = true;
      chosen = null;
    }
  }
  if (saves && Array.isArray(chosen)) wrote = saveDecisions(root, saved, statuses, chosen, pr, out) || wrote;
  if (chosen === "leave") return endWithoutSteps(ui.noSteps("leave", wrote));
  if (chosen === null) {
    dropRunner();
    if (wrote) return endWithoutSteps(ui.noSteps("leave", wrote));
    if (!options.dryRun && out.interactive) warn(out, ui.nothingChangedWarning);
    return options.dryRun || !out.interactive ? 0 : 1;
  }
  if (chosen.length === 0) return options.yes ? endWithoutSteps(ui.allSet, [ui.onlyOptional(steps.map(stepLabel))]) : endWithoutSteps(ui.noSteps("none", wrote));
  if (wroteRunner && created !== null) out.stdout(`${ui.runnerWritten(RUNNER_FILE, created)}\n`);
  const pkgBefore = packageText(root);
  const runnerBefore = existsSync(join(root, RUNNER_FILE));
  const failedSteps: Step[] = [];
  for (const step of chosen) {
    if (!(await runStep(root, step, progress, out))) failedSteps.push(step);
  }
  const failed = failedSteps.map(stepLabel);
  // A runner.json this run wrote, before the steps (a new repo) or in one (the move), is not committed yet.
  const moved = chosen.some((step) => step.piece === RUNNER && !RUNNER_CHANGES.includes(step.text.kind) && !failedSteps.includes(step));
  // A runner.json this run wrote, in a step that failed after writing it too.
  const runnerNew = wroteRunner || (!runnerBefore && existsSync(join(root, RUNNER_FILE)));
  if (work.kind === "pr") return openPr(work, commitLabels(chosen.filter((step) => !failedSteps.includes(step)), wrote, wroteRunner ? created : null), failed, progress, out, moved);
  const installFailed = packageText(root) !== pkgBefore && needsInstall(root, moved) ? !(await install(root, progress, out)) : false;
  if (installFailed) failed.push(phrases({ kind: "install-deps", manager: packageManager(root) }).menu);
  // Registering the checkout writes nothing in the repo: alone, it leaves nothing to commit.
  const nothingToCommit = !wrote && chosen.every((step) => step.text.kind === "topics-register");
  show(out, { mood: failed.length === 0 ? "ok" : "error", title: ui.summary(failed), lines: nothingToCommit ? [] : [ui.next(installFailed ? packageManager(root) : null), ...(runnerNew ? [ui.runnerLeft(RUNNER_FILE)] : [])], ...cloud() }, root);
  return failed.length === 0 ? 0 : 1;
}

/**
 * What to run next for the cloud, if agent-cloud-kit is installed and was not left out.
 * @param root - The repo.
 * @param skip - The pieces left out.
 * @returns The block's `next`, or nothing if the repo is already prepared.
 */
function cloudNext(root: string, skip: string[]): Pick<Block, "next"> {
  const args = skip.includes(CLOUD) || cloudPrepared(root, baseBranch(root)) ? null : cloudPrepare(root);
  return args === null ? {} : { next: { label: ui.cloudNext, command: toolText(root, args) } };
}

/**
 * The command that prepares the repo for the cloud.
 * @param root - The repo.
 * @returns The package and its arguments, or null without agent-cloud-kit.
 */
function cloudPrepare(root: string): string[] | null {
  const runnerMode = repoMode(root).kind === "runner";
  const version = runnerMode ? toolVersion(root, CLOUD_PACKAGE) : null;
  if (version !== null) return [`${CLOUD_PACKAGE}@${version}`, "prepare"];
  const config = readJson(root, ".claude/cloud.json");
  if (config === null) return null;
  // runner.json exists but does not pin it yet (a move cut short): the repo's runner, and the version cloud.json still has.
  if (runnerMode) return [typeof config.version === "string" && isExactVersion(config.version) ? `${CLOUD_PACKAGE}@${config.version}` : CLOUD_PACKAGE, "prepare"];
  return [CLOUD_PACKAGE, "prepare"];
}

/**
 * Whether the repo's install is worth running: in runner mode the tools run through `bun x` or
 * npx, so only dependencies of the repo's own need node_modules. Without runner.json, always.
 * After the `runner` piece's step (the move, or its end), any dependency entry package.json
 * keeps counts, an ecosystem tool used as a library included: that step kept its lockfile.
 * @param root - The repo.
 * @param moved - Whether the `runner` piece's step worked in this run.
 * @returns Whether to install.
 */
function needsInstall(root: string, moved = false): boolean {
  return repoMode(root).kind !== "runner" || ownDependencies(root).length > 0 || (moved && dependencyEntries(root, readJson(root, "package.json")).length > 0);
}

/**
 * Runs the repo's install with the same progress as a step, and shows its output if it fails.
 * @param root - The repo.
 * @param progress - How progress is shown.
 * @param out - Where to write.
 * @returns Whether it worked.
 */
async function install(root: string, progress: Progress, out: Output): Promise<boolean> {
  const text = { kind: "install-deps", manager: packageManager(root) } as const;
  progress.start(text);
  const installed = await runInstall(root, text.manager);
  progress.stop(text, installed.ok);
  if (!installed.ok) out.stderr(failedOutput(installed.output));
  return installed.ok;
}

/**
 * The end of a run in a clone: the install, the changes, the commit, the push and the PR.
 * Nothing is pushed if a step, the install or the commit failed; the clone is kept then.
 * @param work - The clone.
 * @param done - What the commit lists: the steps that worked, and the decisions file if written.
 * @param failed - The steps that failed, as the interface names them.
 * @param progress - How progress is shown, for the install.
 * @param out - Where to write.
 * @param moved - Whether the `runner` piece's step worked in this run (see needsInstall).
 * @returns 0, or 1 if a step, the install, git or the PR failed.
 */
async function openPr(work: Extract<Workplace, { kind: "pr" }>, done: string[], failed: string[], progress: Progress, out: Output, moved = false): Promise<number> {
  const end = (block: Block): void => show(out, block, work.root);
  const before = changedPaths(work.root);
  if (before.length === 0) {
    end({ mood: failed.length === 0 ? "ok" : "error", title: ui.summary(failed), lines: [ui.noChanges] });
    return failed.length === 0 ? 0 : 1;
  }
  if (failed.length > 0) {
    work.keep = true;
    end({ mood: "error", title: ui.summary(failed), lines: [ui.prNotOpened("step", work.root)] });
    return 1;
  }
  // A clone starts without node_modules, and the repo's hooks may need them.
  if (packageText(work.root) !== null && needsInstall(work.root, moved) && !(await install(work.root, progress, out))) {
    work.keep = true;
    end({ mood: "error", title: ui.summary([phrases({ kind: "install-deps", manager: packageManager(work.root) }).menu]), lines: [ui.prNotOpened("install", work.root)] });
    return 1;
  }
  // Only a changed package.json brings the lockfile along; an install that only rewrites it stays out.
  const paths = before.includes("package.json") ? changedPaths(work.root) : before;
  out.stdout(`\n${ui.changes}\n${paths.map((path) => `  ${path}`).join("\n")}\n`);
  const result = await publish(work.repo, work.root, { base: work.base, steps: done, paths });
  if (result.url !== undefined) {
    end({ mood: "ok", title: ui.pr.opened, rows: [["PR", result.url]] });
    return 0;
  }
  if (!result.pushed) work.keep = true;
  const next = result.command === undefined ? {} : { next: { label: ui.pr.byHand, command: result.command } };
  end({ mood: "error", title: result.problem ?? ui.summary([]), lines: [...result.details, ...(result.pushed ? [] : [ui.prNotOpened("git", work.root)])], ...next });
  return 1;
}
