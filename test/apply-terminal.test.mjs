// Tests of apply in a real terminal (with `expect`, where there is one), and that it never
// updates nor starts the topics panel: it says how to use it, and installs its app if asked.
// npx is the fake one and HOME is temporary: nothing of the real computer is touched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { installedRepo, NPM } from "./helpers.mjs";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "dist", "cli.js");
const BOARD_NPM = JSON.stringify({ ...NPM, "topics-board": "0.4.0" });
const MAC = { NODE_OPTIONS: "--import=data:text/javascript,Object.defineProperty(process,'platform',{value:'darwin'})", FAKE_NPM: BOARD_NPM };
const boardCalls = (repo) => repo.log().map((call) => call.args.join(" ")).filter((args) => args.includes("topics-board"));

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

/** A repo with topics, its panel's scripts and a panel of 0.2.0 that starts with the session. */
function withPanel(port) {
  const repo = installedRepo();
  repo.write("docs/topics/README.md", "# Topics\n");
  repo.write("package.json", { ...repo.read("package.json"), scripts: { board: "npx --yes topics-board@latest serve", "board:off": "npx --yes topics-board@latest off" } });
  mkdirSync(join(repo.home, ".config", "agent-kitchen"), { recursive: true });
  writeFileSync(join(repo.home, ".config/agent-kitchen/board.json"), JSON.stringify({ port, tailscale: true }));
  const agents = join(repo.home, "Library", "LaunchAgents");
  mkdirSync(agents, { recursive: true });
  writeFileSync(join(agents, "com.ramon-sg.topics-board.plist"), "<plist/>");
  return repo;
}

test("in a terminal, apply never touches the panel: it says how to open it and, if one is open, how to turn it off", terminal, async (context) => {
  const server = createServer((_request, response) => response.end('{"ok":true,"name":"topics-board","version":"0.2.0"}'));
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  context.after(() => server.close());
  const repo = withPanel(server.address().port);

  const r = await inTerminal(repo, ["apply", "--here"], [["app del panel", "n"], ["para la nube", "n"]]);

  assert.equal(r.status, 0, r.out);
  assert.deepEqual(boardCalls(repo), []);
  assert.match(r.out, /App para Mac: instálala con 'npx topics-board app install'/);
  assert.doesNotMatch(r.out, /Dejo el panel|Actualizo el panel|Publico el panel|como app/);
  assert.match(r.out, /gh auth login/);
});

test("in a terminal, apply installs the panel's app only with a yes, and remembers the no until --ask-again", terminal, async (context) => {
  const closed = createServer();
  await new Promise((done) => closed.listen(0, "127.0.0.1", done));
  const { port } = closed.address();
  await new Promise((done) => closed.close(done));
  const repo = withPanel(port);
  const kept = () => JSON.parse(readFileSync(join(repo.home, ".config/agent-kitchen/computer.json"), "utf8"));

  const no = await inTerminal(repo, ["apply", "--here"], [["app del panel", "n"], ["para la nube", "n"]]);
  assert.equal(no.status, 0, no.out);
  assert.equal(kept().app, false);

  const quiet = await inTerminal(repo, ["apply", "--here"], [["para la nube", "n"]]);
  assert.equal(quiet.status, 0, quiet.out);
  assert.doesNotMatch(quiet.out, /Instalo la app del panel/);

  const yes = await inTerminal(repo, ["apply", "--here", "--ask-again"], [["app del panel", "y"], ["para la nube", "n"]]);
  assert.equal(yes.status, 0, yes.out);
  assert.equal(kept().app, true);
  assert.equal(boardCalls(repo).length, 1);
  assert.match(boardCalls(repo)[0], /topics-board@latest app install$/);
});

