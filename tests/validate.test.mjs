import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const root = resolve(import.meta.dirname, "..");
const tool = join(root, "tools/calm");
const example = join(root, "examples/multibroker");

function run(directory, args, cwd) {
  const result = spawnSync(process.execPath, [join(directory, "validate.mjs"), ...args], {
    cwd,
    timeout: 35_000,
    encoding: "utf8",
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

function checkout(t) {
  const dir = mkdtempSync(join(tmpdir(), "consumer checkout "));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("a consumer can check a local model outside the repository", (t) => {
  const cwd = checkout(t);
  const design = join(cwd, "my model");
  mkdirSync(design);
  for (const name of ["architecture.json", "pattern.json", "order.requirement.json"]) {
    copyFileSync(join(example, name), join(design, name));
  }
  const clean = run(tool, ["my model"], cwd);
  assert.equal(clean.status, 0, clean.stderr);
  assert.match(clean.stdout, /L1 passed/);

  rmSync(join(design, "order.requirement.json"));
  const broken = run(tool, ["my model"], cwd);
  assert.notEqual(broken.status, 0);
  assert.match(broken.stderr, /Inconclusive.*order\.requirement\.json/);
  assert.equal(broken.stdout, "");
});

test("a missing or mismatched local validator cannot produce a pass", (t) => {
  const cwd = checkout(t);
  for (const name of ["validate.mjs", "package.json"]) {
    copyFileSync(join(tool, name), join(cwd, name));
  }
  const missing = run(cwd, [example], cwd);
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /Inconclusive.*pnpm/);

  const cli = join(cwd, "node_modules/@finos/calm-cli");
  mkdirSync(cli, { recursive: true });
  writeFileSync(join(cli, "package.json"), JSON.stringify({ version: "0.0.0" }));
  const mismatch = run(cwd, [example], cwd);
  assert.notEqual(mismatch.status, 0);
  assert.match(mismatch.stderr, /Inconclusive.*pnpm/);
});

test("missing arguments cannot silently select another model", () => {
  const result = run(tool, [], example);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage: node validate.mjs/);
  assert.equal(result.stdout, "");
});
