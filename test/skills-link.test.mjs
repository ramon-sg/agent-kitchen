// Tests of the link that lets Claude see the skills: skills-manager copies them to
// .agents/skills and Claude looks in .claude/skills. One link for the whole folder when the
// repo has nothing of its own there; otherwise a link for each missing skill, touching nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, renameSync, symlinkSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { installedRepo, makeFreshRepo } from "./helpers.mjs";

const ONLY_SKILLS = ["--skip", "issue-flow,agent-cloud-kit,claude-repo-guard,agents-md,topics,skills-manager"];

// A repo with skills in .agents/skills and nothing in .claude/skills.
function repoWithSkills(options = {}) {
  const repo = installedRepo(options);
  for (const name of ["close-pr", "code-audit"]) skill(repo, `.agents/skills/${name}`);
  return repo;
}

const skill = (repo, path) => {
  mkdirSync(join(repo.main, path), { recursive: true });
  repo.write(`${path}/SKILL.md`, "# skill\n");
};

// A link in .claude/skills, as agent-cloud-kit init leaves its own.
function linkOne(repo, name) {
  mkdirSync(join(repo.main, ".claude/skills"), { recursive: true });
  symlinkSync(`../../.agents/skills/${name}`, join(repo.main, ".claude/skills", name));
}

const claude = (repo, name = "") => join(repo.main, ".claude/skills", name);
const isWhole = (repo) => lstatSync(claude(repo)).isSymbolicLink() && readlinkSync(claude(repo)) === "../.agents/skills";

test("a new repo ends with every skill linked, also after agent-cloud-kit linked only its own", () => {
  const repo = makeFreshRepo();
  skill(repo, ".agents/skills/cloud-ready");
  linkOne(repo, "cloud-ready");

  const r = repo.cli(["apply", "--yes"]);

  assert.equal(r.status, 0, `${r.out}\n${r.err}`);
  assert.ok(isWhole(repo));
  assert.ok(existsSync(claude(repo, "planning/SKILL.md")));
  assert.ok(existsSync(claude(repo, "cloud-ready/SKILL.md")));
});

test("a repo that already has skills gets a step that links them, once", () => {
  const repo = repoWithSkills();

  const r = repo.cli(["apply", "--yes", ...ONLY_SKILLS]);

  assert.equal(r.status, 0, `${r.out}\n${r.err}`);
  assert.match(r.out, /sin enlazar para Claude/);
  assert.match(r.out, /✓ Skills enlazadas en \.claude\/skills/);
  assert.ok(isWhole(repo));
  assert.doesNotMatch(repo.cli(["apply", "--yes", ...ONLY_SKILLS]).out, /sin enlazar|Enlazar/);
});

test("a folder with only links to the repo's skills becomes the link to all of them", () => {
  const repo = repoWithSkills();
  linkOne(repo, "code-audit");

  assert.equal(repo.cli(["apply", "--yes", ...ONLY_SKILLS]).status, 0);

  assert.ok(isWhole(repo));
  assert.ok(existsSync(join(repo.main, ".agents/skills/code-audit/SKILL.md")));
});

test("a repo with skills of its own in .claude/skills keeps them and gets the missing links", () => {
  const repo = repoWithSkills();
  skill(repo, ".claude/skills/mine");
  skill(repo, ".claude/skills/close-pr");
  repo.write(".claude/skills/close-pr/SKILL.md", "# the repo's\n");

  assert.equal(repo.cli(["apply", "--yes", ...ONLY_SKILLS]).status, 0);

  assert.ok(lstatSync(claude(repo)).isDirectory());
  assert.ok(existsSync(claude(repo, "mine/SKILL.md")));
  assert.equal(readFileSync(claude(repo, "close-pr/SKILL.md"), "utf8"), "# the repo's\n");
  assert.equal(readlinkSync(claude(repo, "code-audit")), "../../.agents/skills/code-audit");
});

test("a .claude/skills that leads somewhere else is left alone, and doctor says so", () => {
  const repo = repoWithSkills();
  mkdirSync(join(repo.main, "otras"));
  mkdirSync(join(repo.main, ".claude"), { recursive: true });
  symlinkSync("../otras", claude(repo));

  assert.doesNotMatch(repo.cli(["apply", "--yes", ...ONLY_SKILLS]).out, /Skills enlazadas/);

  assert.equal(readlinkSync(claude(repo)), "../otras");
  assert.match(repo.cli(["doctor"]).out, /· skills: \.claude\/skills: .*no se tocó/);
});

test("nothing is written through a .claude that is a link, nor towards skills outside the repo", () => {
  const linked = repoWithSkills();
  const out = join(linked.tmp, "fuera");
  renameSync(join(linked.main, ".claude"), out);
  symlinkSync(out, join(linked.main, ".claude"));
  linked.cli(["apply", "--yes", ...ONLY_SKILLS]);
  assert.equal(lstatSync(join(out, "skills"), { throwIfNoEntry: false }), undefined);

  const outside = repoWithSkills();
  mkdirSync(join(outside.tmp, "ajenas/close-pr"), { recursive: true });
  writeFileSync(join(outside.tmp, "ajenas/close-pr/SKILL.md"), "# skill\n");
  outside.write(".agents/skills.json", { ...outside.read(".agents/skills.json"), paths: { skillsDir: relative(outside.main, join(outside.tmp, "ajenas")) } });
  outside.cli(["apply", "--yes", ...ONLY_SKILLS]);
  assert.equal(lstatSync(claude(outside), { throwIfNoEntry: false }), undefined);
  assert.match(outside.cli(["doctor"]).out, /\.claude\/skills no se tocó/);
});

test("doctor notes the missing links without failing, and nothing once they are there", () => {
  const repo = repoWithSkills();

  const before = repo.cli(["doctor"]);
  assert.equal(before.status, 0, before.out);
  assert.match(before.out, /· skills: \.claude\/skills: faltan skills/);

  repo.cli(["apply", "--yes", ...ONLY_SKILLS]);
  assert.doesNotMatch(repo.cli(["doctor"]).out, /skills: \.claude/);
});

test("--dry-run links nothing", () => {
  const repo = repoWithSkills();

  const r = repo.cli(["apply", "--dry-run", ...ONLY_SKILLS]);

  assert.match(r.out, /Enlazar las skills/);
  assert.equal(existsSync(claude(repo)), false);
});

test("--pr commits the link to the whole folder in place of a link git already had", () => {
  const repo = repoWithSkills({ origin: true });
  linkOne(repo, "code-audit");
  repo.git("add", "-A");
  repo.git("commit", "-q", "-m", "kit");
  repo.git("push", "-q", "origin", "main");

  const r = repo.cli(["apply", "--yes", "--pr", ...ONLY_SKILLS]);

  assert.equal(r.status, 0, `${r.out}\n${r.err}`);
  const branch = repo.git("ls-remote", "--heads", "origin").match(/refs\/heads\/(chore\S+)/)[1];
  repo.git("fetch", "-q", "origin", branch);
  assert.match(repo.git("ls-tree", "FETCH_HEAD", ".claude/skills"), /^120000 blob/);
});
