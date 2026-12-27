import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, onTestFinished, test } from "vitest";

const root = dirname(import.meta.dirname);
const pilot = "examples/kanban4agents";
const model = `${pilot}/architecture.json`;
const pattern = ["--pattern", `${pilot}/pattern.json`];
const baseline = ["--baseline", `${pilot}/baseline.json`];
const reference = [...baseline, "--approved-model", model];
const publisher = "examples/publisher/architecture.json";
const pinned = "examples/publisher/baseline.json";
const catalog = "examples/publisher/catalog.json";

function validate(status: number, ...args: string[]) {
  const result = spawnSync(process.execPath, ["src/cli.ts", "validate", ...args], {
    cwd: root,
    timeout: 35_000,
    encoding: "utf8",
  });
  expect(result.status, result.error?.message ?? (result.stderr || result.stdout)).toBe(status);
  expect(result.stderr).toBe("");
  return result.stdout;
}

function report(status: number, ...args: string[]) {
  const output = JSON.parse(validate(status, ...args, "--json"));
  expect(output).toMatchObject({ version: 1, product: "unverified" });
  return output;
}

function fixture(name = "kanban4agents") {
  const dir = mkdtempDisposableSync(join(tmpdir(), "validation trial "));
  onTestFinished(() => dir.remove());
  cpSync(join(root, "examples", name), dir.path, { recursive: true });
  const file = join(dir.path, "architecture.json");
  const original = readFileSync(file, "utf8");
  const data = JSON.parse(original);
  const save = (raw = JSON.stringify(data)) => {
    writeFileSync(file, raw);
    return file;
  };
  return { file, data, original, save };
}

test("both interfaces report the pinned model and scope without running the product", () => {
  const args = [model, ...pattern, ...baseline];
  const before = readFileSync(join(root, model));
  const output = report(0, ...args);
  expect(output).toMatchObject({
    model: "valid",
    policy: "passed",
    checked: ["CLAIM-01/race"],
    findings: [],
    validator: { name: "@finos/calm-cli", version: "1.76.1" },
    inputs: {
      model: createHash("sha256").update(before).digest("hex"),
      pattern: expect.stringMatching(/^[a-f0-9]{64}$/),
    },
  });
  const readable = validate(0, ...args);
  expect(readable).toMatch(/Model\s+valid/);
  expect(readable).toMatch(/Policy\s+passed \(CLAIM-01\/race\)/);
  expect(readable).toMatch(/Product\s+unverified/);
  expect(readable).toContain(output.inputs.model);
  expect(readFileSync(join(root, model))).toEqual(before);
});

test("a missing count produces the same single FINOS diagnostic in both formats", () => {
  const { data, save } = fixture();
  delete data.controls["CLAIM-01"].requirements[0].config.cases.race.then["successful-claims"];
  const args = [save(), ...pattern];
  const output = report(1, ...args);
  const code = "control-requirement-validation";
  const path = "/controls/CLAIM-01/requirements/0/config/cases/race/then";
  expect(output).toMatchObject({
    model: "invalid",
    policy: "not-requested",
    findings: [
      {
        check: "calm",
        rule: "CLAIM-01",
        code,
        path,
        source: "architecture.json",
        message: expect.stringContaining("successful-claims"),
      },
    ],
  });
  const readable = validate(1, ...args);
  for (const fact of [code, path, "successful-claims", "unverified"])
    expect(readable).toContain(fact);
});

test("two successes pass CALM but fail the original case, even with one final owner", () => {
  const { data, save } = fixture();
  data.controls["CLAIM-01"].requirements[0].config.cases.race.then["successful-claims"] = 2;
  const changed = save();
  const result = report(1, changed, ...pattern, ...reference);
  expect(result).toMatchObject({
    model: "valid",
    policy: "failed",
    checked: ["CLAIM-01/race"],
    findings: [
      {
        check: "policy",
        code: "case-changed",
        rule: "CLAIM-01",
        source: expect.stringMatching(/^tests\/test_board.py@/),
      },
    ],
  });
  expect(report(3, changed, ...baseline).policy).toBe("incomplete");
  expect(report(3, changed, ...baseline, "--approved-model", changed).policy).toBe("incomplete");
});

