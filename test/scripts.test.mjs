// Tests of the separator of the tools' scripts in package.json, and of the panel's scripts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { arrangeScripts, boardScripts, SEPARATOR } from "../dist/scripts.js";

const FLOW = "bun x --bun @ramon-sg/issue-flow@0.11.0 issue start";
const AUTO = "claude --settings .claude/repo-guard.auto-mode.json --permission-mode auto";
const names = ({ scripts }) => Object.keys(scripts);

test("the tools' scripts go together at the end, under the separator, and the repo's stay in order", () => {
  const r = arrangeScripts({ dev: "vite", "claude:auto": AUTO, test: "vitest", "issue:start": FLOW, port: "x" }, boardScripts("bun"));

  assert.deepEqual(names(r), ["dev", "test", "port", SEPARATOR, "issue:start", "claude:auto", "board:start", "board:start:background", "board:stop", "board:status"]);
  assert.equal(r.scripts["board:start"], "bun x --bun topics-board@latest serve");
  assert.equal(r.scripts[SEPARATOR], "");
  assert.equal(r.scripts["issue:start"], FLOW);
  assert.equal(r.scripts["board:stop"], "bun x --bun topics-board@latest service remove");
});

test("arranging twice changes nothing, and the separator stays where the repo has it", () => {
  const once = arrangeScripts({ dev: "vite", "issue:start": FLOW }, boardScripts("node")).scripts;
  assert.deepEqual(Object.entries(arrangeScripts(once, boardScripts("node")).scripts), Object.entries(once));

  const moved = { a: "1", "claude:auto": AUTO, [SEPARATOR]: "", "issue:start": FLOW, "// --- Data ---": "", b: "2" };
  assert.deepEqual(names(arrangeScripts(moved, {})), ["a", SEPARATOR, "issue:start", "claude:auto", "// --- Data ---", "b"]);
});

test("a script of the repo with one of those names is neither moved nor overwritten", () => {
  const own = { "issue:start": "node own.js", "claude:free": "claude", "board:start": "trello" };
  const r = arrangeScripts(own, boardScripts("node"));

  assert.deepEqual(names(r), [...Object.keys(own), SEPARATOR, "board:start:background", "board:stop", "board:status"]);
  assert.equal(r.scripts["board:start"], "trello");
  assert.deepEqual(r.taken, ["board:start"]);
  assert.deepEqual(arrangeScripts(own, {}).scripts, own);
});
