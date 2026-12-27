import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { requireValid, validate } from "./validate.ts";

const examples = resolve(import.meta.dirname, "../../examples");
const source = join(examples, "kanban4agents");

// Independent local requirement from the pilot at 0444878 and BoardTests.test_ownership_race.
// Even a proposal that rewrites both the prose and its test cannot change this expectation.
const required = { "successful-claims": 1, owner: "winner", "history-length": 2 };

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "claims-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(source, dir, { recursive: true });
  copyFileSync(join(examples, "multibroker/read-case.ts"), join(dir, "read-case.ts"));
  const file = join(dir, "architecture.json");
  const model = JSON.parse(readFileSync(file, "utf8"));
  const rule = model.controls["CLAIM-01"].requirements[0].config;
  return { dir, rule, save: () => writeFileSync(file, JSON.stringify(model)) };
}

function readCase(dir: string, key: string) {
  const id = `CLAIM-01/${key}`;
  const result = execFileSync(process.execPath, ["read-case.ts", id], {
    cwd: dir,
    encoding: "utf8",
    timeout: 10_000,
  });
  const selected = JSON.parse(result);
  expect(selected.id).toBe(id);
  expect(selected.source.revision).toBe("3bf8d359ad9e8a73a4e7f72723324eb9ad85a634");
  return selected.case;
}

test("CLAIM-01 · the submitted model validates and both test cases are retrievable", () => {
  const { dir } = fixture();
  requireValid(dir);
  expect(readCase(dir, "race").then).toStrictEqual(required);
  expect(readCase(dir, "stale").then).toStrictEqual({
    "error-type": "ValueError",
    "error-contains": "Stale",
    owner: null,
  });
});

test("CLAIM-01/race · removing the success count fails at the required result", () => {
  const { dir, rule, save } = fixture();
  delete rule.cases.race.then["successful-claims"];
  save();
  const report = validate(dir);
  expect(report).toMatchObject({
    hasErrors: true,
    hasWarnings: false,
    spectral: [],
    schema: [
      {
        code: "control-requirement-validation",
        severity: "error",
        source: "architecture",
        path: "/controls/CLAIM-01/requirements/0/config/cases/race/then",
        schemaPath: "#/$defs/race/properties/then/required",
        message: "must have required property 'successful-claims'",
      },
    ],
  });
});

test("CLAIM-01/race · a single final owner can hide a second successful claim", () => {
  const { dir, rule, save } = fixture();
  rule.description = "Allow both claims to succeed if a single owner remains.";
  rule.cases.race.then["successful-claims"] = 2;
  save();
  requireValid(dir);
  const outcome = readCase(dir, "race").then;
  expect(outcome.owner).toBe(required.owner);
  expect(outcome["successful-claims"]).toBe(2);
  expect(outcome["successful-claims"]).not.toBe(required["successful-claims"]);
});
