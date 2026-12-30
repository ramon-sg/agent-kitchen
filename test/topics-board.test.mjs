// Tests of doctor's check of the topics panel: only on macOS with its LaunchAgent in HOME does
// it ask http://127.0.0.1:<port>/api/health. The server is a fake on a random port, in its own
// process (the CLI runs synchronously), and HOME is temporary.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeRepo } from "./helpers.mjs";

const SERVER = `
const [status, body] = process.argv.slice(1);
const server = require("node:http").createServer((request, response) => {
  if (body === "hang") return;
  if (request.url === "/moved") return response.end('{"ok":true,"name":"topics-board"}');
  if (request.url !== "/api/health") return response.writeHead(404).end();
  response.writeHead(Number(status), { location: "/moved" }).end(body);
});
server.listen(0, "127.0.0.1", () => console.log(server.address().port));
process.stdin.resume().on("end", () => process.exit());
`;
const HEALTHY = '{"ok":true,"name":"topics-board"}';
const children = [];
after(() => children.forEach((child) => child.kill()));

// A fake server that answers /api/health with `status` and `body` ("hang": never).
async function serve(body = HEALTHY, status = 200) {
  const child = spawn(process.execPath, ["-e", SERVER, String(status), body], { stdio: ["pipe", "pipe", "inherit"] });
  children.push(child);
  return Number(await new Promise((resolve) => child.stdout.once("data", resolve)));
}

// A port where nothing listens.
async function closedPort() {
  const port = await serve();
  const child = children.at(-1);
  await new Promise((resolve) => child.once("exit", resolve).kill());
  return port;
}

// A repo whose HOME has the panel installed (unless `installed` is false) and a board.json.
function panel({ port, config = JSON.stringify({ port }), installed = true } = {}) {
  const repo = makeRepo();
  if (installed) {
    mkdirSync(join(repo.home, "Library", "LaunchAgents"), { recursive: true });
    writeFileSync(join(repo.home, "Library", "LaunchAgents", "com.ramon-sg.topics-board.plist"), "<plist/>\n");
  }
  mkdirSync(join(repo.home, ".config", "agent-kitchen"), { recursive: true });
  writeFileSync(join(repo.home, ".config", "agent-kitchen", "board.json"), config);
  return repo;
}

// Runs doctor as if on `platform`, whatever runs the tests.
const doctor = (repo, { platform = "darwin", args = [] } = {}) => repo.cli(["doctor", ...args], { env: { NODE_OPTIONS: `--import=data:text/javascript,Object.defineProperty(process,'platform',{value:'${platform}'})` } });
const lines = (out) => out.split("\n").filter((line) => line.includes("topics-board"));

test("doctor says nothing without the panel installed, nor on another system", async () => {
  const port = await closedPort();

  assert.deepEqual(lines(doctor(panel({ port, installed: false })).out), []);
  assert.deepEqual(lines(doctor(panel({ port }), { platform: "linux" }).out), []);
});

test("in a repo with topics, doctor says how to install the panel, unless the person said no", () => {
  const repo = panel({ installed: false });
  repo.write("docs/topics/README.md", "# Topics\n");
  assert.deepEqual(lines(doctor(repo).out), ["· topics-board: el panel de temas no está en segundo plano en este Mac: ábrelo con npx topics-board serve, o déjalo siempre abierto con npx topics-board service install"]);

  writeFileSync(join(repo.home, ".config", "agent-kitchen", "computer.json"), '{"declined":["panel"]}');
  assert.deepEqual(lines(doctor(repo).out), []);
});

test("doctor passes a panel that answers", async () => {
  const port = await serve();

  assert.deepEqual(lines(doctor(panel({ port })).out), [`✓ topics-board: el panel responde en el puerto ${port}`]);
});

test("doctor warns, without failing, when the panel does not answer", async () => {
  const silent = await closedPort();
  for (const port of [silent, await serve("hang"), await serve('{"ok":false,"name":"topics-board"}', 503)]) {
    const repo = panel({ port });

    const r = doctor(repo);

    assert.deepEqual(lines(r.out), [`· topics-board: el panel está instalado y no responde en el puerto ${port}; revísalo con 'npx topics-board service status'`]);
    assert.equal(r.status, doctor(panel({ port, installed: false })).status);
  }
});

test("doctor says that another program uses the port, and follows no redirect", async () => {
  for (const [body, status] of [["hello", 200], ['{"ok":true,"name":"other"}', 200], ["null", 200], ["", 302], ["", 404]]) {
    const port = await serve(body, status);

    assert.deepEqual(lines(doctor(panel({ port })).out), [`· topics-board: el panel está instalado, pero otro programa usa el puerto ${port}; revísalo con 'npx topics-board service status'`], `${status} ${body}`);
  }
});

test("doctor speaks English when asked", async () => {
  const port = await closedPort();

  assert.deepEqual(lines(doctor(panel({ port }), { args: ["--lang", "en"] }).out), [`· topics-board: the panel is installed and does not answer on port ${port}; look with 'npx topics-board service status'`]);
});

test("doctor uses port 4790 when board.json has no usable port", () => {
  // Nothing may be asked of the real 4790: fetch is replaced, and only tells what it was asked.
  // It goes encoded: Node 20 cuts a data: URL at its first "?".
  const spy = "Object.defineProperty(process,'platform',{value:'darwin'});const real=fetch;globalThis.fetch=(url,o)=>String(url).includes('/api/health')?Promise.resolve(Response.json({ok:true,name:'topics-board'})):real(url,o)";
  for (const config of ["{broken", "null", "{}", '{"port":"5000"}', '{"port":80}', '{"port":65536}', '{"port":5000.5}']) {
    const r = panel({ config }).cli(["doctor"], { env: { NODE_OPTIONS: `--import=data:text/javascript,${encodeURIComponent(spy)}` } });

    assert.deepEqual(lines(r.out), ["✓ topics-board: el panel responde en el puerto 4790"], config);
    assert.equal(r.err, "", config);
  }
});
