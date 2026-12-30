/**
 * @file The lint rules against unexplained shortcuts (`@ramon-sg/eslint-plugin`), for a repo
 * that already uses Oxlint or ESLint. The plugin has no command of its own, so this piece adds
 * the dependency and turns its rules on: in `.oxlintrc.json`, or in a flat ESLint config of a
 * shape it knows. A config it cannot change safely is left as it is, with what to add. The rules
 * may report code the repo already has, so it is always asked about and never done with `--yes`.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Check, Context, PieceStatus, Step } from "../piece.js";
import { dependencyVersion, isObject, readJson, setDependency, writeLike } from "../repo.js";
import { npmLatest } from "../tools.js";
import { ui } from "../texts/index.js";

/** The piece's name, as `--skip` takes it. */
export const NAME = "linter";

/** The plugin on npm. */
const PLUGIN = "@ramon-sg/eslint-plugin";

/** Oxlint's config, when it is JSON, and the ones in code, which win over nothing we may write. */
const OXLINT = ".oxlintrc.json";
const OXLINT_OTHERS = [".oxlintrc.jsonc", "oxlint.config.ts"];

/** ESLint's flat configs, and what an older config starts with. */
const FLAT = ["js", "mjs", "ts", "mts", "cjs", "cts"].map((extension) => `eslint.config.${extension}`);
const OLD = ["", ".js", ".cjs", ".json", ".yml", ".yaml"].map((extension) => `.eslintrc${extension}`);

/** The plugin's `recommended` rules, as Oxlint names them. */
const RULES = ["todo-needs-issue", "disable-needs-reason", "skipped-test-needs-issue", "stub-header"].map((rule) => `ramon-sg/${rule}`);

/** Where a flat config's list starts: an array, or the call that makes it. */
const LIST = /^export default (?:\[|defineConfig\(\[?|tseslint\.config\()/gm;

/** What to add by hand, for each linter. */
const OXLINT_LINES = `"jsPlugins": ["${PLUGIN}"], "rules": { ${RULES.map((rule) => `"${rule}": "error"`).join(", ")} }`;
const ESLINT_LINES = `import ramonSg from "${PLUGIN}"; … ramonSg.configs.recommended`;

/**
 * The linter of the repo the plugin works with. With both, Oxlint, so nothing is said twice.
 * @param root - The repo.
 * @returns It, or null: no linter, or an ESLint with the config older than the flat one.
 */
function linterOf(root: string): "oxlint" | "eslint" | null {
  const pkg = readJson(root, "package.json");
  if (dependencyVersion(pkg, "oxlint") !== null) return "oxlint";
  if (dependencyVersion(pkg, "eslint") === null) return null;
  const has = (file: string): boolean => existsSync(join(root, file));
  return OLD.some(has) && !FLAT.some(has) ? null : "eslint";
}

/**
 * Turns the rules on in `.oxlintrc.json`, keeping what the repo says of each.
 * @param root - The repo.
 * @returns Whether it could: not with comments in the file, nor with a config in code.
 */
function configureOxlint(root: string): boolean {
  if (OXLINT_OTHERS.some((file) => existsSync(join(root, file)))) return false;
  const file = join(root, OXLINT);
  if (!existsSync(file)) writeFileSync(file, "{}\n");
  let config: unknown;
  try {
    config = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return false;
  }
  if (!isObject(config)) return false;
  const plugins = config.jsPlugins ?? [];
  const rules = config.rules ?? {};
  if (!Array.isArray(plugins) || !isObject(rules)) return false;
  // Our own configs, if the repo extends them, already load the plugin.
  const loaded = JSON.stringify([plugins, config.extends ?? []]).includes(PLUGIN);
  const next = { ...config, ...(loaded ? {} : { jsPlugins: [...plugins, PLUGIN] }), rules: { ...rules, ...Object.fromEntries(RULES.filter((rule) => rules[rule] === undefined).map((rule) => [rule, "error"])) } };
  writeLike(root, OXLINT, next);
  return true;
}

/**
 * Puts the plugin's config first in a flat ESLint config, so the repo's own ones win.
 * @param text - The config.
 * @returns It with the plugin, or null if its shape is not one of those known.
 * @example withPlugin('import js from "x";\nexport default [js];\n')
 */
export function withPlugin(text: string): string | null {
  if (text.includes(PLUGIN)) return text;
  const lists = [...text.matchAll(LIST)];
  const first = /^import /m.exec(text);
  const [list] = lists;
  if (lists.length !== 1 || list === undefined || first === null || first.index > list.index || /\bramonSg\b/.test(text)) return null;
  // A line of a comment may start with "import " too.
  const before = text.slice(0, first.index);
  if (before.lastIndexOf("/*") > before.lastIndexOf("*/")) return null;
  const at = list.index + list[0].length;
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const line = /^\r?\n([ \t]*)/.exec(text.slice(at));
  const entry = line === null ? "ramonSg.configs.recommended, " : `${eol}${line[1]}ramonSg.configs.recommended,`;
  return `${text.slice(0, first.index)}import ramonSg from "${PLUGIN}";${eol}${text.slice(first.index, at)}${entry}${text.slice(at)}`;
}

/**
 * Turns the rules on in the repo's flat ESLint config.
 * @param root - The repo.
 * @returns Whether it could.
 */
function configureEslint(root: string): boolean {
  const file = FLAT.map((name) => join(root, name)).find((path) => existsSync(path));
  if (file === undefined) return false;
  const next = withPlugin(readFileSync(file, "utf8"));
  if (next === null) return false;
  writeFileSync(file, next);
  return true;
}

/**
 * The step that adds the plugin and turns its rules on. The run's install brings it.
 * @param linter - The repo's linter.
 * @param version - The plugin's version.
 * @returns The step.
 */
function step(linter: "oxlint" | "eslint", version: string): Step {
  const run = (context: Context): Promise<boolean> => {
    setDependency(context.root, PLUGIN, `^${version}`);
    const done = linter === "oxlint" ? configureOxlint(context.root) : configureEslint(context.root);
    context.note(done ? ui.pieces.linter.configured : ui.pieces.linter.byHand(linter === "oxlint" ? OXLINT_LINES : ESLINT_LINES));
    return Promise.resolve(true);
  };
  return { piece: NAME, checked: false, asks: ui.pieces.linter.ask, downloads: [], text: { kind: "linter-rules", version }, run };
}

/**
 * Whether the repo's linter has the plugin, and the step that adds it.
 * @param root - The repo.
 * @returns The piece's status, or null for a repo without a linter it works with.
 * @example (await linterStatus(root))?.installed // false
 */
export async function linterStatus(root: string): Promise<PieceStatus | null> {
  const linter = linterOf(root);
  if (linter === null) return null;
  const said = ui.pieces.linter;
  if (dependencyVersion(readJson(root, "package.json"), PLUGIN) !== null) return { name: NAME, summary: said.summary, installed: true, state: said.installed, steps: [] };
  const latest = await npmLatest(PLUGIN);
  const common = ui.pieces.common;
  return { name: NAME, summary: said.summary, installed: false, state: `${common.notInstalled}${latest === null ? common.npmDown : ""}`, steps: latest === null ? [] : [step(linter, latest)] };
}

/**
 * The note of a repo whose linter lacks the plugin.
 * @param root - The repo.
 * @returns The check, or nothing.
 * @example linterChecks(root) // []
 */
export function linterChecks(root: string): Check[] {
  if (linterOf(root) === null || dependencyVersion(readJson(root, "package.json"), PLUGIN) !== null) return [];
  return [{ name: NAME, status: "info", detail: ui.pieces.linter.missing }];
}
