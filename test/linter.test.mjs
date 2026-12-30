// Tests of the linter's rules: who gets them offered, that --yes never adds them, and what the
// step writes in each shape of config.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { linterChecks, linterStatus, withPlugin } from "../dist/pieces/linter.js";
import { installedRepo, NPM } from "./helpers.mjs";

const PLUGIN = "@ramon-sg/eslint-plugin";
const RULES = { "ramon-sg/todo-needs-issue": "error", "ramon-sg/disable-needs-reason": "error", "ramon-sg/skipped-test-needs-issue": "error", "ramon-sg/stub-header": "error" };

// npm, for the units: only the plugin.
globalThis.fetch = async () => Response.json({ "dist-tags": { latest: "0.1.0" } });

// A folder with a package.json that has `deps`, and some files.
function folder(deps, files = {}) {
  const root = mkdtempSync(join(tmpdir(), "agent-kitchen-lint-"));
  writeFileSync(join(root, "package.json"), `${JSON.stringify({ devDependencies: deps }, null, 2)}\n`);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(root, name), text);
  return root;
}

// Runs the step of a folder, and gives its notes.
async function add(root) {
  const notes = [];
  const [step] = (await linterStatus(root)).steps;
  assert.equal(await step.run({ root, note: (text) => notes.push(text), fail: assert.fail }), true);
  assert.equal(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).devDependencies[PLUGIN], "^0.1.0");
  return notes.join("\n");
}

test("the rules are for a repo with Oxlint or a flat ESLint, and are never suggested", async () => {
  for (const [deps, files] of [[{}, {}], [{ eslint: "8.0.0" }, { ".eslintrc.json": "{}" }]]) {
    assert.equal(await linterStatus(folder(deps, files)), null);
    assert.deepEqual(linterChecks(folder(deps, files)), []);
  }
  const status = await linterStatus(folder({ oxlint: "1.90.0" }));
  assert.equal(status.steps[0].checked, false);
  assert.match(status.steps[0].asks, /errores en código que ya tienes/);
  assert.equal(linterChecks(folder({ eslint: "9.0.0" })).length, 1);

  const has = folder({ oxlint: "1.90.0", [PLUGIN]: "0.1.0" });
  assert.deepEqual([(await linterStatus(has)).steps, linterChecks(has)], [[], []]);
});

test("in .oxlintrc.json it adds the plugin and its rules, and what the repo says wins", async () => {
  const root = folder({ oxlint: "1.90.0", eslint: "9.0.0" }, { ".oxlintrc.json": '{\n\t"jsPlugins": ["other"],\n\t"rules": { "ramon-sg/stub-header": "off", "no-var": "error" }\n}\n' });

  assert.match(await add(root), /reglas activadas/);

  const text = readFileSync(join(root, ".oxlintrc.json"), "utf8");
  assert.deepEqual(JSON.parse(text), { jsPlugins: ["other", PLUGIN], rules: { ...RULES, "ramon-sg/stub-header": "off", "no-var": "error" } });
  assert.match(text, /^\t"jsPlugins"/m);

  const bare = folder({ oxlint: "1.90.0" });
  await add(bare);
  assert.deepEqual(JSON.parse(readFileSync(join(bare, ".oxlintrc.json"), "utf8")), { jsPlugins: [PLUGIN], rules: RULES });
});

test("a config it cannot change safely stays as it is, and the person is told what to add", async () => {
  const text = '{\n  // ours\n  "rules": {}\n}\n';
  const commented = folder({ oxlint: "1.90.0" }, { ".oxlintrc.json": text });
  assert.match(await add(commented), /Súmale: "jsPlugins"/);
  assert.equal(readFileSync(join(commented, ".oxlintrc.json"), "utf8"), text);

  const coded = folder({ oxlint: "1.90.0" }, { "oxlint.config.ts": "export default {};\n" });
  assert.match(await add(coded), /Súmale/);
  assert.equal(existsSync(join(coded, ".oxlintrc.json")), false);

  assert.match(await add(folder({ eslint: "9.0.0" }, { "eslint.config.js": "module.exports = [];\n" })), /Súmale: import ramonSg/);
});

test("in a flat ESLint config the plugin goes first, in the shapes it knows", async () => {
  const head = 'import ramonSg from "@ramon-sg/eslint-plugin";\nimport js from "x";\n';
  for (const [list, expected] of [
    ["export default [js];", "export default [ramonSg.configs.recommended, js];"],
    ["export default [\n  js,\n];", "export default [\n  ramonSg.configs.recommended,\n  js,\n];"],
    ["export default defineConfig([\n  js,\n]);", "export default defineConfig([\n  ramonSg.configs.recommended,\n  js,\n]);"],
    ["export default tseslint.config(\n  js,\n);", "export default tseslint.config(\n  ramonSg.configs.recommended,\n  js,\n);"],
  ]) assert.equal(withPlugin(`// @ts-check\nimport js from "x";\n${list}\n`), `// @ts-check\n${head}${expected}\n`);

  for (const text of ['/*\nimport this first\n*/\nimport js from "x";\nexport default [js];\n', 'import js from "x";\nexport default js;\n', "export default [];\n", 'import a from "x";\nconst ramonSg = 1;\nexport default [a];\n']) assert.equal(withPlugin(text), null, text);

  const root = folder({ eslint: "9.0.0" }, { "eslint.config.mjs": 'import js from "x";\nexport default [js];\n' });
  assert.match(await add(root), /reglas activadas/);
  assert.match(readFileSync(join(root, "eslint.config.mjs"), "utf8"), /\[ramonSg\.configs\.recommended, js\]/);
});

test("--yes leaves the linter alone, and doctor only notes it unless the repo said no", () => {
  const repo = installedRepo();
  repo.write("package.json", { devDependencies: { ...repo.read("package.json").devDependencies, oxlint: "1.90.0" } });
  const env = { FAKE_NPM: JSON.stringify({ ...NPM, [PLUGIN]: "0.1.0" }) };

  assert.match(repo.cli(["apply", "--dry-run"], { env }).out, /\[ \] Sumar al linter/);
  repo.cli(["apply", "--yes"], { env });
  assert.equal(repo.read("package.json").devDependencies[PLUGIN], undefined);
  assert.equal(repo.exists(".oxlintrc.json"), false);

  assert.match(repo.cli(["doctor"], { env }).out, /· linter: el linter no tiene/);
  repo.write(".agents/kitchen.json", { pieces: { linter: false } });
  assert.doesNotMatch(repo.cli(["doctor"], { env }).out, /· linter/);
});
