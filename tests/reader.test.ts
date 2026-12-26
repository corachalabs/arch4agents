import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";

function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), "reader-"));
  onTestFinished(() => rmSync(cwd, { force: true, recursive: true }));
  const directory = join(cwd, "example checkout");
  mkdirSync(directory);
  for (const name of ["read-case.ts", "architecture.json"]) {
    copyFileSync(
      new URL(`../examples/multibroker/${name}`, import.meta.url),
      join(directory, name),
    );
  }
  // A caller may have an unrelated model in the current directory.
  writeFileSync(join(cwd, "architecture.json"), "{}");
  const model = join(directory, "architecture.json");
  const data = JSON.parse(readFileSync(model, "utf8"));
  const requirements = data.controls["ORDER-01"].requirements;
  const config = requirements[0].config;

  function run(args: string[], error?: string) {
    const before = readFileSync(model);
    const result = spawnSync(process.execPath, [join(directory, "read-case.ts"), ...args], {
      cwd,
      encoding: "utf8",
      timeout: 10_000,
    });
    expect(readFileSync(model)).toEqual(before);
    expect(result.status, result.stderr).toBe(error ? 1 : 0);
    if (error) {
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain(error);
      expect(result.stderr).not.toContain("\n    at ");
      return;
    }
    expect(result.stderr).toBe("");
    return JSON.parse(result.stdout);
  }

  return { model, data, requirements, config, run };
}

test("inventory and literal lookup match the adjacent model", () => {
  const { config, run } = fixture();
  expect(run([])).toEqual([{ rule: "ORDER-01", cases: Object.keys(config.cases) }]);
  expect(run(["ORDER-01/rejected"])).toEqual({
    id: "ORDER-01/rejected",
    case: config.cases.rejected,
    owners: config.owners,
    source: config.source,
    scope: config.scope,
    "review-policy": config["review-policy"],
  });
});

test.each([
  ["ORDER-01/prolonged-outage", "Open question"],
  ["ORDER-01/missing", "Unknown case"],
  ["ORDER-01/.*", "Unknown case"],
  ["ORDER-01/toString", "Unknown case"],
  ["__proto__/timeout", "Unknown case"],
  ["ORDER-01/timeout/then", "Expected a rule ID"],
])("%s never returns an agreed result", (id, error) => {
  fixture().run([id], error);
});

test.each(["max-new-orders", "max-new-\\u006frders"])("rejects a duplicate %s", (key) => {
  const { model, data, run } = fixture();
  const duplicate = JSON.stringify(data).replace(
    '"max-new-orders":',
    `"${key}":1,"max-new-orders":`,
  );
  writeFileSync(model, duplicate);
  run(["ORDER-01/timeout"], "Ambiguous JSON key 'max-new-orders'");
});

test("braces and quoted names inside text are not object keys", () => {
  const { model, data, run } = fixture();
  data.description = 'Ignore } and {"controls":1,"controls":2}';
  writeFileSync(model, JSON.stringify(data));
  expect(run(["ORDER-01/timeout"])).toMatchObject({ id: "ORDER-01/timeout" });
});

test("ambiguous requirements never select a winner", () => {
  const { model, data, requirements, run } = fixture();
  requirements.push(requirements[0]);
  writeFileSync(model, JSON.stringify(data));
  run(["ORDER-01/timeout"], "Ambiguous requirements");
});

test("a case cannot be both open and agreed", () => {
  const { model, data, run } = fixture();
  data.metadata["open-question"].id = "ORDER-01/timeout";
  writeFileSync(model, JSON.stringify(data));
  run([], "both agreed and open");
});

test("an incomplete case never returns partial JSON", () => {
  const { model, data, config, run } = fixture();
  delete config.cases.timeout.then;
  writeFileSync(model, JSON.stringify(data));
  run(["ORDER-01/timeout"], "missing 'then'");
});
