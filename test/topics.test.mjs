// Tests of the `topics` piece: apply offers `issue-flow topics setup` to a repo in runner mode
// whose issue flow is 0.8.0 or later by the end of the run, and doctor checks a repo that has
// docs/topics/. From issue-flow 0.9.0, both also look at `topics register`, which notes the
// checkout on this computer (here, in the fake flow's board).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeRepo, NPM } from "./helpers.mjs";

const FLOW = "@ramon-sg/issue-flow";
const LINE = `bun x --bun ${FLOW}@0.8.0 topics check --committed\n`;

// The npm latest, with the flow at a version.
const npm = (version = "0.8.0") => JSON.stringify({ ...NPM, [FLOW]: version, "@ramon-sg/github-rest": "0.7.0" });

// Every piece but the flow and the topics.
const ONLY = ["--skip", "runner,skills-manager,agent-cloud-kit,claude-repo-guard,skills,agents-md"];

// A repo in runner mode with the flow at a version (null: without it).
function topicsRepo({ flow = "0.8.0", topics = false } = {}) {
  const repo = makeRepo();
  repo.write(".agents/runner.json", { runner: "bun", tools: flow === null ? {} : { [FLOW]: flow, "@ramon-sg/github-rest": "0.7.0" } });
  if (flow !== null) repo.write(".agents/flow.json", {});
  if (topics) {
    repo.write("docs/topics/README.md", "# Topics\n");
    repo.write(".agents/skills.lock.json", { lockVersion: 2, skills: { topics: {} } });
  }
  return repo;
}

// The `topics setup` calls of the last run, as text.
const setups = (repo) => repo.calls().map((args) => args.join(" ")).filter((call) => call.includes("topics setup"));

const apply = (repo, args = ["--yes", ...ONLY], env = {}) => repo.cli(["apply", ...args], { env: { FAKE_NPM: npm(), ...env } });
const doctor = (repo, env = {}) => repo.cli(["doctor"], { env: { FAKE_NPM: npm(), ...env } });
// doctor's lines about the topics.
const topicsLines = (out) => out.split("\n").filter((line) => /^. topics(?!-board)/.test(line));

test("apply runs topics setup with the repo's runner and version, and notes what it wrote and kept", () => {
  const repo = topicsRepo();

  const r = apply(repo);

  assert.equal(r.status, 0, `${r.out}\n${r.err}`);
  assert.deepEqual(setups(repo), [`${FLOW}@0.8.0 topics setup --json`]);
  assert.match(r.out, /✓ Temas preparados con issue-flow 0\.8\.0/);
  assert.match(r.out, /· docs\/topics\/README\.md: created/);
  assert.match(r.out, /· no pre-push hook/);
  assert.ok(existsSync(join(repo.main, "docs/topics/README.md")));
});

test("a second apply offers nothing: it only asks setup what it would change", () => {
  const repo = topicsRepo();
  apply(repo);

  const r = apply(repo);

  assert.equal(r.status, 0, r.err);
  assert.deepEqual(setups(repo), [`${FLOW}@0.8.0 topics setup --dry-run --json`]);
  assert.match(r.out, /topics\s+al día/);
});

test("a repo with docs/topics and something left is offered the step", () => {
  const repo = topicsRepo({ topics: true });

  const r = apply(repo);

  assert.equal(r.status, 0, r.err);
  assert.deepEqual(setups(repo), [`${FLOW}@0.8.0 topics setup --dry-run --json`, `${FLOW}@0.8.0 topics setup --json`]);
  assert.match(r.out, /topics\s+falta una parte/);
});

test("when setup cannot say what is left, the piece is shown and not offered", () => {
  const repo = topicsRepo({ topics: true });

  const r = apply(repo, undefined, { FAKE_TOPICS_ERROR: "boom" });

  assert.equal(r.status, 0, r.err);
  assert.match(r.out, /topics\s+no se pudo revisar/);
  assert.deepEqual(setups(repo), [`${FLOW}@0.8.0 topics setup --dry-run --json`]);
});

