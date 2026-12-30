/**
 * @file The shape of a catalog of the texts the person sees in the terminal. Every language
 * implements `Catalog`; the compiler then asks for every kind of step and every message, and a
 * test checks that the catalogs have the same keys. The interface uses `ui`; the commit, the PR
 * and what is written into the repo's files do not (see commit-texts.ts).
 */
import type { StepKind, StepOf } from "./step-text.js";

/** One step's texts, one per place it shows. */
export interface StepPhrases {
  /** In the menu and the lists of steps, as an order: "Actualizar issue-flow 0.2.7 → 0.3.0". */
  menu: string;
  /** While it runs: "Actualizando issue-flow de 0.2.7 a 0.3.0…". */
  doing: string;
  /** When it worked, saying what is left: "issue-flow actualizado de 0.2.7 a 0.3.0". */
  done: string;
}

/** The texts the pieces share: their states, notes and checks. */
export interface PieceTexts {
  notInstalled: string;
  /** A version that is the latest: "1.2.0, al día". */
  upToDate: (version: string) => string;
  /** A version with a newer one: "1.1.0, hay 1.2.0". */
  behind: (version: string, latest: string) => string;
  /** Added to a state when npm did not answer. */
  npmDown: string;
  /** A version in package.json that is not exact, which the piece leaves alone. */
  notExactKept: (spec: string) => string;
  /** The same, in doctor. */
  notExact: (spec: string) => string;
  /** In a legacy repo, a version in package.json that already reads `.agents/runner.json`, which the piece leaves alone. */
  readsRunner: (spec: string) => string;
  /** A package written into package.json. */
  inPackage: (name: string, version: string) => string;
  /** A package written into `.agents/runner.json`. */
  inRunner: (name: string, version: string) => string;
  alreadyFine: string;
  /** A tool that failed, with the command to run by hand. */
  failed: (what: string, command: string) => string;
  /** A tool's doctor that could not run, with the command to run by hand. */
  doctorFailed: (command: string) => string;
  /** A newer version, in doctor. */
  behindRun: (version: string, latest: string) => string;
}

