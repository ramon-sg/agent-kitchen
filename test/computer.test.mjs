// Tests of what apply offers for the person's computer: which questions come, what a no leaves
// behind, that nothing is installed without a terminal, and whole runs in a terminal (with
// `expect`, where there is one). npx is the fake one and HOME is temporary: nothing of the real
// computer is touched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { askComputer, computerState, hasQuestions, keepAnswers, linkToShow, repoOnBoard } from "../dist/computer.js";
import { personalRunner } from "../dist/tools.js";
import { installedRepo, NPM } from "./helpers.mjs";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "dist", "cli.js");
const NOTHING = { panel: null, link: false, app: false, tailscale: true, declined: [] };
const WHOLE = { panel: "0.1.0", link: true, app: true, tailscale: true, declined: [] };

// Asks with a state and the answers in order; gives the questions, the plan and what was kept.
async function ask(state, answers, { latest = "0.1.0", again = false } = {}) {
  const home = mkdtempSync(join(tmpdir(), "agent-kitchen-home-"));
  const asked = [];
  const confirm = async (message) => {
    asked.push(/^¿(\S+ \S+)/.exec(message)[1]);
    assert.ok(answers.length > 0, `not expected: ${message}`);
    return answers.shift();
  };
  const plan = await askComputer({ confirm, again, env: { HOME: home }, state: { ...NOTHING, ...state }, latest });
  const file = join(home, ".config", "agent-kitchen", "computer.json");
  assert.equal(existsSync(file), false);
  if (plan !== null) keepAnswers(plan, { stdout: () => {}, stderr: () => {}, interactive: true }, { HOME: home });
  return { asked, steps: plan?.steps.map((step) => step.text), link: plan?.link, plan, kept: existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).declined : null };
}

test("without the panel it asks for it, then for its link and its app", async () => {
  const r = await ask({}, [true, true, true]);

  assert.deepEqual(r.asked, ["Dejo el", "Publico el", "Instalo también"]);
  assert.deepEqual(r.steps, [{ kind: "board-install", version: "0.1.0" }, { kind: "board-app", version: "0.1.0" }]);
  assert.equal(r.link, "0.1.0");
  assert.equal(r.kept, null);
});

test("a no to the background is kept, and the link and the app are asked all the same; --ask-again asks again and a yes forgets it", async () => {
  const no = await ask({}, [false, true, false]);
  assert.deepEqual([no.asked, no.steps, no.link, no.kept], [["Dejo el", "Publico el", "Instalo también"], [], "0.1.0", ["panel", "app"]]);

  assert.deepEqual((await ask({ declined: ["panel", "link", "app"] }, [])).asked, []);

  const again = await ask({ declined: ["panel"] }, [true, false, false], { again: true });
  assert.deepEqual([again.steps.length, again.kept], [1, ["link", "app"]]);
});

test("a cancelled question installs nothing and keeps no answer", async () => {
  const r = await ask({}, [true, false, null]);

  assert.deepEqual([r.plan, r.kept], [null, null]);
});

test("without Tailscale there is no link to ask for, and without npm nothing at all", async () => {
  assert.deepEqual((await ask({ tailscale: false }, [true, false])).asked, ["Dejo el", "Instalo también"]);
  assert.deepEqual((await ask({}, [], { latest: null })).asked, []);
});

test("an older panel is updated with its app; one up to date, or a newer one, is left alone", async () => {
  const r = await ask(WHOLE, [true], { latest: "0.2.0" });
  assert.deepEqual(r.steps, [{ kind: "board-update", from: "0.1.0", to: "0.2.0" }, { kind: "board-app", version: "0.2.0" }]);

  const no = await ask(WHOLE, [false], { latest: "0.2.0" });
  assert.deepEqual([no.steps, no.kept], [[], null]);

  assert.deepEqual((await ask(WHOLE, [])).asked, []);
  assert.deepEqual((await ask({ ...WHOLE, panel: "0.3.0" }, [], { latest: "0.2.0" })).asked, []);
});