test("it is offered in the run that installs or updates issue-flow to 0.8.0, and runs after it", () => {
  for (const flow of [null, "0.7.0"]) {
    const repo = topicsRepo({ flow });

    const r = apply(repo);

    assert.equal(r.status, 0, `${flow}: ${r.out}\n${r.err}`);
    const calls = repo.calls().map((args) => args.join(" "));
    const applied = calls.indexOf(`${FLOW}@0.8.0 apply --yes --json`);
    assert.ok(applied >= 0 && calls.indexOf(`${FLOW}@0.8.0 topics setup --json`) > applied, `${flow}: ${calls}`);
  }
});

test("if issue-flow's update fails, the step says it prepared nothing", () => {
  const repo = topicsRepo({ flow: "0.7.0" });

  const r = apply(repo, undefined, { FAKE_FLOW_APPLY_ERROR: "nope" });

  assert.equal(r.status, 1);
  assert.doesNotMatch(r.out, /✓ Temas preparados/);
  assert.match(r.out, /✗ Falló: Preparar los temas/);
  assert.match(r.err, /no se preparó: el repo no tiene issue-flow 0\.8\.0 o superior/);
  assert.deepEqual(setups(repo), []);
});

test("it is not offered when issue-flow would end below 0.8.0, nor in a legacy repo", () => {
  const old = topicsRepo({ flow: "0.7.0" });
  const held = topicsRepo({ flow: "0.7.0", topics: true });
  const legacy = makeRepo();
  const runs = [
    [old, apply(old, undefined, { FAKE_NPM: npm("0.7.0") })],
    [held, apply(held, ["--yes", "--skip", `issue-flow,${ONLY[1]}`])],
    [legacy, apply(legacy)],
  ];
  for (const [repo, r] of runs) {
    assert.equal(r.status, 0, r.err);
    assert.doesNotMatch(r.out, /topics|[Tt]emas/);
    assert.deepEqual(setups(repo), []);
  }
});

test("its step goes after issue-flow and the skills, and before the AGENTS.md rule; the scripts go last", () => {
  const repo = topicsRepo({ flow: null });
  repo.write("package.json", { dependencies: { react: "19.0.0" } });

  const r = apply(repo, ["--dry-run", "--skip", "runner,skills-manager,agent-cloud-kit,claude-repo-guard"]);

  assert.equal(r.status, 0, r.err);
  const steps = r.out.split("\n").filter((line) => line.startsWith("  [x]"));
  assert.deepEqual(steps.map((step) => /Instalar issue-flow|skills|Juntar|temas|AGENTS/.exec(step)?.[0]), ["Instalar issue-flow", "skills", "temas", "AGENTS", "Juntar"]);
  assert.deepEqual(setups(repo), []);
  assert.ok(!existsSync(join(repo.main, "docs/topics")));
});

test("a repo that already has the kit sees it once as new, and --yes leaves it out and says so", () => {
  const repo = topicsRepo();
  repo.write(".agents/kitchen.json", { pieces: { "issue-flow": true } });

  const shown = apply(repo, ["--dry-run", ...ONLY]);
  const r = apply(repo);

  assert.match(shown.out, /topics\s+no instalado \(nueva\)/);
  assert.equal(r.status, 0, r.err);
  assert.match(r.out, /Pieza nueva sin decisión: topics\./);
  assert.deepEqual(setups(repo), []);
  assert.deepEqual(repo.read(".agents/kitchen.json"), { pieces: { "issue-flow": true } });
});

test("a repo that said no sees nothing of it in apply or doctor", () => {
  const repo = topicsRepo({ topics: true });
  repo.write(".agents/kitchen.json", { pieces: { "issue-flow": true, topics: false } });
  repo.write("package.json", { devDependencies: { oxlint: "1.0.0" } });

  const applied = apply(repo);
  assert.equal(applied.status, 0, applied.err);
  assert.doesNotMatch(applied.out, /topics|[Tt]emas/);
  assert.deepEqual(setups(repo), []);

  const checked = doctor(repo);
  assert.deepEqual(topicsLines(checked.out), []);
  assert.deepEqual(setups(repo), []);
});

test("a setup that fails, or says nothing readable, fails its step with how to retry", () => {
  for (const env of [{ FAKE_TOPICS_ERROR: "cannot write" }, { FAKE_TOPICS_OUT: "done\n" }]) {
    const repo = topicsRepo();

    const r = apply(repo, undefined, env);

    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /✗ Falló: Preparar los temas/);
    assert.match(r.err, /issue-flow topics setup .*'bun x --bun @ramon-sg\/issue-flow@0\.8\.0 topics setup'/);
  }
});

