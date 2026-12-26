import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { expect, onTestFinished, test } from "vitest";
import { requireValid, validate } from "./validate.ts";

const root = resolve(import.meta.dirname, "../..");
const example = "examples/multibroker";
const baseline = "7c62f62001550b28678d29459f2025f1a4d5e2f5";
const policy = "policy-v1.md";

interface OrderRule {
  source: { revision: string };
  description: string;
  owners: string[];
  scope: string;
  "review-policy": string;
  cases: {
    timeout: {
      then: {
        "max-new-orders"?: number;
        "reserved-at-a": number;
        "reconcile-a": boolean;
      };
    };
  };
}

function approvedFile(revision: string, file: string) {
  try {
    return execFileSync("git", ["show", `${revision}:${example}/${file}`], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
    });
  } catch (cause) {
    throw new Error(`Inconclusive. Cannot read approved ${file} at ${revision}.`, { cause });
  }
}

function rule(model: { controls: { "ORDER-01": { requirements: [{ config: OrderRule }] } } }) {
  return model.controls["ORDER-01"].requirements[0].config;
}

// Only the pinned model can select the approved source revision.
const approved = rule(JSON.parse(approvedFile(baseline, "architecture.json")));
const approvedPolicy = approvedFile(approved.source.revision, policy);
console.log(`Approved model ${baseline}, policy ${approved.source.revision}`);

function missingFile(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "multibroker-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  for (const file of ["architecture.json", "pattern.json", "order.requirement.json", policy]) {
    try {
      copyFileSync(join(root, example, file), join(dir, file));
    } catch (cause) {
      // CALM can still check the model. The independent review reports a missing policy.
      if (file === policy && missingFile(cause)) continue;
      throw new Error(`Inconclusive. Cannot copy ${file}.`, { cause });
    }
  }
  return dir;
}

function changeRule(dir: string, edit: (config: OrderRule) => void) {
  const file = join(dir, "architecture.json");
  const model = JSON.parse(readFileSync(file, "utf8"));
  edit(rule(model));
  writeFileSync(file, JSON.stringify(model, null, 2));
}

// Report differences for review. A text change alone does not establish a violation.
function review(dir: string) {
  const current = rule(JSON.parse(readFileSync(join(dir, "architecture.json"), "utf8")));
  const findings = [];
  if (!isDeepStrictEqual(current.source, approved.source)) {
    findings.push("Inconclusive. The source reference changed.");
  }
  try {
    if (readFileSync(join(dir, policy), "utf8") !== approvedPolicy) {
      findings.push("Purchase policy changed");
    }
  } catch (error) {
    if (!missingFile(error)) throw error;
    findings.push("Inconclusive. Missing purchase policy.");
  }
  for (const key of ["owners", "scope", "review-policy", "description"] as const) {
    if (!isDeepStrictEqual(current[key], approved[key])) findings.push(`Changed ${key}`);
  }
  if (!isDeepStrictEqual(current.cases.timeout, approved.cases.timeout)) {
    findings.push("ORDER-01/timeout differs from the approved case");
  }
  return findings;
}

test("L1 · the submitted model satisfies the pattern and requirement", () => {
  requireValid(fixture());
});

test("L1 · the reader resolves one unambiguous ORDER-01/timeout case", () => {
  const cwd = join(root, example);
  const output = execFileSync(process.execPath, ["read-case.ts", "ORDER-01/timeout"], {
    cwd,
    encoding: "utf8",
  });
  const model = JSON.parse(readFileSync(join(cwd, "architecture.json"), "utf8"));
  const selected = JSON.parse(output);
  expect(selected.id).toBe("ORDER-01/timeout");
  expect(selected.case).toStrictEqual(rule(model).cases.timeout);
});

test("L1 · a missing schema cannot count as the expected rejection", () => {
  const dir = fixture();
  rmSync(join(dir, "order.requirement.json"));
  expect(() => validate(dir)).toThrow(/Inconclusive.*order\.requirement\.json/);
});

test("L1 · a missing order limit produces exactly the intended diagnostic", () => {
  const dir = fixture();
  changeRule(dir, (config) => {
    delete config.cases.timeout.then["max-new-orders"];
  });

  const result = validate(dir);
  expect(result.hasErrors).toBe(true);
  expect(result.hasWarnings).toBe(false);
  expect(result.spectral).toStrictEqual([]);
  expect(result.schema).toHaveLength(1);
  expect(result.schema[0]).toMatchObject({
    code: "control-requirement-validation",
    severity: "error",
    source: "architecture",
    path: "/controls/ORDER-01/requirements/0/config/cases/timeout/then",
    schemaPath: "#/$defs/case/properties/then/required",
    message: "must have required property 'max-new-orders'",
  });
});

test("L2 · the submitted timeout decision matches the approved baseline", () => {
  expect(review(fixture())).toStrictEqual([]);
});

test("L2 · CALM accepts a timeout result that could buy a second share", () => {
  const dir = fixture();
  changeRule(dir, (config) => {
    config.cases.timeout.then["max-new-orders"] = 1;
  });
  requireValid(dir);
  expect(review(dir)).toStrictEqual(["ORDER-01/timeout differs from the approved case"]);
});

test("L2 · changing both the rule and its expected result cannot grant approval", () => {
  const dir = fixture();
  writeFileSync(join(dir, policy), "After two seconds of silence the platform may try B.");
  changeRule(dir, (config) => {
    config.description = "Release the reservation after two seconds without a reply.";
    config.cases.timeout.then["reserved-at-a"] = 0;
    config.cases.timeout.then["max-new-orders"] = 1;
    config.cases.timeout.then["reconcile-a"] = false;
  });
  requireValid(dir);
  expect(review(dir)).toStrictEqual([
    "Purchase policy changed",
    "Changed description",
    "ORDER-01/timeout differs from the approved case",
  ]);
});

test("L2 · a missing policy leaves the review inconclusive even when CALM passes", () => {
  const dir = fixture();
  rmSync(join(dir, policy), { force: true });
  requireValid(dir);
  expect(review(dir)).toStrictEqual(["Inconclusive. Missing purchase policy."]);
});