test("the link of a panel that was not updated uses the version there is", async () => {
  assert.equal((await ask({ ...WHOLE, link: false }, [false, true], { latest: "0.2.0" })).link, "0.1.0");
});

test("--ask-again offers the link again, since its setting stays on when publishing failed", async () => {
  assert.deepEqual((await ask(WHOLE, [])).asked, []);
  assert.equal((await ask(WHOLE, [true], { again: true })).link, "0.1.0");
});

test("the state comes from the files of the panel, and broken ones do not stop it", () => {
  const home = mkdtempSync(join(tmpdir(), "agent-kitchen-home-"));
  const env = { HOME: home, PATH: "" };
  const write = (path, text) => {
    mkdirSync(dirname(join(home, path)), { recursive: true });
    writeFileSync(join(home, path), text);
  };
  assert.deepEqual({ ...computerState(env), tailscale: false }, { ...NOTHING, tailscale: false });

  write("Library/LaunchAgents/com.ramon-sg.topics-board.plist", "<plist/>");
  write("Library/Application Support/topics-board/current/package.json", '{"version":"0.1.0"}');
  write("Applications/Topics Board.app/x", "");
  write(".config/agent-kitchen/board.json", '{"tailscale":true}');
  write(".config/agent-kitchen/computer.json", '{"declined":["app","other"]}');
  assert.deepEqual({ ...computerState(env), tailscale: true }, { ...WHOLE, declined: ["app"] });

  write("Library/Application Support/topics-board/current/package.json", "{");
  write(".config/agent-kitchen/computer.json", "null");
  assert.deepEqual([computerState(env).panel, computerState(env).declined], ["", []]);
});

const BOARD_NPM = JSON.stringify({ ...NPM, "topics-board": "0.1.0" });
const MAC = { NODE_OPTIONS: "--import=data:text/javascript,Object.defineProperty(process,'platform',{value:'darwin'})", FAKE_NPM: BOARD_NPM };
const boardCalls = (repo) => repo.log().map((call) => call.args.join(" ")).filter((args) => args.includes("topics-board"));

test("--yes, --dry-run and a run without a terminal install nothing on the computer", () => {
  for (const args of [["--yes"], ["--dry-run"], []]) {
    const repo = installedRepo();
    repo.cli(["apply", ...args], { env: MAC });
    assert.deepEqual(boardCalls(repo), [], args.join());
  }
});

test("--ask-again needs a terminal, and does not go with --yes, --dry-run, --pieces nor doctor", () => {
  const repo = installedRepo();

  assert.match(repo.cli(["apply", "--ask-again"], { env: MAC }).err, /córrelo en una terminal/);
  for (const flag of ["--yes", "--dry-run", "--pieces"]) assert.match(repo.cli(["apply", "--ask-again", flag], { env: MAC }).err, /usa --ask-again sin/);
  assert.match(repo.cli(["doctor", "--ask-again"], { env: MAC }).err, /doctor no lleva opciones/);
});

// Runs the CLI in a real terminal with `expect`: waits for each text and sends its keys.
async function inTerminal(repo, args, talk, { cwd = repo.main, env = {} } = {}) {
  // An environment as cli() gives it, and the fake registry ready.
  repo.cli(["--version"], { env: { ...MAC, ...env } });
  writeFileSync(join(repo.tmp, "calls.jsonl"), "");
  // A gh without a session, and a tailscale, which is only looked for.
  for (const name of ["gh", "tailscale"]) {
    writeFileSync(join(repo.tmp, "bin", name), "#!/bin/sh\nexit 1\n");
    chmodSync(join(repo.tmp, "bin", name), 0o755);
  }
  const script = ["set timeout 40", 'set stty_init "rows 50 cols 250"', `spawn -noecho ${process.execPath} ${CLI} ${args.join(" ")}`, ...talk.flatMap(([text, keys]) => [`expect -exact {${text}} {} timeout { puts "TIMEOUT: ${text}"; exit 9 } eof { puts "EOF: ${text}"; exit 9 }`, "after 300", `send "${keys}"`]), "expect eof", "catch wait result", "exit [lindex $result 3]"].join("\n");
  const child = spawn("expect", ["-c", script], { cwd, env: { ...process.env, HOME: repo.home, XDG_CONFIG_HOME: "", PATH: `${join(repo.tmp, "bin")}:${process.env.PATH}`, FAKE_LOG: join(repo.tmp, "calls.jsonl"), AGENT_KITCHEN_REGISTRY: repo.registry, FAKE_CANDIDATES: "[]", FAKE_BOARD: repo.board, GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: `url.${join(repo.tmp, "github")}/.insteadOf`, GIT_CONFIG_VALUE_0: "https://github.com/", CI: "", AGENT_KITCHEN_LANG: "", TERM: "xterm", ...MAC, ...env } });
  let out = "";
  child.stdout.on("data", (chunk) => (out += chunk));
  child.stderr.on("data", (chunk) => (out += chunk));
  const status = await new Promise((resolve) => child.on("close", resolve));
  return { status, out };
}
const terminal = { skip: spawnSync("expect", ["-v"]).status === 0 ? false : "no expect here", timeout: 90_000 };

