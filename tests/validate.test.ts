import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, onTestFinished, test } from "vitest";

const root = resolve(import.meta.dirname, "..");
const tool = join(root, "tools/calm");
const example = join(root, "examples/multibroker");

function run(directory: string, args: string[], cwd: string) {
  const result = spawnSync(process.execPath, [join(directory, "validate.ts"), ...args], {
    cwd,
    timeout: 35_000,
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  expect(result.signal).toBeNull();
  return result;
}

function checkout() {
  const dir = mkdtempSync(join(tmpdir(), "consumer checkout "));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("a consumer can check a local model outside the repository", () => {
  const cwd = checkout();
  const design = join(cwd, "my model");
  mkdirSync(design);
  for (const name of ["architecture.json", "pattern.json", "order.requirement.json"]) {
    copyFileSync(join(example, name), join(design, name));
  }
  const clean = run(tool, ["my model"], cwd);
  expect(clean.status, clean.stderr).toBe(0);
  expect(clean.stdout).toMatch(/L1 passed/);

  rmSync(join(design, "order.requirement.json"));
  const broken = run(tool, ["my model"], cwd);
  expect(broken.status).not.toBe(0);
  expect(broken.stderr).toMatch(/Inconclusive.*order\.requirement\.json/);
  expect(broken.stdout).toBe("");
});

test("a missing or mismatched local validator cannot produce a pass", () => {
  const cwd = checkout();
  for (const name of ["validate.ts", "package.json"]) {
    copyFileSync(join(tool, name), join(cwd, name));
  }
  const missing = run(cwd, [example], cwd);
  expect(missing.status).not.toBe(0);
  expect(missing.stderr).toMatch(/Inconclusive.*pnpm/);

  const cli = join(cwd, "node_modules/@finos/calm-cli");
  mkdirSync(cli, { recursive: true });
  writeFileSync(join(cli, "package.json"), JSON.stringify({ version: "0.0.0" }));
  const mismatch = run(cwd, [example], cwd);
  expect(mismatch.status).not.toBe(0);
  expect(mismatch.stderr).toMatch(/Inconclusive.*pnpm/);
});

test("missing arguments cannot silently select another model", () => {
  const result = run(tool, [], example);
  expect(result.status).not.toBe(0);
  expect(result.stderr).toMatch(/Usage: node validate\.ts/);
  expect(result.stdout).toBe("");
});