test("in English the step and the state are in English", () => {
  const repo = topicsRepo();

  const r = apply(repo, ["--yes", "--lang", "en", ...ONLY]);

  assert.equal(r.status, 0, r.err);
  assert.match(r.out, /✓ Topics set up with issue-flow 0\.8\.0/);
});

test("doctor says nothing of a repo without topics, nor runs setup", () => {
  const repo = topicsRepo();
  repo.write("package.json", { devDependencies: { oxlint: "1.0.0" } });

  const r = doctor(repo);

  assert.deepEqual(topicsLines(r.out), []);
  assert.deepEqual(setups(repo), []);
});

test("doctor fails while setup still has changes, and passes with none", () => {
  const repo = topicsRepo({ topics: true });
  repo.write(".husky/pre-push", "npm test\n");

  const before = doctor(repo);
  assert.equal(before.status, 1);
  assert.match(before.out, /✗ topics: cambios pendientes de topics setup: \.github\/workflows\/topics\.yml: created, \.husky\/pre-push: added the check; corre agent-kitchen apply/);
  assert.deepEqual(setups(repo), [`${FLOW}@0.8.0 topics setup --dry-run --json`]);

  repo.write(".husky/pre-push", `npm test\n${LINE}`);
  repo.write(".github/workflows/ci.yml", `      - run: ${LINE}`);
  repo.write(".github/workflows/topics.yml", "name: other\n");
  const after = doctor(repo);
  assert.deepEqual(topicsLines(after.out), ["✓ topics: al día"]);
});

test("doctor only notes a missing hook or CI, reading the files", () => {
  const repo = topicsRepo({ topics: true });
  repo.write(".github/workflows/topics.yml", "name: someone else's\n");

  const r = doctor(repo, { FAKE_TOPICS_OUT: '{"changes":[],"kept":[],"written":false}' });

  assert.match(r.out, /· topics: hook: ningún hook de push corre topics check/);
  assert.match(r.out, /· topics: CI: ningún workflow corre topics check/);
  assert.doesNotMatch(r.out, /✗ topics/);
});

test("doctor looks for the hook in core.hooksPath, not in a .husky left behind", () => {
  const repo = topicsRepo({ topics: true });
  repo.git("config", "core.hooksPath", ".githooks");
  repo.write(".husky/pre-push", LINE);
  const quiet = { FAKE_TOPICS_OUT: '{"changes":[],"kept":[],"written":false}' };
  assert.match(doctor(repo, quiet).out, /· topics: hook:/);

  repo.write(".githooks/pre-push", LINE);
  assert.doesNotMatch(doctor(repo, quiet).out, /· topics: hook:/);

  repo.git("config", "core.hooksPath", ".husky/_");
  assert.doesNotMatch(doctor(repo, quiet).out, /· topics: hook:/);
});

test("doctor fails when setup cannot say what is left", () => {
  const repo = topicsRepo({ topics: true });

  const r = doctor(repo, { FAKE_TOPICS_ERROR: "boom" });

  assert.equal(r.status, 1);
  assert.match(r.out, /✗ topics: no se pudo revisar; corre 'bun x --bun @ramon-sg\/issue-flow@0\.8\.0 topics setup --dry-run'/);
});

test("doctor only notes topics whose issue-flow cannot check them", () => {
  const repo = topicsRepo({ flow: "0.7.0", topics: true });

  const r = doctor(repo);

  assert.match(r.out, /· topics: piden issue-flow 0\.8\.0 o superior/);
  assert.deepEqual(setups(repo), []);
});

