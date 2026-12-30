/**
 * @file The texts in English. The menu orders ("Update"), progress says what is happening
 * ("Updating") and the end line says what is left ("updated").
 */
import type { Catalog } from "./catalog.js";

/**
 * A list of names, joined with commas.
 * @param names - The names.
 * @returns The list.
 */
const list = (names: string[]): string => names.join(", ");

/** The texts in English. */
export const en: Catalog = {
  steps: {
    "runner-finish": ({ left }) => ({
      menu: `Finish the move to .agents/runner.json: remove ${list(left)}`,
      doing: "Finishing the move to .agents/runner.json…",
      done: left.length === 0 ? "Move to .agents/runner.json: nothing this run could remove" : `Move to .agents/runner.json finished: no more ${list(left)}`,
    }),
    "runner-change": ({ from, to, tools }) => ({
      menu: `Change the runner from ${from} to ${to} and rewrite hooks and shortcuts: ${list(tools)}`,
      doing: `Changing the runner from ${from} to ${to}…`,
      done: `Runner changed from ${from} to ${to}: ${list(tools)}`,
    }),
    "runner-rewrite": ({ runner, tools }) => ({
      menu: `Rewrite the hooks and shortcuts with the ${runner} runner: ${list(tools)}`,
      doing: `Rewriting hooks and shortcuts with the ${runner} runner…`,
      done: `Hooks and shortcuts rewritten with the ${runner} runner: ${list(tools)}`,
    }),
    "runner-migrate": ({ runner, tools }) => ({
      menu: `Move the tools to .agents/runner.json with the ${runner} runner: ${list(tools)}`,
      doing: `Moving the tools to .agents/runner.json with the ${runner} runner…`,
      done: `Tools in .agents/runner.json with the ${runner} runner: ${list(tools)}`,
    }),
    "skills-manager-create": ({ version }) => ({
      menu: `Create package.json with skills-manager ${version}`,
      doing: `Creating package.json with skills-manager ${version}…`,
      done: `package.json created with skills-manager ${version}`,
    }),
    "skills-manager-add": ({ version }) => ({
      menu: `Add skills-manager ${version} to package.json`,
      doing: `Adding skills-manager ${version} to package.json…`,
      done: `skills-manager ${version} added to package.json`,
    }),
    "skills-manager-bump": ({ from, to }) => ({
      menu: `Raise skills-manager ${from} → ${to}, agent-kitchen's minimum`,
      doing: `Raising skills-manager from ${from} to ${to}…`,
      done: `skills-manager raised from ${from} to ${to}`,
    }),
    "skills-manager-pin": ({ version }) => ({
      menu: `Pin skills-manager ${version} in .agents/runner.json, with its session-notice hook`,
      doing: `Pinning skills-manager ${version}…`,
      done: `skills-manager ${version} pinned in .agents/runner.json, with its session-notice hook`,
    }),
    "skills-manager-update": ({ from, to }) => ({
      menu: `Update skills-manager ${from} → ${to}, with its session-notice hook`,
      doing: `Updating skills-manager from ${from} to ${to}…`,
      done: `skills-manager updated from ${from} to ${to}, with its session-notice hook`,
    }),
    "flow-install": ({ version }) => ({
      menu: `Install issue-flow ${version}: flow config, hooks and scripts`,
      doing: `Installing issue-flow ${version}…`,
      done: `issue-flow ${version} installed: flow config, hooks and scripts`,
    }),
    "flow-update": ({ from, to }) => ({
      menu: `Update issue-flow ${from} → ${to}, with its hooks and skills`,
      doing: `Updating issue-flow from ${from} to ${to}…`,
      done: `issue-flow updated from ${from} to ${to}, with its hooks and skills`,
    }),
    "flow-repair": ({ version }) => ({
      menu: `Repair issue-flow ${version}: hooks and $schema`,
      doing: `Repairing issue-flow ${version}…`,
      done: `issue-flow ${version} repaired: hooks and $schema`,
    }),
    "flow-skills": ({ version }) => ({
      menu: `Move the flow's skills to v${version}, issue-flow's version`,
      doing: `Moving the flow's skills to v${version}…`,
      done: `Flow skills at v${version}, issue-flow's version`,
    }),
    "flow-labels": ({ missing }) => ({
      menu: `Create the missing labels on GitHub: ${list(missing)}`,
      doing: `Creating the missing labels on GitHub: ${list(missing)}…`,
      done: `Labels created on GitHub: ${list(missing)}`,
    }),
    "github-rest-bump": ({ from, to, flow }) => ({
      menu: `Raise github-rest ${from} → ${to}, issue-flow ${flow}'s minimum`,
      doing: `Raising github-rest from ${from} to ${to}…`,
      done: `github-rest raised from ${from} to ${to}, issue-flow ${flow}'s minimum`,
    }),
    "cloud-install": ({ version }) => ({
      menu: `Install agent-cloud-kit ${version ?? "1.x"}: sets up Claude cloud sessions`,
      doing: `Installing agent-cloud-kit ${version ?? "1.x"}…`,
      done: `agent-cloud-kit ${version ?? "1.x"} installed: sets up Claude cloud sessions`,
    }),
    "cloud-update": ({ from, to, config }) => ({
      menu: `Update agent-cloud-kit ${from ?? "?"} → ${to} (the version ${config} pins)`,
      doing: `Updating agent-cloud-kit from ${from ?? "?"} to ${to}…`,
      done: `agent-cloud-kit updated from ${from ?? "?"} to ${to} in ${config}`,
    }),
    "guard-install": ({ version }) => ({
      menu: `Install claude-repo-guard ${version ?? "(main)"}: auto mode with sandbox, and a document of what it protects`,
      doing: `Installing claude-repo-guard ${version ?? "(main)"}…`,
      done: `claude-repo-guard ${version ?? "(main)"} installed: auto mode with sandbox, and a document of what it protects`,
    }),
    "guard-update": ({ from, to, protect }) => ({
      menu: `Update claude-repo-guard ${from ?? "?"} → ${to}${protect.length === 0 ? "" : `: Claude will not be able to edit ${protect.join(", ")} (a person changes it)`}`,
      doing: `Updating claude-repo-guard from ${from ?? "?"} to ${to}…`,
      done: `claude-repo-guard updated from ${from ?? "?"} to ${to}`,
    }),
    "guard-adjust": ({ protect }) => ({
      menu: protect.length === 0 ? "Adjust claude-repo-guard to what the issue flow needs" : `Adjust claude-repo-guard: Claude will not be able to edit ${protect.join(", ")} (a person changes it)`,
      doing: protect.length === 0 ? "Adjusting claude-repo-guard to the issue flow…" : "Adjusting claude-repo-guard…",
      done: protect.length === 0 ? "claude-repo-guard adjusted to what the issue flow needs" : "claude-repo-guard adjusted to what the repo needs",
    }),
    "skills-install": ({ count, catalogs }) => ({
      menu: `Install ${count} skills from ${catalogs.join(" and ")}`,
      doing: `Installing ${count} skills from ${catalogs.join(" and ")}…`,
      done: `${count} skills installed from ${catalogs.join(" and ")}`,
    }),
    "skills-update": ({ catalog, from, to, names }) => ({
      menu: `Update skills from ${catalog} ${from} → v${to}: ${list(names)}`,
      doing: `Updating skills from ${catalog} from ${from} to v${to}…`,
      done: `Skills from ${catalog} updated to v${to}: ${list(names)}`,
    }),
    "skills-add": ({ names }) => ({
      menu: `Add new skills (${names.length}): ${list(names)}`,
      doing: `Adding new skills: ${list(names)}…`,
      done: `New skills added: ${list(names)}`,
    }),
    "skills-link": () => ({
      menu: "Link the skills in .claude/skills, where Claude looks for them",
      doing: "Linking the skills in .claude/skills…",
      done: "Skills linked in .claude/skills",
    }),
    "topics-setup": ({ version }) => ({
      menu: `Set up topics with issue-flow ${version}: docs/topics/, the CI and the push hook`,
      doing: `Setting up topics with issue-flow ${version}…`,
      done: `Topics set up with issue-flow ${version}`,
    }),
    "topics-register": ({ version }) => ({
      menu: `Register where the repo is with issue-flow ${version}: it only writes on this computer, nothing in the repo`,
      doing: `Registering where the repo is with issue-flow ${version}…`,
      done: `Repo registered on this computer with issue-flow ${version}`,
    }),
    "agents-md": ({ rule, claudeImport }) => {
      const files = [...(rule ? ["AGENTS.md"] : []), ...(claudeImport ? ["CLAUDE.md"] : [])].join(", ");
      if (!rule)
        return {
          menu: `Add @AGENTS.md to CLAUDE.md, so Claude Code reads AGENTS.md: ${files}`,
          doing: "Adding @AGENTS.md to CLAUDE.md…",
          done: "@AGENTS.md added to CLAUDE.md: Claude Code reads AGENTS.md",
        };
      const also = claudeImport ? " (and @AGENTS.md in CLAUDE.md)" : "";
      return {
        menu: `Add the installed-versions rule to AGENTS.md${also}: ${files}`,
        doing: `Adding the installed-versions rule to AGENTS.md${also}…`,
        done: `Installed-versions rule added to AGENTS.md${also}`,
      };
    },
    "linter-rules": ({ version }) => ({
      menu: `Add the rules against unexplained shortcuts to the linter (@ramon-sg/eslint-plugin ${version}); they may report existing code`,
      doing: "Adding the rules against unexplained shortcuts to the linter…",
      done: `Rules against unexplained shortcuts added to the linter (@ramon-sg/eslint-plugin ${version})`,
    }),
    "board-install": ({ version }) => ({
      menu: `Keep the topics panel ${version} in the background on this Mac`,
      doing: `Putting the topics panel ${version} in the background…`,
      done: `Topics panel ${version} in the background; it starts with your session. To stop it: npx topics-board service remove`,
    }),
    "board-update": ({ from, to }) => ({
      menu: `Update the topics panel ${from ?? "?"} → ${to}`,
      doing: `Updating the topics panel to ${to}…`,
      done: `Topics panel updated to ${to}`,
    }),
    "board-app": ({ version }) => ({
      menu: `Install the panel's app ${version} in ~/Applications`,
      doing: `Building the panel's app ${version} (it downloads about 120 MB)…`,
      done: `The panel's app ${version} is in ~/Applications: Topics Board`,
    }),
    "scripts-group": () => ({
      menu: 'Put the scripts of these tools together in package.json under "// --- Agent Kitchen ---", with the panel\'s if the repo has topics (board:start, board:start:background, board:stop, board:status)',
      doing: "Putting the tools' scripts together in package.json…",
      done: 'The tools\' scripts are together in package.json, under "// --- Agent Kitchen ---"',
    }),
    "install-deps": ({ manager }) => ({
      menu: `Install the dependencies with ${manager}`,
      doing: `Installing the dependencies with ${manager}…`,
      done: `Dependencies installed with ${manager}`,
    }),
  },
  fresh: " (new)",
  failed: (menu) => `Failed: ${menu}`,
  duration: (ms) => {
    if (ms < 10_000) return `${(ms / 1000).toFixed(1)} s`;
    const seconds = Math.round(ms / 1000);
    return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min${seconds % 60 === 0 ? "" : ` ${seconds % 60} s`}`;
  },
  still: (elapsed) => `  … still running (${elapsed})`,
  checking: "Checking the repo and the latest versions…",
  upToDate: "All up to date: nothing to install or update.",
  allSet: "All up to date.",
  onlyOptional: (menus) => `Optional, to pick in a terminal: ${menus.join("; ")}.`,
  suggested: (dryRun) => `Suggested steps${dryRun ? "" : " (to run them, run agent-kitchen apply in a terminal, or with --yes)"}:`,
  summary: (failed) => (failed.length === 0 ? "Done." : `Finished, but these failed: ${failed.join("; ")}.`),
  next: (failedInstall) => `Left to do: ${failedInstall === null ? "" : `run '${failedInstall} install', `}review the diff and commit.`,
  cloudNext: "Next step for the cloud:",
  cloudAsk: "Prepare this repo for Claude's cloud at the end? It asks its own questions and opens Claude.",
  cloudStarting: "Now, the cloud:",
  repoUpToDate: "The repo is up to date.",
  scriptsTaken: (names) => `the repo already uses ${list(names)} for something else: left as it is. The panel also opens with 'npx topics-board serve'`,
  computer: {
    later: "Then I ask about what this Mac lacks: the panel in the background, its link and its app.",
    askPanel: "Keep the topics panel in the background on this Mac? It is always open and starts with your session. If not, open it when you want with the board:start script.",
    askUpdate: (from, to, app) => `Update the topics panel${app ? " and its app" : ""} on this Mac? You have ${from}, there is ${to}.${app ? " Quit the app before going on." : ""}`,
    askLink: "Publish the panel on your Tailscale network, to open it from the iPhone? Only you can get in. If your network uses HTTPS, this Mac's name ends up in public logs.",
    askApp: "Install the panel as an app too, with its icon? It downloads about 120 MB and takes about 250 MB.",
    remembered: "What you said no to is not asked again on this Mac. To be asked everything again: npx agent-kitchen apply --ask-again",
    heading: "On this Mac:",
    linkHeading: "The panel's link for the iPhone",
    leftToYou: "Left to you:",
    noGh: "gh is missing, and the panel and the skills use it for GitHub: install it from https://cli.github.com and run 'gh auth login'",
    noGhSession: "gh has no session: run 'gh auth login'",
    noTailscale: "to open the panel from the iPhone, install Tailscale on both with the same account, with its 'tailscale' command on this Mac, and run 'npx agent-kitchen apply'",
  },
  undecided: (names) => `New piece with no decision: ${list(names)}. Run agent-kitchen apply in a terminal to choose.`,
  ownSkillsKept: (names) => `Leaving out the skills the repo already has as its own: ${list(names)}. To replace them, run agent-kitchen apply in a terminal.`,
  saved: (file, commits) => `Saved which pieces the repo uses in ${file}${commits ? "" : "; commit it"}.`,
  noSteps: (why, wrote) => {
    if (why === "leave") return wrote ? "Ran no steps; only saved which pieces the repo uses." : "Nothing was changed.";
    return wrote ? "You picked no steps; only saved which pieces the repo uses." : "You picked nothing; nothing was changed.";
  },
  nothingChanged: "Nothing was changed.",
  runnerWillWrite: (file, runner) => `New repo: the real run will create ${file} with the ${runner} runner; what follows is already in that mode.`,
  runnerIgnored: (why) => `--runner had no effect: ${why}.`,
  runnerIgnoredSkipped: "the runner piece is left out of this run",
  runnerIgnoredNone: "the repo has no tools to move to .agents/runner.json",
  runnerLeft: (file) => `${file} is new and uncommitted; include it in your commit.`,
  runnerWritten: (file, runner) => `New repo: wrote ${file} with the ${runner} runner; every tool installs with it.`,
  nothingChangedWarning: "nothing was changed.",
  cloning: (base) => `Working in a temporary copy of origin/${base}; your branch and your files are not touched.`,
  changes: "Changes in the PR:",
  noChanges: "No file changed: there is no PR to open.",
  prNotOpened: (why, clone) => {
    const reason = { step: "Did not open the PR because a step failed.", install: "Did not open the PR because the install failed.", git: "" }[why];
    return `${reason === "" ? "" : `${reason} `}The changes stay in the temporary copy ${clone}; delete it with rm -rf when you are done.`;
  },
  status: {
    heading: "This repo has:",
    offByRepo: "left out by the repo's decision",
    changePieces: (file) => `To change which pieces the repo uses: agent-kitchen apply --pieces (or edit ${file}).`,
  },
  here: {
    dirty: (changed) => `you already have uncommitted changes (${changed.length === 1 ? changed[0] : `${changed.length} files`}); apply's will mix with them.`,
    behind: (commits) => `your branch is ${commits} ${commits === 1 ? "commit" : "commits"} behind origin, as of the last fetch; run git pull first, or use --pr.`,
  },
  cli: {
    usage: (pieces) => `Usage:
  agent-kitchen apply [--yes | --dry-run] [--pr | --here] [--verbose] [--skip <piece>,...] [--runner bun|node]
  agent-kitchen apply --pieces [--pr | --here]
  agent-kitchen apply --ask-again [--pr | --here]
  agent-kitchen doctor

agent-kitchen checks each piece of the repo's agent tooling (${pieces.join(", ")}),
shows what the repo has and the latest version of each, and apply offers to install what is
missing and update what is behind. In a terminal it asks once: do everything suggested, or
pick the steps and the skills. --yes does what is suggested without asking; without a
terminal it only shows it. --verbose shows each tool's output. --runner bun|node changes the runner
of the repo's tools (in .agents/runner.json; a repo without it is moved there with that runner).
--pr works in a freshly fetched temporary copy of origin/<base>, without touching your branch:
it installs the dependencies, commits, pushes a new branch to origin and opens a draft PR.
--here works on the current branch and leaves the changes uncommitted; if the steps changed
package.json, it runs the install. In a terminal, without either, it asks; with --yes or
without a terminal, it uses --here. apply --pieces picks which pieces the repo uses and saves
it in .agents/kitchen.json (in a terminal, without --yes or --dry-run). Run it in the repo's
main checkout, from your terminal. Without a subcommand it does the same as apply, for now.

On a Mac and in a terminal, apply also offers the topics panel, its link for the iPhone and its
app. A no is remembered for every repo. --yes never installs any of it.

--ask-again asks again for everything you left out with a no, of the repo and of this Mac.
What is already installed stays as it is.

doctor runs each piece's checks at the repo's version, without changing anything.

Language: --lang es|en, or the AGENT_KITCHEN_LANG variable; Spanish by default. The commit
and the PR of --pr are always in Spanish.`,
    handOver: (latest, own) => `agent-kitchen: using ${latest}, the latest (this one is ${own}).`,
    noCommand: (words) => `there is no command ${words}.`,
    doctorNoOptions: "doctor takes no options, except --lang.",
    runnerValue: (value) => `--runner expects bun or node: ${value}`,
    commitGone: "--commit no longer exists: use --pr to open a PR from a copy of origin, or --here to leave the changes uncommitted on the current branch.",
    bare: "agent-kitchen: use 'agent-kitchen apply'; without a subcommand it will stop installing in a major version.",
    lang: (source, value) => `${source} expects es or en: ${value}`,
    unknownPiece: (name, all) => `there is no piece ${name}; they are ${all.join(", ")}.`,
    yesAndDryRun: "use --yes or --dry-run, not both.",
    prAndHere: "use --pr or --here, not both.",
    piecesAlone: "use --pieces alone, without --yes or --dry-run.",
    piecesNeedsTerminal: "--pieces asks which pieces the repo uses; run it in a terminal.",
    askAgainAlone: "use --ask-again without --yes, --dry-run or --pieces.",
    askAgainNeedsTerminal: "--ask-again asks everything again; run it in a terminal.",
    prNeedsOrigin: "--pr needs an origin remote, and this repo has none. Use --here.",
    stopped: "Could not go on",
  },
  menu: {
    keys: { move: "move", mark: "select", next: "continue", choose: "choose", space: "Space:" },
    whatNow: "What should I do?",
    all: (count) => `Everything suggested (${count} ${count === 1 ? "step" : "steps"})`,
    recommended: "recommended",
    pick: "Pick what to do",
    leave: "Leave without changing anything",
    nothing: "None of this",
    yes: "Yes",
    no: "No",
    whichSteps: "Which steps should I run?",
    whichPieces: "Which pieces does this repo use?",
    whichSkills: "Which skills should I install?",
    replace: (own) => `The repo already has its own version of: ${own.join(", ")}. Replace them with the catalog's? Their project.md is kept.`,
    replaceYes: "Yes, replace",
    replaceNo: "No, leave them out",
    where: "Where should I apply the changes?",
    inPr: "In a new PR",
    inPrHint: (base) => `recommended · starts from origin/${base}, does not touch your branch or your files`,
    inHere: "On the current branch, uncommitted",
    inHereHint: "you review them with git diff and commit them yourself",
    noBun: "Bun is not installed. What should run this repo's tools?",
    useNode: "Node (npx)",
    useNodeHint: "you can move to Bun later with \"runner\": \"bun\" in .agents/runner.json",
    leaveNoBun: "Leave; I install Bun and come back",
  },
  doctor: {
    allOk: "No check failed.",
    failed: (count) => (count === 1 ? "1 check failed." : `${count} checks failed.`),
  },
  repo: {
    outside: (command) => `run ${command} inside the repo.`,
    worktree: (command, main) => `run ${command} in the main checkout, ${main}, not in a worktree.`,
    badJson: (path, why) => `${path} is not valid JSON (${why}); fix it and run again.`,
    notObject: (path) => `${path} is not a JSON object; fix it and run again.`,
    noPackage: "there is no package.json.",
    notBoolean: (file, name) => `${file}: "${name}" is neither true nor false; treated as undecided.`,
  },
  pr: {
    noOrigin: "--pr needs an origin remote, and this repo has none.",
    gitStatus: (error) => `could not read git status: ${error}`,
    fetch: "could not fetch origin; check the connection or the credentials and run again.",
    noBranch: (base) => `origin has no branch ${base}.`,
    clone: (error) => `could not prepare the temporary copy: ${error}`,
    noRestVersion: (name) => `do not know which version of ${name} to use.`,
    restSilent: "github-rest failed without saying why.",
    commit: "Could not commit.",
    push: (branch) => `Could not push the branch ${branch} to origin.`,
    open: (branch, error) => `The branch ${branch} is on origin, but the PR could not be opened: ${error}`,
    byHand: "To open it by hand:",
    opened: "Draft PR opened.",
  },
  pieces: {
    common: {
      notInstalled: "not installed",
      upToDate: (version) => `${version}, up to date`,
      behind: (version, latest) => `${version}, ${latest} is out`,
      npmDown: " (npm does not answer)",
      notExactKept: (spec) => `package.json has ${spec}, not an exact version; left alone`,
      notExact: (spec) => `package.json has ${spec}, not an exact version`,
      readsRunner: (spec) => `package.json has ${spec}, which already reads .agents/runner.json; left alone until the repo moves to runner.json`,
      inPackage: (name, version) => `${name} ${version} in package.json`,
      inRunner: (name, version) => `${name} ${version} in .agents/runner.json`,
      alreadyFine: "package.json already had a version that works",
      failed: (what, command) => `${what} failed; run '${command}'.`,
      doctorFailed: (command) => `its doctor could not run; run '${command}'`,
      behindRun: (version, latest) => `${version}, ${latest} is out: run npx agent-kitchen apply`,
    },
    runner: {
      summary: "the tools' versions, in .agents/runner.json",
      inRunner: (runner) => `${runner}, in .agents/runner.json`,
      ready: "legacy mode; every tool has a version that reads .agents/runner.json",
      legacy: "legacy mode",
      waiting: (missing) => `legacy mode; to move to .agents/runner.json, npm still lacks ${list(missing)}`,
      notExact: (spec) => `legacy mode; package.json has issue-flow ${spec}, not an exact version: pin it to move to .agents/runner.json`,
      leftOut: (pieces) => `legacy mode; moving to .agents/runner.json takes every tool, and this run leaves out ${list(pieces)}`,
      changeLeftOut: (pieces) => `changing the runner takes every tool, and this run leaves out ${list(pieces)}`,
      packageManagerSet: (value) => `packageManager in package.json: ${value}`,
      packageManagerRemoved: "packageManager removed from package.json",
      bunVersionUnknown: "could not read bun's version (bun --version); packageManager in package.json stays as it was",
      movedByRunner: " (done by the runner step)",
      written: (file, runner) => `${file} written with the ${runner} runner`,
      cleaned: (names) => `removed from package.json: ${list(names)}`,
      versionRemoved: (file) => `"version" removed from ${file}`,
      removed: (paths) => `deleted: ${list(paths)}`,
      installLater: (manager) => `the repo has dependencies of its own: '${manager} install' runs at the end`,
      notRun: (names) => `Did not run: ${list(names)}.`,
      leftovers: "; legacy leftovers remain",
      leftPackage: (names) => `${list(names)} in package.json`,
      leftVersion: (file) => `"version" in ${file}`,
      leftHook: "the session-notice hook",
      scriptKept: (name) => `scripts.${name} runs skills-manager unpinned along with other commands; left as it is: change it by hand`,
      cleanup: "the cleanup of package.json, node_modules and the lockfile",
    },
    skillsManager: {
      summary: "the skills CLI, which agent-kitchen runs",
      noPackage: "no package.json",
      missing: "not in package.json",
      below: (version, minimum) => `${version}, below ${minimum}`,
      rangeKept: (spec, runs, minimum) => `package.json has ${spec}, not an exact version; left alone${runs === null ? "" : `; runs ${runs}, below ${minimum}`}`,
      checkMissing: (minimum) => `not in package.json; run npx agent-kitchen apply to pin ${minimum}`,
      missingInRunner: "not in .agents/runner.json",
      checkMissingInRunner: "not in .agents/runner.json; run agent-kitchen apply to pin it",
      checkHook: (hook, command) => `the session-notice hook runs ${hook}; agent-kitchen apply sets it to ${command}`,
      hookPinned: (command) => `SessionStart hook: ${command}`,
      checkBelow: (version, minimum) => `${version}, below ${minimum}, agent-kitchen's minimum: run npx agent-kitchen apply`,
      checkOk: (version, minimum) => `${version} (minimum ${minimum})`,
      checkRangeBelow: (spec, runs, minimum) => `${spec} runs ${runs}, below ${minimum}, agent-kitchen's minimum: raise the range`,
      checkRange: (spec, runs) => `${spec}${runs === null ? "" : `, runs ${runs}`}`,
    },
    flow: {
      summary: "branch, worktree and draft PR per issue",
      labelsUnread: " (could not read the labels from GitHub)",
      skillAt: (name, tag) => `${name} at ${tag ?? "no tag"}`,
      catalogAt: (ref) => `the catalog at ${ref ?? "the latest"}`,
      skillsMoved: (version, names) => `flow skills at v${version}: ${list(names)}`,
      skillsFailed: (command) => `skills-manager did not update the flow's skills; run '${command}' and then agent-kitchen apply again.`,
      silent: (command) => `issue-flow apply did not say what it did; run '${command}'.`,
      labelsSkipped: (version) => `not created: the repo does not have issue-flow ${version}`,
      restSkipped: (version) => `not raised: the repo does not have issue-flow ${version}`,
      noJsonDoctor: (version) => `${version} has no doctor --json: run npx agent-kitchen apply to update it`,
      noSkills: "none installed",
      skillsAt: (count, version) => `${count} at v${version}`,
      skillsBehind: (off, version) => `${list(off)}; issue-flow is at ${version}: run npx agent-kitchen apply`,
      labelsCheckUnread: "could not read them from GitHub",
      labelsMissing: (missing) => `${list(missing)} missing on GitHub; run npx agent-kitchen apply`,
      labelsOk: "GitHub has the ones the flow expects",
    },
    cloud: {
      summary: "Claude cloud sessions",
      unpinned: (config) => `${config} pins no version`,
      checkUnpinned: (config, example) => `${config} pins no exact version: put the one in use in "version", like "${example}"`,
      checkUnpinnedInRunner: (file) => `${file} does not pin agent-cloud-kit: run agent-kitchen apply`,
    },
    guard: {
      summary: "guardrails: auto mode with sandbox",
      sandbox: (command) => `claude-repo-guard was not installed: it had no permission to write in the repo. If you run agent-kitchen inside a Claude session, its sandbox blocks .claude/settings.json; run '${command}' from your terminal.`,
      failed: (command) => `claude-repo-guard was not installed; its error is below. To retry by hand: '${command}'.`,
      explainsFlow: "explains the issue flow and its topics to auto mode, and that merging needs your \"ok\" in the conversation",
      protects: (paths) => `Claude cannot edit ${paths}: a person changes it`,
      integration: (branch) => `integration branch ${branch}`,
      weaker: (option) => `${option} turned on, so gh works in the macOS sandbox`,
      optionsFine: "its options already have what the flow needs",
      noTag: " (GitHub has no version)",
      unknown: "unknown version",
      checkUnmapped: (hooks) => `"${hooks}" may not be protected by protectedPaths (outside the repo, its root, with pattern characters or through a symlink, which can be replaced or lead outside): use a real folder inside the repo`,
      checkUnprotected: (config, paths) => `missing from protectedPaths in ${config}: ${paths}; they run outside the sandbox and Claude can edit them: run npx agent-kitchen apply`,
      checkNotInstalled: "not installed (Claude opens with your own permissions)",
      checkWeaker: (config) => `not turned on in ${config}, so gh fails in the macOS sandbox: run npx agent-kitchen apply`,
      checkOk: (version) => `${version}, its doctor passes`,
      checkUnpinnedInRunner: "installed, but .agents/runner.json does not pin it: run agent-kitchen apply",
    },
    skills: {
      summary: "flow skills, plans and audits",
      notInstalled: "not installed",
      catalogsUnread: " (could not read the catalogs)",
      installed: (count, behind) => `${count} installed${behind ? ", some behind" : ", up to date"}`,
      withoutFlow: "without the flow's skills, since issue-flow is not installed",
      none: "no skill to install",
      count: (count) => `${count} skills`,
      replaced: (names) => `replaced (keeping their project.md): ${list(names)}`,
      installFailed: (command) => `skills-manager did not install the skills; run '${command}'.`,
      updateFailed: (catalog, command) => `skills-manager did not update ${catalog}; run '${command}' and then agent-kitchen apply again.`,
      checkOk: "skills-manager check passes",
      checkFailed: (command) => `the disk, the lock and the manifest do not match: run '${command}'`,
      unlinked: ", not linked for Claude",
      linkedElsewhere: (path) => `${path} was left alone: that path, or the skills', is not a folder of the repo itself; Claude may not see them`,
      linkFailed: (path, reason) => `the skills could not be linked in ${path}: ${reason}`,
      checkUnlinked: (path) => `skills missing in ${path}, where Claude looks for them: run agent-kitchen apply`,
    },
    topicsBoard: {
      answers: (port) => `the panel answers on port ${port}`,
      silent: (port, command) => `the panel is installed and does not answer on port ${port}; look with '${command}'`,
      portTaken: (port, command) => `the panel is installed, but another program uses port ${port}; look with '${command}'`,
      missing: "the topics panel is not in the background on this Mac: open it with npx topics-board serve, or keep it always open with npx topics-board service install",
    },
    linter: {
      summary: "lint rules against unexplained shortcuts",
      installed: "installed",
      ask: "Add to the linter the rules against unexplained shortcuts (a TODO with no issue, rules turned off or tests skipped with no reason)? They may report code you already have.",
      configured: "rules turned on in the linter's config; run it to see if it reports something you already had",
      byHand: (lines) => `the linter's config was left as it is, because it could not be changed safely. Add to it: ${lines}`,
      missing: "the linter lacks the rules against unexplained shortcuts: run npx agent-kitchen apply in a terminal",
    },
    topics: {
      summary: "topics: docs/topics/, their check in CI and before a push",
      upToDate: "up to date",
      missing: "a part is missing",
      unread: "could not be checked",
      skipped: (version) => `not set up: the repo does not have issue-flow ${version} or later`,
      silent: (command) => `issue-flow topics setup did not say what it did; run '${command}'.`,
      checkNeedsFlow: (version) => `they need issue-flow ${version} or later in .agents/runner.json: run agent-kitchen apply`,
      checkUnread: (command) => `could not be checked; run '${command}'`,
      checkMissing: (changes) => `pending changes of topics setup: ${list(changes)}; run agent-kitchen apply`,
      unregistered: "up to date, not registered on this computer",
      registered: (path, was) => `repo registered on this computer: ${path}${was === null ? "" : ` (before in ${was})`}`,
      notRegistered: (reason, command) => `the repo was not registered on this computer: ${reason}; to retry, run '${command}'`,
      registerSilent: "issue-flow topics register did not say what it did",
      checkUnregistered: (was, command) => `${was === null ? "the repo is not registered on this computer" : `the repo is registered on this computer in another folder, ${was}`}; run '${command}'`,
      noSkill: "the topics skill is missing: run npx agent-kitchen apply in a terminal and tick the step for new skills",
      checkNoHook: "no push hook runs topics check",
      checkNoCi: "no workflow runs topics check",
    },
    agentsMd: {
      summary: "installed-versions rule in AGENTS.md",
      upToDate: "up to date",
      noRule: "the rule is missing",
      noImport: "CLAUDE.md does not import AGENTS.md",
      noPackage: "no package.json: nothing was added",
      ruleSkipped: "the rule was not added: the repo runs its tools from .agents/runner.json and has no dependencies of its own",
      checkNoRule: "the versions rule is missing from AGENTS.md; run npx agent-kitchen apply",
      checkNoImport: "CLAUDE.md does not import AGENTS.md, so Claude Code does not read it; run npx agent-kitchen apply",
      checkOk: "versions rule in AGENTS.md",
    },
  },
};