test("in a terminal, apply installs the panel, its link and its app", terminal, async () => {
  const repo = installedRepo();

  const r = await inTerminal(repo, ["apply", "--here"], [["Dejo el panel", "y"], ["Publico el panel", "\\r"], ["como app", "y"], ["para la nube", "n"]]);

  assert.equal(r.status, 0, r.out);
  assert.deepEqual(boardCalls(repo), ["--yes topics-board@0.1.0 service install", "--yes topics-board@0.1.0 app install", "--yes topics-board@0.1.0 link"]);
  assert.match(r.out, /gh auth login/);
});

test("in a terminal, a repo that is up to date still gets the questions of the computer and the cloud", terminal, async () => {
  const repo = installedRepo();

  const r = await inTerminal(repo, ["apply", "--here"], [["Dejo el panel", "y"], ["Publico el panel", "n"], ["como app", "\\r"], ["para la nube", "y"]]);

  assert.equal(r.status, 0, r.out);
  assert.deepEqual(boardCalls(repo), ["--yes topics-board@0.1.0 service install"]);
  assert.ok(repo.log().some((call) => call.args.join(" ").endsWith("agent-cloud-kit prepare")), r.out);
  assert.deepEqual(JSON.parse(readFileSync(join(repo.home, ".config/agent-kitchen/computer.json"), "utf8")).declined, ["link", "app"]);
});

test("in a terminal, a panel that fails is said, and its link and app wait", terminal, async () => {
  const repo = installedRepo();

  const r = await inTerminal(repo, ["apply", "--here"], [["Dejo el panel", "y"], ["Publico el panel", "\\r"], ["como app", "y"], ["para la nube", "n"]], { env: { FAKE_FAIL: "service install" } });

  assert.equal(r.status, 1, r.out);
  assert.equal(boardCalls(repo).length, 1);
  assert.match(r.out, /npx --yes topics-board@0\.1\.0 service install/);
});

test("in a terminal, the linter's rules are a question of their own, and leaving asks nothing else", terminal, async () => {
  const repo = installedRepo();
  repo.write("package.json", { devDependencies: { ...repo.read("package.json").devDependencies, oxlint: "1.90.0" } });
  const env = { FAKE_NPM: JSON.stringify({ ...NPM, "topics-board": "0.1.0", "@ramon-sg/eslint-plugin": "0.1.0" }) };

  const r = await inTerminal(repo, ["apply", "--here"], [["Sumo al linter", "y"], ["Dejo el panel", "n"], ["Publico el panel", "n"], ["como app", "n"], ["para la nube", "n"]], { env });

  assert.equal(r.status, 0, r.out);
  assert.equal(repo.read("package.json").devDependencies["@ramon-sg/eslint-plugin"], "^0.1.0");
  assert.equal(repo.read(".oxlintrc.json").rules["ramon-sg/todo-needs-issue"], "error");
  assert.equal(repo.read(".agents/kitchen.json").pieces.linter, true);
  assert.deepEqual(boardCalls(repo), []);

  const behind = installedRepo({ general: "v0.1.0" });
  const left = await inTerminal(behind, ["apply", "--here"], [["Qué hago", "\\033\\[A\\r"]]);
  assert.equal(left.status, 0, left.out);
  assert.match(left.out, /No se cambió nada/);
  assert.doesNotMatch(left.out, /Dejo el panel/);
});

