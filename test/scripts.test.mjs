// Tests of the separator of the tools' scripts in package.json, and of the panel's scripts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { arrangeScripts, boardScripts, SEPARATOR } from "../dist/scripts.js";

const FLOW = "bun x --bun @ramon-sg/issue-flow@0.11.0 issue start";
const AUTO = "claude --settings .claude/repo-guard.auto-mode.json --permission-mode auto";
const names = ({ scripts }) => Object.keys(scripts);

test("the tools' scripts go together at the end, under the separator, and the repo's stay in order", () => {
  const r = arrangeScripts({ dev: "vite", "claude:auto": AUTO, test: "vitest", "issue:start": FLOW, port: "x" }, boardScripts("bun"));

  assert.deepEqual(names(r), ["dev", "test", "port", SEPARATOR, "issue:start", "claude:auto", "board", "board:on", "board:off", "board:link", "board:app"]);
  assert.equal(r.scripts.board, "bun x --bun topics-board@latest serve");
  assert.equal(r.scripts[SEPARATOR], "");
  assert.equal(r.scripts["issue:start"], FLOW);
  assert.equal(r.scripts["board:off"], "bun x --bun topics-board@latest off");
});

test("arranging twice changes nothing, and the separator stays where the repo has it", () => {
  const once = arrangeScripts({ dev: "vite", "issue:start": FLOW }, boardScripts("node")).scripts;
  assert.deepEqual(Object.entries(arrangeScripts(once, boardScripts("node")).scripts), Object.entries(once));

  const moved = { a: "1", "claude:auto": AUTO, [SEPARATOR]: "", "issue:start": FLOW, "// --- Data ---": "", b: "2" };
  assert.deepEqual(names(arrangeScripts(moved, {})), ["a", SEPARATOR, "issue:start", "claude:auto", "// --- Data ---", "b"]);
});

test("a script of the repo with one of those names is neither moved nor overwritten", () => {
  const own = { "issue:start": "node own.js", "claude:free": "claude", board: "trello" };
  const r = arrangeScripts(own, boardScripts("node"));

  assert.deepEqual(names(r), [...Object.keys(own), SEPARATOR, "board:on", "board:off", "board:link", "board:app"]);
  assert.equal(r.scripts.board, "trello");
  assert.deepEqual(r.taken, ["board"]);
  assert.deepEqual(arrangeScripts(own, {}).scripts, own);
});

test("the panel's scripts of 0.18 give way to the new ones, and one the repo changed stays", () => {
  const old = { dev: "vite", [SEPARATOR]: "", "board:start": "bun x --bun topics-board@latest serve", "board:start:background": "bun x --bun topics-board@latest service install", "board:stop": "bun x --bun topics-board@latest service remove", "board:status": "bun x --bun topics-board@latest service status", other: "x" };

  assert.deepEqual(names(arrangeScripts(old, boardScripts("bun"))), ["dev", SEPARATOR, "board", "board:on", "board:off", "board:link", "board:app", "other"]);
  assert.deepEqual(names(arrangeScripts({ "board:stop": "node stop.js" }, boardScripts("bun"))).slice(0, 2), ["board:stop", SEPARATOR]);
  assert.deepEqual(arrangeScripts(old, {}).scripts, old);
});