test("doctor counts as the hook only its pre-push, and as CI only a workflow, never a comment", () => {
  const comment = `# ${LINE}`;
  const cases = {
    "only in pre-commit": { files: { ".husky/pre-commit": LINE, ".husky/pre-push": "npm test\nexit 0\n" }, hook: true, ci: false },
    "a pre-push that ends in exit 0": { files: { ".husky/pre-push": "npm test\nexit 0\n" }, hook: true, ci: false },
    "a commented line in the pre-push": { files: { ".husky/pre-push": `  ${comment}` }, hook: true, ci: false },
    "a commented line in the workflow": { files: { ".husky/pre-push": LINE, ".github/workflows/topics.yml": `      ${comment}` }, hook: false, ci: true },
    "a file that is no workflow": { files: { ".husky/pre-push": LINE, ".github/workflows/topics.yml": "name: other\n", ".github/workflows/topics.yml.bak": LINE }, hook: false, ci: true },
    "a .yaml workflow": { files: { ".husky/pre-push": LINE, ".github/workflows/topics.yml": "name: other\n", ".github/workflows/ci.yaml": `      - run: ${LINE}` }, hook: false, ci: false },
  };
  for (const [name, { files, hook, ci }] of Object.entries(cases)) {
    const repo = topicsRepo({ topics: true });
    repo.write(".github/workflows/topics.yml", `      - run: ${LINE}`);
    for (const [path, text] of Object.entries(files)) repo.write(path, text);

    const r = doctor(repo);

    assert.equal(/· topics: hook:/.test(r.out), hook, `${name}: ${r.out}`);
    assert.equal(/· topics: CI:/.test(r.out), ci, `${name}: ${r.out}`);
  }
});

test("doctor does not fail for what setup keeps as it is, and notes it", () => {
  const repo = topicsRepo({ topics: true });
  repo.write(".husky/pre-commit", LINE);
  repo.write(".husky/pre-push", "npm test\nexit 0\n");
  repo.write(".github/workflows/topics.yml", `# ${LINE}`);

  const r = doctor(repo);

  assert.deepEqual(topicsLines(r.out).map((line) => line.split(":").slice(0, 2).join(":")), ["✓ topics: al día", "· topics: hook", "· topics: CI"]);
});

test("--pieces lists topics only where the repo can have it, or has decided on it", async () => {
  const { pieceChoices } = await import("../dist/commands/sync.js");
  const offered = { name: "topics", installed: false };
  const installed = { name: "topics", installed: true };
  const flow = { name: "issue-flow", installed: true };

  const without = pieceChoices(null, [flow]);
  assert.ok(!without.names.includes("topics"));
  assert.ok(without.names.includes("skills"));
  assert.deepEqual(without.ticked, ["issue-flow"]);

  assert.ok(pieceChoices(null, [flow, offered]).names.includes("topics"));
  assert.ok(!pieceChoices(null, [flow, offered]).ticked.includes("topics"));
  assert.ok(pieceChoices(null, [installed]).ticked.includes("topics"));
  for (const value of [true, false]) {
    const kept = pieceChoices({ pieces: { topics: value }, raw: {}, warnings: [] }, [flow]);
    assert.ok(kept.names.includes("topics"));
    assert.equal(kept.ticked.includes("topics"), value);
  }
});

test("--skip topics leaves it out of the run, without a decision", () => {
  const repo = topicsRepo();

  const r = apply(repo, ["--yes", ONLY[0], `${ONLY[1]},topics`]);

  assert.equal(r.status, 0, r.err);
  assert.doesNotMatch(r.out, /topics|[Tt]emas/);
  assert.deepEqual(setups(repo), []);
  assert.ok(!existsSync(join(repo.main, "docs/topics")));
  assert.ok(!existsSync(join(repo.main, ".agents/kitchen.json")));
});

test("--pr sets topics up in the clone, and its commit carries the files and the step", () => {
  const repo = makeRepo({ origin: true });
  repo.write(".agents/runner.json", { runner: "bun", tools: { [FLOW]: "0.8.0", "@ramon-sg/github-rest": "0.7.0" } });
  repo.write(".agents/flow.json", {});
  repo.git("add", ".agents");
  repo.git("commit", "-q", "-m", "runner");
  repo.git("push", "-q", "origin", "main");

  const r = apply(repo, ["--yes", "--pr", ...ONLY]);

  assert.equal(r.status, 0, `${r.out}\n${r.err}`);
  const branch = /refs\/heads\/(chore\/\S+)/.exec(repo.git("ls-remote", "--heads", "origin"))?.[1];
  repo.git("fetch", "-q", "origin", branch);
  const commit = repo.git("show", "--name-only", "--format=%B", "FETCH_HEAD");
  assert.match(commit, /Preparar los temas con issue-flow 0\.8\.0/);
  assert.match(commit, /^docs\/topics\/README\.md$/m);
  assert.match(commit, /^\.github\/workflows\/topics\.yml$/m);
  assert.ok(!existsSync(join(repo.main, "docs/topics")));
});

