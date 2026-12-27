import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, onTestFinished, test } from "vitest";

const cli = resolve(import.meta.dirname, "../src/cli.ts");
const examples = resolve(import.meta.dirname, "../examples");
const reader = "read-case.ts";
const model = "architecture.json";

function pilot(name: string) {
  const cwd = mkdtempSync(join(tmpdir(), "pilot review "));
  onTestFinished(() => rmSync(cwd, { recursive: true, force: true }));
  copyFileSync(join(examples, "multibroker", reader), join(cwd, reader));
  copyFileSync(join(examples, name, model), join(cwd, model));
  const original = readFileSync(join(cwd, model));

  function run(args: string[], status = 0) {
    const result = spawnSync(process.execPath, args, { cwd, encoding: "utf8", timeout: 10_000 });
    expect(result.status, result.error?.message ?? result.stderr).toBe(status);
    expect(readFileSync(join(cwd, model))).toEqual(original);
    expect(readdirSync(cwd).sort()).toEqual([model, reader]);
    if (status) {
      expect(result.stdout).toBe("");
      return result.stderr;
    }
    expect(result.stderr).toBe("");
    return JSON.parse(result.stdout);
  }
  return run;
}

test.each(["kanban4agents", "multibroker"])("%s · list and show match the reader", (name) => {
  const run = pilot(name);
  const inventory: { rule: string; cases: string[] }[] = run([reader]);
  const { version, rules } = run([cli, "list", model, "--json"]);
  expect(version).toBe(1);
  expect(rules).toHaveLength(inventory.length);
  const questions =
    name === "multibroker"
      ? [expect.objectContaining({ id: "ORDER-01/prolonged-outage", status: "pending" })]
      : [];
  for (const { rule, cases } of inventory) {
    const summary = { id: rule, cases: cases.sort(), status: "proposed", questions };
    for (const key of cases) {
      const id = `${rule}/${key}`;
      const reference = run([reader, id]);
      const { owners, source, scope, "review-policy": policy } = reference;
      expect(rules).toContainEqual(
        expect.objectContaining({ ...summary, owners, source, scope, "review-policy": policy }),
      );
      const result = run([cli, "show", model, id, "--json"]);
      expect(result).toMatchObject({ ...reference, version: 1, status: "proposed", questions });
      expect(result.case).toStrictEqual(reference.case);
      if (id === "CLAIM-01/race") {
        expect(result.case.then).toMatchObject({ "successful-claims": 1, owner: "winner" });
      }
      if (id === "ORDER-01/timeout") {
        expect(result.case.then).toMatchObject({ "max-new-orders": 0, "reconcile-a": true });
      }
    }
  }
});

test.each([
  ["kanban4agents", "CLAIM-01/missing", "Unknown case"],
  ["multibroker", "ORDER-01/missing", "Unknown case"],
  ["multibroker", "ORDER-01/.*", "Unknown case"],
  ["multibroker", "ORDER-01/prolonged-outage", "Open question"],
])("%s · neither reader supplies an outcome for %s", (name, id, diagnostic) => {
  const run = pilot(name);
  expect(run([reader, id], 1)).toContain(diagnostic);
  expect(run([cli, "show", model, id, "--json"], 3)).toContain(diagnostic);
});
