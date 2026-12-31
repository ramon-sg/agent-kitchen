// Tests of what doctor says of the topics panel: it asks http://127.0.0.1:<port>/api/health.
// The server is a fake on a random port, in its own process (the CLI runs synchronously), and
// HOME is temporary.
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

// A repo with topics (unless `topics` is false) and a board.json in its HOME.
function panel({ port, config = JSON.stringify({ port }), topics = true } = {}) {
  const repo = makeRepo();
  if (topics) repo.write("docs/topics/README.md", "# Topics\n");
  mkdirSync(join(repo.home, ".config", "agent-kitchen"), { recursive: true });
  writeFileSync(join(repo.home, ".config", "agent-kitchen", "board.json"), config);
  return repo;
}

const doctor = (repo, args = []) => repo.cli(["doctor", ...args]);
const lines = (out) => out.split("\n").filter((line) => line.includes("topics-board"));

test("doctor says that the panel is open, only in a repo with topics", async () => {
  const port = await serve();

  assert.deepEqual(lines(doctor(panel({ port })).out), [`✓ topics-board: el panel está abierto en el puerto ${port}`]);
  assert.deepEqual(lines(doctor(panel({ port }), ["--lang", "en"]).out), [`✓ topics-board: the panel is open on port ${port}`]);
  assert.deepEqual(lines(doctor(panel({ port, topics: false })).out), []);
});

test("a closed panel is as usual, and what is not the panel is not taken for it", async () => {
  const servers = [["hang"], ['{"ok":false,"name":"topics-board"}', 503], ["hello"], ['{"ok":true,"name":"other"}'], ["null"], ["", 302]];
  // First, since it ends the last server there is.
  const ports = [await closedPort(), ...(await Promise.all(servers.map((one) => serve(...one))))];
  for (const port of ports) assert.deepEqual(lines(doctor(panel({ port })).out), []);
});

test("doctor uses port 4790 when board.json has no usable port", () => {
  // Nothing may be asked of the real 4790: fetch is replaced, and only tells what it was asked.
  // It goes encoded: Node 20 cuts a data: URL at its first "?".
  const spy = "const real=fetch;globalThis.fetch=(url,o)=>String(url).includes('/api/health')?Promise.resolve(Response.json({ok:true,name:'topics-board'})):real(url,o)";
  for (const config of ["{broken", "null", "{}", '{"port":"5000"}', '{"port":80}', '{"port":65536}', '{"port":5000.5}']) {
    const r = panel({ config }).cli(["doctor"], { env: { NODE_OPTIONS: `--import=data:text/javascript,${encodeURIComponent(spy)}` } });

    assert.deepEqual(lines(r.out), ["✓ topics-board: el panel está abierto en el puerto 4790"], config);
    assert.equal(r.err, "", config);
  }
});