const NO_SKILL = /falta la skill topics.*npx agent-kitchen apply/;
const LOCK = ".agents/skills.lock.json";

test("apply and doctor say how to add the topics skill to a repo without it", () => {
  const repo = topicsRepo();
  repo.write(LOCK, { lockVersion: 2, skills: { "close-pr": {} } });

  const applied = apply(repo);
  const checked = doctor(repo);

  assert.match(applied.out, NO_SKILL);
  assert.match(checked.out, /· topics: skill: falta la skill topics/);
});

test("a repo with the topics skill, or that said no to the skills, hears nothing of it", () => {
  const withSkill = topicsRepo();
  withSkill.write(LOCK, { lockVersion: 2, skills: { topics: {} } });
  const saidNo = topicsRepo();
  saidNo.write(".agents/kitchen.json", { pieces: { "issue-flow": true, skills: false, topics: true } });

  for (const repo of [withSkill, saidNo]) {
    assert.doesNotMatch(apply(repo).out, /skill topics/);
    assert.doesNotMatch(doctor(repo).out, /skill topics/);
  }
});

test("no note when the same run installs the topics skill first", () => {
  const repo = topicsRepo();
  const topics = { id: "catalog:ramon-sg/issue-flow/topics", name: "topics", catalog: "ramon-sg/issue-flow", description: "Temas", skills: ["topics"], requires: [] };

  const r = apply(repo, ["--yes", "--skip", "runner,skills-manager,agent-cloud-kit,claude-repo-guard,agents-md"], { FAKE_CANDIDATES: JSON.stringify([topics]) });

  assert.equal(r.status, 0, `${r.out}\n${r.err}`);
  assert.match(r.out, /✓ Temas preparados/);
  assert.doesNotMatch(r.out, /falta la skill topics/);
});

// The `topics register` calls of the last run, as text.
const registers = (repo) => repo.calls().map((args) => args.join(" ")).filter((call) => call.includes("topics register"));
// What the fake flow has noted, or null if it never wrote.
const board = (repo) => (existsSync(repo.board) ? JSON.parse(readFileSync(repo.board, "utf8")) : null);
const NINE = { FAKE_NPM: npm("0.9.0") };
const REGISTER = `${FLOW}@0.9.0 topics register --json`;
const ASK = `${FLOW}@0.9.0 topics register --dry-run --json`;
const RETRY = /'bun x --bun @ramon-sg\/issue-flow@0\.9\.0 topics register'/;

// A committed repo in runner mode with flow 0.9.0 and its topics set up, not registered.
function readyRepo({ flow = "0.9.0", origin = false } = {}) {
  const repo = makeRepo({ origin });
  const line = LINE.replace("0.8.0", flow);
  repo.write(".agents/runner.json", { runner: "bun", tools: { [FLOW]: flow, "@ramon-sg/github-rest": "0.7.0" } });
  repo.write(".agents/flow.json", {});
  repo.write(LOCK, { lockVersion: 2, skills: { topics: {} } });
  repo.write("docs/topics/README.md", "# Topics\n");
  repo.write(".github/workflows/topics.yml", `      - run: ${line}`);
  repo.write(".husky/pre-push", line);
  repo.git("add", ".");
  repo.git("commit", "-q", "-m", "topics");
  if (origin) repo.git("push", "-q", "origin", "main");
  return repo;
}

test("with issue-flow 0.9.0, setting topics up also registers the checkout", () => {
  const repo = topicsRepo({ flow: "0.9.0" });

  const r = apply(repo, undefined, NINE);

  assert.equal(r.status, 0, `${r.out}\n${r.err}`);
  assert.deepEqual(setups(repo), [`${FLOW}@0.9.0 topics setup --json`]);
  assert.deepEqual(registers(repo), [REGISTER]);
  assert.deepEqual(board(repo), { "o/r": repo.main });
  assert.match(r.out, /· repo registrado en este computador: /);
});