test("apply ends by saying how to use the panel, only in a repo with topics", async (context) => {
  const said = (repo, args = ["--yes"]) => repo.cli(["apply", ...args], { env: MAC }).out;
  const closed = createServer();
  await new Promise((done) => closed.listen(0, "127.0.0.1", done));
  const { port } = closed.address();
  await new Promise((done) => closed.close(done));

  const out = said(withPanel(port));
  assert.match(out, /Panel de temas: ábrelo con 'npm run board' \(se cierra con Ctrl-C\)/);
  assert.doesNotMatch(out, /board:off'/);
  assert.doesNotMatch(said(withPanel(port), ["--dry-run"]), /Panel de temas/);
  assert.doesNotMatch(said(installedRepo()), /Panel de temas/);

  // In its own process, since cli() stops this one while it runs.
  const child = spawn(process.execPath, ["-e", `require("node:http").createServer((q, r) => r.end('{"ok":true,"name":"topics-board"}')).listen(0, "127.0.0.1", function () { console.log(this.address().port); });`]);
  context.after(() => child.kill());
  const open = Number(await new Promise((done) => child.stdout.once("data", done)));
  const repo = withPanel(open);
  assert.match(said(repo), /Ahora hay uno abierto.*'npm run board:off'/);
  assert.deepEqual(boardCalls(repo), []);
});

test("in a terminal, the linter's rules are a question of their own, and leaving asks nothing else", terminal, async () => {
  const repo = installedRepo();
  repo.write("package.json", { devDependencies: { ...repo.read("package.json").devDependencies, oxlint: "1.90.0" } });
  const env = { FAKE_NPM: JSON.stringify({ ...NPM, "topics-board": "0.1.0", "@ramon-sg/eslint-plugin": "0.1.0" }) };

  const r = await inTerminal(repo, ["apply", "--here"], [["Sumo al linter", "y"], ["para la nube", "n"]], { env });

  assert.equal(r.status, 0, r.out);
  assert.equal(repo.read("package.json").devDependencies["@ramon-sg/eslint-plugin"], "^0.1.0");
  assert.equal(repo.read(".oxlintrc.json").rules["ramon-sg/todo-needs-issue"], "error");
  assert.equal(repo.read(".agents/kitchen.json").pieces.linter, true);
  assert.deepEqual(boardCalls(repo), []);

  const behind = installedRepo({ general: "v0.1.0" });
  const left = await inTerminal(behind, ["apply", "--here"], [["Qué hago", "\\033\\[A\\r"]]);
  assert.equal(left.status, 0, left.out);
  assert.match(left.out, /No se cambió nada/);
  assert.doesNotMatch(left.out, /Preparo este repo/);
});

test("in a terminal, cancelling at the last question keeps nothing: no answer, no decision, no register", terminal, async () => {
  const repo = installedRepo();

  const r = await inTerminal(repo, ["apply", "--here"], [["para la nube", "\\003"]]);

  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /no se cambió nada/);
  assert.equal(repo.exists(".agents/kitchen.json"), false);
  assert.deepEqual(boardCalls(repo), []);
});

test("in a terminal, --ask-again offers what the repo said no to, unticked, and keeps the new answers", terminal, async () => {
  const noes = { pieces: { "issue-flow": true, "agent-cloud-kit": true, "claude-repo-guard": true, skills: true, "agents-md": false, linter: false } };
  const repo = installedRepo();
  repo.write("AGENTS.md", "# ours\n");
  repo.write("package.json", { devDependencies: { ...repo.read("package.json").devDependencies, oxlint: "1.90.0" } });
  repo.write(".agents/kitchen.json", noes);
  const env = { FAKE_NPM: JSON.stringify({ ...NPM, "topics-board": "0.1.0", "@ramon-sg/eslint-plugin": "0.1.0" }) };

  // Without it, nothing of that is asked.
  const usual = await inTerminal(repo, ["apply", "--here"], [["para la nube", "n"]], { env });
  assert.doesNotMatch(usual.out, /Qué pasos hago|eslint-plugin/, usual.out);

  // The first of the two in the list (agents-md) is picked, and the linter's is left.
  const r = await inTerminal(repo, ["apply", "--here", "--ask-again"], [["Qué pasos hago", " \\r"], ["para la nube", "n"]], { env });

  assert.equal(r.status, 0, r.out);
  assert.match(readFileSync(join(repo.main, "AGENTS.md"), "utf8"), /mira su versión instalada/);
  assert.deepEqual(repo.read(".agents/kitchen.json").pieces, { ...noes.pieces, "agents-md": true });
  assert.equal(repo.read("package.json").devDependencies["@ramon-sg/eslint-plugin"], undefined);
  assert.deepEqual(boardCalls(repo), []);
});