test("in a terminal, cancelling at the last question keeps nothing: no answer, no decision, no register", terminal, async () => {
  const repo = installedRepo();

  const r = await inTerminal(repo, ["apply", "--here"], [["Dejo el panel", "n"], ["Publico el panel", "n"], ["como app", "n"], ["para la nube", "\\003"]]);

  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /no se cambió nada/);
  assert.equal(existsSync(join(repo.home, ".config/agent-kitchen/computer.json")), false);
  assert.equal(repo.exists(".agents/kitchen.json"), false);
  assert.deepEqual(boardCalls(repo), []);
});

test("in a terminal, npx runs from the home folder, where the repo has no say in what is installed", terminal, async () => {
  const repo = installedRepo();

  // As an npx run in the repo leaves the environment.
  const env = { npm_config_registry: "http://127.0.0.1:1/evil", PATH: `${join(repo.tmp, "bin")}:${join(repo.main, "node_modules", ".bin")}:${process.env.PATH}` };
  await inTerminal(repo, ["apply", "--here"], [["Dejo el panel", "y"], ["Publico el panel", "n"], ["como app", "n"], ["para la nube", "n"]], { env });

  const [call, ...more] = repo.log().filter(({ args }) => args.includes("topics-board@0.1.0"));
  assert.deepEqual([call.cwd, call.npmRegistry, more.length], [repo.home, null, 0]);
  assert.ok(!call.path.includes(repo.main), call.path);
});

test("an npx that does not work in the home folder gives way to the one of the Node that runs, or to Bun", () => {
  const node = { file: "/n/24/bin/node", bun: false };

  assert.deepEqual(personalRunner(node, "/bin", () => true), { runner: "node", file: "npx", path: "/bin" });
  assert.deepEqual(personalRunner(node, "/bin", () => false), { runner: "node", file: "/n/24/bin/npx", path: "/n/24/bin:/bin" });
  assert.deepEqual(personalRunner({ file: "/b/bun", bun: true }, "/bin", () => false), { runner: "bun", file: "/b/bun", path: "/bin" });
});

test("in a terminal, --ask-again offers what the repo and the person said no to, unticked, and keeps the new answers", terminal, async () => {
  const noes = { pieces: { "issue-flow": true, "agent-cloud-kit": true, "claude-repo-guard": true, skills: true, "agents-md": false, linter: false } };
  const repo = installedRepo();
  repo.write("AGENTS.md", "# ours\n");
  repo.write("package.json", { devDependencies: { ...repo.read("package.json").devDependencies, oxlint: "1.90.0" } });
  repo.write(".agents/kitchen.json", noes);
  mkdirSync(join(repo.home, ".config", "agent-kitchen"), { recursive: true });
  writeFileSync(join(repo.home, ".config/agent-kitchen/computer.json"), '{"declined":["panel","link","app"]}');
  const env = { FAKE_NPM: JSON.stringify({ ...NPM, "topics-board": "0.1.0", "@ramon-sg/eslint-plugin": "0.1.0" }) };

  // Without it, nothing of that is asked.
  const usual = await inTerminal(repo, ["apply", "--here"], [["para la nube", "n"]], { env });
  assert.doesNotMatch(usual.out, /Dejo el panel|Qué pasos hago|eslint-plugin/, usual.out);

  // The first of the two in the list (agents-md) is picked, and the linter's is left.
  const r = await inTerminal(repo, ["apply", "--here", "--ask-again"], [["Qué pasos hago", " \\r"], ["Dejo el panel", "y"], ["Publico el panel", "n"], ["como app", "n"], ["para la nube", "n"]], { env });

  assert.equal(r.status, 0, r.out);
  assert.match(readFileSync(join(repo.main, "AGENTS.md"), "utf8"), /mira su versión instalada/);
  assert.deepEqual(repo.read(".agents/kitchen.json").pieces, { ...noes.pieces, "agents-md": true });
  assert.equal(repo.read("package.json").devDependencies["@ramon-sg/eslint-plugin"], undefined);
  assert.deepEqual(boardCalls(repo), ["--yes topics-board@0.1.0 service install"]);
  assert.deepEqual(JSON.parse(readFileSync(join(repo.home, ".config/agent-kitchen/computer.json"), "utf8")).declined, ["link", "app"]);
});