test("a repo already set up gets a step that only registers it, and then nothing", () => {
  const repo = readyRepo();

  const shown = apply(repo, ["--dry-run", ...ONLY], NINE);
  assert.match(shown.out, /topics\s+al día, sin registrar en este computador/);
  assert.match(shown.out, /\[x\] Registrar .*solo escribe en este computador/);
  assert.equal(board(repo), null);

  const r = apply(repo, undefined, NINE);
  assert.equal(r.status, 0, `${r.out}\n${r.err}`);
  assert.deepEqual(registers(repo), [ASK, REGISTER]);
  assert.deepEqual(board(repo), { "o/r": repo.main });
  assert.equal(repo.git("status", "--porcelain"), "");
  assert.doesNotMatch(r.out, /haz commit/);

  const again = apply(repo, undefined, NINE);
  assert.deepEqual(registers(repo), [ASK]);
  assert.match(again.out, /topics\s+al día +·/);
  assert.match(again.out, /Todo al día/);
});

test("a checkout that moved is registered again, saying where it was", () => {
  const repo = readyRepo();
  writeFileSync(repo.board, JSON.stringify({ "o/r": "/old/place" }));

  const r = apply(repo, undefined, NINE);

  assert.equal(r.status, 0, r.err);
  assert.deepEqual(board(repo), { "o/r": repo.main });
  assert.match(r.out, /· .*antes en \/old\/place/);
});

test("the run that updates issue-flow to 0.9.0 also registers a repo already set up", () => {
  const repo = readyRepo({ flow: "0.8.0" });

  const r = apply(repo, undefined, NINE);

  assert.equal(r.status, 0, `${r.out}\n${r.err}`);
  assert.deepEqual(registers(repo), [ASK, REGISTER]);
  assert.deepEqual(board(repo), { "o/r": repo.main });
});

test("with issue-flow 0.8.0 nothing asks about the register", () => {
  for (const repo of [topicsRepo(), readyRepo({ flow: "0.8.0" })]) {
    for (const run of [apply, doctor]) {
      const r = run(repo);
      assert.deepEqual(registers(repo), []);
      assert.doesNotMatch(r.out, /registr/i);
    }
    assert.equal(board(repo), null);
  }
});

test("a register that fails, or says nothing readable, is a note of the setup, which is done", () => {
  for (const [env, reason] of [[{ FAKE_REGISTER_ERROR: "board.json is broken" }, /board\.json is broken/], [{ FAKE_REGISTER_OUT: "done\n" }, /no dijo qué hizo/]]) {
    const repo = topicsRepo({ flow: "0.9.0" });

    const r = apply(repo, undefined, { ...NINE, ...env });

    assert.equal(r.status, 0, `${r.out}\n${r.err}`);
    assert.match(r.out, /✓ Temas preparados/);
    const note = r.out.split("\n").find((line) => line.startsWith("  · no se registró"));
    assert.match(note ?? "", reason);
    assert.match(note, RETRY);
  }
});

test("when the register cannot be asked, a repo already set up is up to date", () => {
  const repo = readyRepo();

  const r = apply(repo, undefined, { ...NINE, FAKE_REGISTER_ERROR: "no origin" });

  assert.equal(r.status, 0, r.err);
  assert.deepEqual(registers(repo), [ASK]);
  assert.match(r.out, /topics\s+al día +·/);
});