test("the optional pattern is checked in addition to the model schema", () => {
  const { data, save } = fixture();
  data.relationships[0]["unique-id"] = "different-relationship";
  const changed = save();
  expect(report(0, changed).model).toBe("valid");
  expect(report(1, changed, ...pattern).model).toBe("invalid");
});

test("rewriting or removing the rule cannot grant approval", () => {
  const { data, save } = fixture();
  data.controls["CLAIM-01"].description = "Both workers may succeed.";
  expect(report(1, save(), ...reference)).toMatchObject({
    model: "valid",
    policy: "failed",
    findings: [{ code: "rule-changed", rule: "CLAIM-01" }],
  });
  delete data.controls;
  const removed = report(1, save(), ...reference);
  expect(removed.policy).toBe("failed");
  expect(removed.findings).toContainEqual(
    expect.objectContaining({ code: "rule-removed", rule: "CLAIM-01" }),
  );
});

test("an unavailable catalog keeps both the unresolved rule and an independent failure visible", () => {
  const { file, data, save } = fixture();
  const dir = dirname(file);
  const publisherDir = join(root, "examples/publisher");
  cpSync(join(publisherDir, "publisher.requirement.json"), join(dir, "publisher.requirement.json"));
  Object.assign(data.controls, JSON.parse(readFileSync(join(root, publisher), "utf8")).controls);
  const approved = join(dir, "approved.json");
  writeFileSync(approved, JSON.stringify(data));
  const selection = JSON.parse(readFileSync(join(root, pinned), "utf8"));
  selection.modelSha256 = createHash("sha256").update(readFileSync(approved)).digest("hex");
  selection.rules["CLAIM-01"] = { cases: ["race"] };
  const policyFile = join(dir, "combined.json");
  writeFileSync(policyFile, JSON.stringify(selection));
  data.controls["CLAIM-01"].requirements[0].config.cases.race.then["successful-claims"] = 2;
  const combined = report(
    1,
    save(),
    "--baseline",
    policyFile,
    "--approved-model",
    approved,
    "--catalog",
    join(dir, "missing.json"),
  );
  expect(combined).toMatchObject({
    model: "valid",
    policy: "failed",
    checked: ["CLAIM-01/race"],
    findings: [
      { rule: "CLAIM-01", code: "case-changed" },
      { rule: "PUB-01", code: "unresolved-policy" },
    ],
  });
});

test("duplicate case IDs and dangling rule links have distinct diagnostics", () => {
  const { data, original, save } = fixture();
  const duplicate = original.replace('"race": {', '"r\\u0061ce": {}, "race": {');
  const repeated = report(1, save(duplicate));
  expect(repeated.findings).toMatchObject([
    { code: "duplicate-case-id", rule: "CLAIM-01", check: "references" },
  ]);
  data.metadata = {
    "open-question": {
      id: "MISSING/next",
      owner: "policy-owner",
      status: "pending",
      question: "Who decides?",
    },
  };
  const dangling = report(1, save());
  expect(dangling.findings).toContainEqual(
    expect.objectContaining({ code: "unresolved-rule", rule: "MISSING", check: "references" }),
  );
});

test("a pinned catalog is required even if its model validates alone", () => {
  const args = [publisher, "--baseline", pinned];
  const selected = report(0, ...args, "--catalog", catalog);
  expect(selected).toMatchObject({
    model: "valid",
    policy: "passed",
    checked: ["PUB-01/edited", "PUB-01/match"],
  });
  const file = join(dirname(fixture("publisher").file), "alternate.json");
  writeFileSync(file, `${readFileSync(join(root, catalog), "utf8")} `);
  for (const extra of [[], ["--catalog", file]]) {
    expect(report(3, ...args, ...extra)).toMatchObject({
      model: "valid",
      policy: "incomplete",
      findings: [{ code: "unresolved-policy", rule: "PUB-01" }],
    });
  }
  const conflict = JSON.parse(readFileSync(join(root, pinned), "utf8"));
  conflict.rules["PUB-01"].catalog.version = "2";
  writeFileSync(file, JSON.stringify(conflict));
  expect(report(3, publisher, "--baseline", file, "--catalog", catalog).policy).toBe("incomplete");
});