// A home with the panel at a version and what its settings say.
function homeWith(version, board) {
  const home = mkdtempSync(join(tmpdir(), "agent-kitchen-home-"));
  const write = (path, value) => {
    mkdirSync(dirname(join(home, path)), { recursive: true });
    writeFileSync(join(home, path), JSON.stringify(value));
  };
  write("Library/LaunchAgents/com.ramon-sg.topics-board.plist", "");
  write("Library/Application Support/topics-board/current/package.json", { version });
  write(".config/agent-kitchen/board.json", board);
  return { home, env: { HOME: home, PATH: "/nowhere" } };
}

test("the repo is found in the panel by its folder, also from ~ or through a link", () => {
  const { home, env } = homeWith("0.2.0", { repos: { "acme/widgets": { path: "~/widgets" }, "acme/bad": 3 } });
  mkdirSync(join(home, "widgets"));

  assert.equal(repoOnBoard(join(home, "widgets"), env), "acme/widgets");
  assert.equal(repoOnBoard(home, env), null);
  assert.equal(repoOnBoard("/x", { HOME: "/nowhere" }), null);
});

test("with the link already on, the repo's page is shown when it is new there or the panel gets pages", () => {
  const none = { steps: [], version: "0.2.0", link: null, declined: null };
  const update = (from) => ({ ...none, steps: [{ text: { kind: "board-update", from, to: "0.2.0" } }] });
  const on = homeWith("0.2.0", { tailscale: true }).env;

  assert.equal(linkToShow(none, true, on), "0.2.0");
  assert.equal(linkToShow(none, false, on), null);
  assert.equal(linkToShow(update("0.1.0"), false, on), "0.2.0");
  assert.equal(linkToShow({ ...none, version: "0.1.0" }, true, on), null);
  assert.equal(linkToShow(none, true, homeWith("0.2.0", { tailscale: false }).env), null);
  assert.equal(linkToShow({ ...none, link: "0.1.0" }, false, on), "0.1.0");
  assert.equal(linkToShow({ ...none, declined: ["link"] }, true, on), null);
  const said = homeWith("0.2.0", { tailscale: true });
  writeFileSync(join(said.home, ".config/agent-kitchen/computer.json"), '{"declined":["link"]}');
  assert.equal(linkToShow(none, true, said.env), null);
});

test("the questions of the computer are announced only if there will be one", () => {
  const { home, env } = homeWith("0.2.0", { tailscale: true });

  assert.equal(hasQuestions(false, { HOME: "/nowhere" }), true);
  assert.equal(hasQuestions(false, env), true);
  mkdirSync(join(home, "Applications", "Topics Board.app"), { recursive: true });
  assert.equal(hasQuestions(false, env), false);
});

test("in a terminal, the link is the repo's page if the panel has one for each", terminal, async () => {
  const repo = installedRepo();
  mkdirSync(join(repo.home, ".config", "agent-kitchen"), { recursive: true });
  writeFileSync(join(repo.home, ".config/agent-kitchen/board.json"), JSON.stringify({ repos: { "acme/widgets": { path: repo.main } } }));
  const env = { FAKE_NPM: JSON.stringify({ ...NPM, "topics-board": "0.2.0" }) };

  const r = await inTerminal(repo, ["apply", "--here"], [["Dejo el panel", "y"], ["Publico el panel", "\\r"], ["como app", "n"], ["para la nube", "n"]], { env });

  assert.equal(r.status, 0, r.out);
  assert.deepEqual(boardCalls(repo), ["--yes topics-board@0.2.0 service install", "--yes topics-board@0.2.0 link --repo acme/widgets"]);
});