test("--pr registers the checkout and never its clone, both setting topics up and with them set up", () => {
  const fresh = makeRepo({ origin: true });
  fresh.write(".agents/runner.json", { runner: "bun", tools: { [FLOW]: "0.9.0", "@ramon-sg/github-rest": "0.7.0" } });
  fresh.write(".agents/flow.json", {});
  fresh.git("add", ".agents");
  fresh.git("commit", "-q", "-m", "runner");
  fresh.git("push", "-q", "origin", "main");
  const ready = readyRepo({ origin: true });

  for (const repo of [fresh, ready]) {
    const r = apply(repo, ["--yes", "--pr", ...ONLY], NINE);

    assert.equal(r.status, 0, `${r.out}\n${r.err}`);
    assert.equal(registers(repo).length, 1);
    assert.deepEqual(board(repo), { "o/r": repo.main });
    assert.match(r.out, /repo registrado en este computador: /);
  }
  assert.doesNotMatch(ready.git("ls-remote", "--heads", "origin"), /chore\//);
});

test("--pr registers nothing when it only shows the steps, topics are out or a step fails", () => {
  for (const [args, env] of [[["--pr", ...ONLY], {}], [["--yes", "--pr", ...ONLY.slice(0, -1), `${ONLY.at(-1)},topics`], {}], [["--yes", "--pr", ...ONLY], { CI: "true" }]]) {
    const repo = readyRepo({ origin: true });

    const r = apply(repo, args, { ...NINE, ...env });

    assert.equal(board(repo), null, `${args.join(" ")}\n${r.out}\n${r.err}`);
  }
});

test("a checkout that --pr cannot register is noted with the command, and the run is fine", () => {
  const repo = readyRepo({ origin: true });

  const r = apply(repo, ["--yes", "--pr", ...ONLY], { ...NINE, FAKE_REGISTER_ERROR: "no origin" });

  assert.equal(r.status, 0, r.err);
  assert.match(r.out, /no se registró el repo en este computador: no origin; para reintentar, corre '.*topics register'/);
});

test("in CI and in Claude's cloud nothing is registered nor noted", () => {
  for (const env of [{ CI: "true" }, { CI: "1" }, { FAKE_REGISTER_CLOUD: "1" }]) {
    for (const repo of [topicsRepo({ flow: "0.9.0" }), readyRepo()]) {
      const applied = apply(repo, undefined, { ...NINE, ...env });
      assert.equal(applied.status, 0, applied.err);
      assert.doesNotMatch(applied.out, /registr/i);
      const checked = doctor(repo, { ...NINE, ...env });
      assert.doesNotMatch(checked.out, /topics: register/);
      if (env.CI !== undefined) assert.deepEqual(registers(repo), []);
      assert.equal(board(repo), null);
    }
  }
});

test("doctor notes a checkout that is not registered or moved, without failing nor writing", () => {
  const repo = readyRepo();

  const fresh = doctor(repo, NINE);
  assert.deepEqual(registers(repo), [ASK]);
  assert.equal(board(repo), null);
  const note = topicsLines(fresh.out).find((line) => line.startsWith("· topics: register: "));
  assert.match(note ?? "", RETRY);
  assert.doesNotMatch(fresh.out, /✗ topics/);

  writeFileSync(repo.board, JSON.stringify({ "o/r": "/old/place" }));
  const moved = doctor(repo, NINE);
  assert.match(moved.out, /· topics: register: .*\/old\/place/);
  assert.equal(moved.status, fresh.status);

  writeFileSync(repo.board, JSON.stringify({ "o/r": repo.main }));
  const registered = doctor(repo, NINE);
  assert.deepEqual(topicsLines(registered.out), ["✓ topics: al día"]);
  assert.equal(registered.status, fresh.status);
});

test("doctor notes why the register cannot tell, without failing, and asks nothing in a repo without topics", () => {
  const broken = doctor(readyRepo(), { ...NINE, FAKE_REGISTER_ERROR: "board.json is broken" });
  const [, note = ""] = topicsLines(broken.out);
  assert.match(note, /^· topics: register.*board\.json is broken/);
  assert.equal(broken.status, doctor(readyRepo(), NINE).status);
  const without = topicsRepo({ flow: "0.9.0" });
  doctor(without, NINE);
  assert.deepEqual(registers(without), []);
});

test("a repo with topics gets the panel's scripts under the separator, once, and none if it said no to topics", () => {
  const repo = topicsRepo({ topics: true });
  repo.write("package.json", { scripts: { dev: "vite", "claude:auto": "claude --settings .claude/repo-guard.auto-mode.json", test: "vitest" } });

  const off = apply(repo, ["--yes", "--skip", `topics,${ONLY[1]}`]);
  assert.equal(off.status, 0, off.err);
  assert.deepEqual(Object.keys(repo.read("package.json").scripts), ["dev", "test", "// --- Agent Kitchen ---", "claude:auto"]);

  const r = apply(repo);
  assert.equal(r.status, 0, r.err);
  assert.match(r.out, /Comandos de las herramientas juntos/);
  const { scripts } = repo.read("package.json");
  assert.deepEqual(Object.keys(scripts), ["dev", "test", "// --- Agent Kitchen ---", "claude:auto", "board:start", "board:start:background", "board:stop", "board:status"]);
  assert.match(scripts["board:start"], /topics-board@latest serve$/);

  assert.doesNotMatch(apply(repo).out, /Comandos de las herramientas/);
});