/** Every text the person sees. */
export interface Catalog {
  /** Each kind of step's texts. */
  steps: { [K in StepKind]: (step: StepOf<K>) => StepPhrases };
  /** Added to a step of a piece the repo has not decided on yet. */
  fresh: string;
  /** The end line of a step that failed, from its menu text. */
  failed: (menu: string) => string;
  /** A duration, short: "0,4 s", "12 s", "1 min 5 s". */
  duration: (ms: number) => string;
  /** The line a long step prints while it runs, so it does not look stuck. */
  still: (elapsed: string) => string;
  /** The line before looking at the pieces. */
  checking: string;
  /** Nothing to install or update. */
  upToDate: string;
  /** With --yes and nothing suggested: the title. */
  allSet: string;
  /** With --yes and nothing suggested: the optional steps. */
  onlyOptional: (menus: string[]) => string;
  /** The heading of the steps listed without running them. */
  suggested: (dryRun: boolean) => string;
  /** The title of the end when every step worked or some failed. */
  summary: (failed: string[]) => string;
  /** What is left to do by hand after the steps, in the checkout; with the manager if its install failed. */
  next: (failedInstall: string | null) => string;
  /** The label of the step after apply when agent-cloud-kit is installed. */
  cloudNext: string;
  /** Whether to prepare the cloud at the end of this run. */
  cloudAsk: string;
  /** Before agent-cloud-kit takes the terminal. */
  cloudStarting: string;
  /** Nothing to do in the repo, but something on the computer. */
  repoUpToDate: string;
  /** What `apply` offers for the person's computer. */
  /** The panel's scripts whose name the repo already uses. */
  scriptsTaken: (names: string[]) => string;
  computer: {
    /** Said before the steps: the questions of the computer come after them. */
    later: string;
    askPanel: string;
    askUpdate: (from: string, to: string, app: boolean) => string;
    askLink: string;
    askApp: string;
    /** After a no: it is not asked again. */
    remembered: string;
    heading: string;
    linkHeading: string;
    /** The heading of what only the person can do. */
    leftToYou: string;
    noGh: string;
    noGhSession: string;
    noTailscale: string;
  };
  /** A new piece left out because no one was asked about it. */
  undecided: (names: string[]) => string;
  /** The repo's own skills left out of a pick. */
  ownSkillsKept: (names: string[]) => string;
  /** The decisions were saved. */
  saved: (file: string, commits: boolean) => string;
  /** The closing line when no step ran: the person left, or picked none. */
  noSteps: (why: "leave" | "none", wrote: boolean) => string;
  /** Nothing was changed. */
  nothingChanged: string;
  /** The line of a first run that writes runner.json: the runner chosen. */
  runnerWritten: (file: string, runner: string) => string;
  /** With --dry-run on a new repo: the real run will create the file. */
  runnerWillWrite: (file: string, runner: string) => string;
  /** At the end of a run in the checkout that created the file: it is not committed. */
  runnerLeft: (file: string) => string;
  /** `--runner` names the runner the repo already has. */
  runnerIgnored: (why: string) => string;
  /** Why `--runner` did nothing: the runner piece is left out, or the repo has no tool to move. */
  runnerIgnoredSkipped: string;
  runnerIgnoredNone: string;
  /** The same, as a warning after the program's name. */
  nothingChangedWarning: string;
  /** With --pr, before the clone: from which branch of origin. */
  cloning: (base: string) => string;
  /** With --pr, the heading of the files that go in the PR. */
  changes: string;
  /** With --pr, nothing changed. */
  noChanges: string;
  /** With --pr, why no PR was opened and where the changes stay. */
  prNotOpened: (why: "step" | "install" | "git", clone: string) => string;
  /** The table of what the repo has. */
  status: {
    heading: string;
    /** A piece the repo left out in `.agents/kitchen.json`. */
    offByRepo: string;
    /** How to change which pieces the repo uses. */
    changePieces: (file: string) => string;
  };
  /** The warnings before working in the checkout. */
  here: {
    dirty: (changed: string[]) => string;
    behind: (commits: number) => string;
  };
  /** The command line: its help, its errors and its warnings. */
  cli: {
    usage: (pieces: string[]) => string;
    /** A newer agent-kitchen on npm runs instead of this one. */
    handOver: (latest: string, own: string) => string;
    noCommand: (words: string) => string;
    doctorNoOptions: string;
    /** `--runner` with a value that is not a runner. */
    runnerValue: (value: string) => string;
    commitGone: string;
    /** `agent-kitchen` without a subcommand. */
    bare: string;
    lang: (source: string, value: string) => string;
    unknownPiece: (name: string, all: string[]) => string;
    yesAndDryRun: string;
    prAndHere: string;
    piecesAlone: string;
    piecesNeedsTerminal: string;
    askAgainAlone: string;
    askAgainNeedsTerminal: string;
    prNeedsOrigin: string;
    /** The title of the block of an error that stops the command. */
    stopped: string;
  };
  /** The questions. */
  menu: {
    /** The keys' help under a menu of checkboxes and under a menu of one choice. */
    keys: { move: string; mark: string; next: string; choose: string; space: string };
    whatNow: string;
    all: (count: number) => string;
    recommended: string;
    pick: string;
    leave: string;
    /** Instead of leaving, when nothing was suggested. */
    nothing: string;
    yes: string;
    no: string;
    whichSteps: string;
    whichPieces: string;
    whichSkills: string;
    replace: (own: string[]) => string;
    replaceYes: string;
    replaceNo: string;
    where: string;
    inPr: string;
    inPrHint: (base: string) => string;
    inHere: string;
    inHereHint: string;
    /** The question of a repo's first run when there is no Bun in the terminal. */
    noBun: string;
    useNode: string;
    useNodeHint: string;
    leaveNoBun: string;
  };
  /** The end of doctor. */
  doctor: {
    allOk: string;
    failed: (count: number) => string;
  };
  /** The repo and its files. */
  repo: {
    outside: (command: string) => string;
    worktree: (command: string, main: string) => string;
    badJson: (path: string, why: string) => string;
    notObject: (path: string) => string;
    noPackage: string;
    /** A decision in `.agents/kitchen.json` that is not true nor false. */
    notBoolean: (file: string, name: string) => string;
  };
  /** The clone, the commit, the push and the PR of `--pr`. */
  pr: {
    noOrigin: string;
    gitStatus: (error: string) => string;
    fetch: string;
    noBranch: (base: string) => string;
    clone: (error: string) => string;
    noRestVersion: (name: string) => string;
    restSilent: string;
    commit: string;
    push: (branch: string) => string;
    open: (branch: string, error: string) => string;
    byHand: string;
    opened: string;
  };
  /** What the pieces say. */
  pieces: {
    common: PieceTexts;
    /** The move of a legacy repo to `.agents/runner.json`. */
    runner: {
      summary: string;
      /** A repo in runner mode, with its runner. */
      inRunner: (runner: string) => string;
      /** A legacy repo whose tools can all move. */
      ready: string;
      /** A legacy repo, when npm does not answer. */
      legacy: string;
      /** A legacy repo that cannot move yet: the tools whose minimum npm lacks, as "<package> <minimum>". */
      waiting: (missing: string[]) => string;
      /** A legacy repo whose issue-flow in package.json is not an exact version. */
      notExact: (spec: string) => string;
      /** A legacy repo that cannot move in this run: the installed tools' pieces it leaves out. */
      leftOut: (pieces: string[]) => string;
      /** A repo in runner mode that cannot change runner in this run: the installed tools' pieces it leaves out. */
      changeLeftOut: (pieces: string[]) => string;
      /** packageManager of the shortcuts' package.json after a change of runner: set, or removed. */
      packageManagerSet: (value: string) => string;
      packageManagerRemoved: string;
      /** `--runner bun` could not read bun's version, so packageManager stays as it is. */
      bunVersionUnknown: string;
      /** Added to the state of a tool whose steps the move takes over. */
      movedByRunner: string;
      /** The file written, with its runner. */
      written: (file: string, runner: string) => string;
      /** Entries removed from package.json. */
      cleaned: (names: string[]) => string;
      /** The `version` key removed from a file. */
      versionRemoved: (file: string) => string;
      /** Files and folders deleted. */
      removed: (paths: string[]) => string;
      /** The repo keeps dependencies of its own: its manager's install runs at the end. */
      installLater: (manager: string) => string;
      /** What did not run after a part of the move failed. */
      notRun: (names: string[]) => string;
      /** Added to a runner-mode state with leftovers of the legacy mode. */
      leftovers: string;
      /** Leftovers in package.json: tools and scripts. */
      leftPackage: (names: string[]) => string;
      /** A `version` key left in a file. */
      leftVersion: (file: string) => string;
      /** The session-notice hook not at runner.json's skills-manager. */
      leftHook: string;
      /** A script that runs skills-manager unpinned among other commands, left as it is. */
      scriptKept: (name: string) => string;
      /** The cleanup, among what did not run. */
      cleanup: string;
    };
    skillsManager: {
      summary: string;
      noPackage: string;
      missing: string;
      below: (version: string, minimum: string) => string;
      /** A range left alone, and the version it runs if that is below the minimum. */
      rangeKept: (spec: string, runs: string | null, minimum: string) => string;
      checkMissing: (minimum: string) => string;
      /** In runner mode: not pinned in `.agents/runner.json`. */
      missingInRunner: string;
      /** The same, in doctor. */
      checkMissingInRunner: string;
      checkHook: (hook: string, command: string) => string;
      /** The session-notice hook pinned to a version. */
      hookPinned: (command: string) => string;
      checkBelow: (version: string, minimum: string) => string;
      checkOk: (version: string, minimum: string) => string;
      checkRangeBelow: (spec: string, runs: string, minimum: string) => string;
      checkRange: (spec: string, runs: string | null) => string;
    };
    flow: {
      summary: string;
      labelsUnread: string;
      skillAt: (name: string, tag: string | null) => string;
      catalogAt: (ref: string | null) => string;
      skillsMoved: (version: string, names: string[]) => string;
      skillsFailed: (command: string) => string;
      silent: (command: string) => string;
      labelsSkipped: (version: string) => string;
      restSkipped: (version: string) => string;
      noJsonDoctor: (version: string) => string;
      noSkills: string;
      skillsAt: (count: number, version: string) => string;
      skillsBehind: (off: string[], version: string) => string;
      labelsCheckUnread: string;
      labelsMissing: (missing: string[]) => string;
      labelsOk: string;
    };
    cloud: {
      summary: string;
      unpinned: (config: string) => string;
      checkUnpinned: (config: string, example: string) => string;
      /** In runner mode: `.agents/runner.json` does not pin it. */
      checkUnpinnedInRunner: (file: string) => string;
    };
    guard: {
      summary: string;
      sandbox: (command: string) => string;
      failed: (command: string) => string;
      explainsFlow: string;
      protects: (paths: string) => string;
      integration: (branch: string) => string;
      weaker: (option: string) => string;
      optionsFine: string;
      noTag: string;
      unknown: string;
      checkNotInstalled: string;
      checkWeaker: (config: string) => string;
      checkUnmapped: (hooks: string) => string;
      checkUnprotected: (config: string, paths: string) => string;
      checkOk: (version: string) => string;
      /** In runner mode, with its manifest but no entry in `.agents/runner.json`. */
      checkUnpinnedInRunner: string;
    };
    skills: {
      summary: string;
      notInstalled: string;
      catalogsUnread: string;
      installed: (count: number, behind: boolean) => string;
      withoutFlow: string;
      none: string;
      count: (count: number) => string;
      replaced: (names: string[]) => string;
      installFailed: (command: string) => string;
      updateFailed: (catalog: string, command: string) => string;
      checkOk: string;
      checkFailed: (command: string) => string;
      unlinked: string;
      linkedElsewhere: (path: string) => string;
      linkFailed: (path: string, reason: string) => string;
      checkUnlinked: (path: string) => string;
    };
    /** doctor's line about the topics panel of this computer. */
    topicsBoard: {
      answers: (port: number) => string;
      silent: (port: number, command: string) => string;
      portTaken: (port: number, command: string) => string;
      /** Not installed, in a repo with topics. */
      missing: string;
    };
    /** The lint rules against unexplained shortcuts. */
    linter: {
      summary: string;
      installed: string;
      ask: string;
      configured: string;
      /** The config could not be changed safely: what to add. */
      byHand: (lines: string) => string;
      missing: string;
    };
    topics: {
      summary: string;
      upToDate: string;
      /** The state of a repo with topics that lacks a part. */
      missing: string;
      /** `topics setup --dry-run` could not tell. */
      unread: string;
      /** Why the step failed: the repo does not have, by then, a version of the flow with `topics setup`. */
      skipped: (version: string) => string;
      silent: (command: string) => string;
      checkNeedsFlow: (version: string) => string;
      checkUnread: (command: string) => string;
      checkMissing: (changes: string[]) => string;
      /** The state of a repo with its topics set up whose checkout is not noted on this computer. */
      unregistered: string;
      /** The checkout was noted; `was` is the path noted before, if there was one. */
      registered: (path: string, was: string | null) => string;
      notRegistered: (reason: string, command: string) => string;
      /** `topics register` worked and did not print what it should. */
      registerSilent: string;
      checkUnregistered: (was: string | null, command: string) => string;
      /** The repo lacks the `topics` skill. */
      noSkill: string;
      checkNoHook: string;
      checkNoCi: string;
    };
    agentsMd: {
      summary: string;
      upToDate: string;
      noRule: string;
      noImport: string;
      noPackage: string;
      /** The rule left out at run time: the repo moved to runner.json and has no dependencies of its own. */
      ruleSkipped: string;
      checkNoRule: string;
      checkNoImport: string;
      checkOk: string;
    };
  };
}
