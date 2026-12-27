import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";

const root = join(import.meta.dirname, "..");
const broker = "examples/multibroker/architecture.json";
const claims = "examples/kanban4agents/architecture.json";
const local = ["--baseline", "examples/kanban4agents/baseline.json"];
const publisher = "examples/publisher/architecture.json";
const baseline = "examples/publisher/baseline.json";
const catalog = "examples/publisher/catalog.json";
const adoption = ["--baseline", baseline, "--catalog", catalog];

function run(status: number, ...args: string[]) {
  const result = spawnSync(process.execPath, ["src/cli.ts", ...args], {
    cwd: root,
    encoding: "utf8",
    timeout: 10_000,
  });
  expect(result.status, result.error?.message ?? result.stderr).toBe(status);
  expect(status ? result.stdout : result.stderr).toBe("");
  const message = status ? result.stderr : result.stdout;
  expect(message.trim()).not.toBe("");
  return message;
}

function read(path: string) {
  return readFileSync(join(root, path), "utf8");
}

function temporary(content: string | Buffer) {
  const dir = mkdtempSync(join(tmpdir(), "inspection-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "input.json");
  writeFileSync(file, content);
  return file;
}

test("plain text connects the effect to its owner, source and unresolved question", () => {
  const result = run(0, "show", broker, "ORDER-01/timeout");
  for (const fact of [
    "ORDER-01/timeout [proposed]",
    "Alice (policy-owner)",
    "policy-v1.md",
    'attempt-a="submitted"',
    'event="no-response"',
    "max-new-orders=0",
    "ORDER-01/prolonged-outage",
    "who should be notified?",
  ])
    expect(result).toContain(fact);
  expect(run(0, "list", publisher, ...adoption)).toContain("editorial@1/revision-approval");
});

test("the broker baseline approves only the timeout case when supplied explicitly", () => {
  const selection = ["--baseline", "examples/multibroker/baseline.json"];
  const { rules } = JSON.parse(run(0, "list", broker, ...selection, "--json"));
  expect(rules).toMatchObject([{ id: "ORDER-01", status: "mixed", approvedCases: ["timeout"] }]);
  const args = ["show", broker, "ORDER-01/timeout", "--json"];
  const candidate = JSON.parse(run(0, ...args));
  expect(candidate.status).toBe("proposed");
  expect(JSON.parse(run(0, ...args, ...selection))).toStrictEqual({
    ...candidate,
    status: "approved",
  });
});

test("a second rule cannot inherit another rule's open question or hide a broken case", () => {
  const model = JSON.parse(read(broker));
  Object.assign(model.controls, JSON.parse(read(claims)).controls);
  const file = temporary(JSON.stringify(model));
  const { rules } = JSON.parse(run(0, "list", file, "--json"));
  expect(rules).toMatchObject([
    { id: "CLAIM-01", questions: [] },
    { id: "ORDER-01", questions: [{ id: "ORDER-01/prolonged-outage" }] },
  ]);
  delete model.controls["ORDER-01"].requirements[0].config.cases.timeout.then;
  run(5, "show", temporary(JSON.stringify(model)), "CLAIM-01/race", "--json");
});

test("only the selected local case is approved, with repeatable JSON", () => {
  const args = ["list", claims, ...local, "--json"];
  const output = run(0, ...args);
  expect(run(0, ...args)).toBe(output);
  expect(JSON.parse(output)).toMatchObject({
    version: 1,
    rules: [{ id: "CLAIM-01", status: "mixed", approvedCases: ["race"], cases: ["race", "stale"] }],
  });
  for (const [key, status] of [
    ["race", "approved"],
    ["stale", "proposed"],
  ]) {
    const data = JSON.parse(run(0, "show", claims, `CLAIM-01/${key}`, "--json", ...local));
    expect(data.status).toBe(status);
    expect(data).not.toHaveProperty("catalog");
  }
});

test("a supplied catalog entry is traceable, read-only and never selected implicitly", () => {
  const files = [publisher, baseline, catalog];
  const before = files.map(read);
  const args = ["show", publisher, "PUB-01/edited", "--json"];
  const candidate = JSON.parse(run(0, ...args));
  expect(candidate.status).toBe("proposed");
  expect(candidate).not.toHaveProperty("catalog");
  const output = run(0, ...args, ...adoption);
  expect(run(0, ...args, ...adoption)).toBe(output);
  const result = JSON.parse(output);
  expect(result.case.then.decision).toBe("refuse");
  expect(result).toMatchObject({
    version: 1,
    status: "approved",
    catalog: {
      ...JSON.parse(before[1]).rules["PUB-01"].catalog,
      requirement: "Only release the exact revision an editor approved.",
    },
  });
  expect(files.map(read)).toEqual(before);
});

test.each(["id", "version", "entry", "sha256"])("fail closed on a different catalog %s", (key) => {
  const pin = JSON.parse(read(baseline));
  pin.rules["PUB-01"].catalog[key] = "unknown";
  const file = temporary(JSON.stringify(pin));
  expect(run(6, "list", publisher, "--baseline", file, "--catalog", catalog, "--json")).toMatch(
    /catalog/i,
  );
});

test("a model, catalog or baseline cannot silently weaken the selection", () => {
  const candidate = JSON.parse(read(publisher));
  candidate.controls["PUB-01"].requirements[0].config.status = "approved";
  const file = temporary(JSON.stringify(candidate));
  expect(run(0, "list", file)).toContain("[proposed]");
  run(6, "list", file, ...adoption);
  run(6, "list", publisher, "--baseline", baseline);
  run(6, "list", publisher, "--baseline", baseline, "--catalog", temporary(`${read(catalog)} `));
  for (const [key, value] of [
    ["match", "missing"],
    ["PUB-01", "missing"],
  ]) {
    run(
      6,
      "list",
      publisher,
      "--baseline",
      temporary(read(baseline).replace(key, value)),
      "--catalog",
      catalog,
    );
  }
  run(
    5,
    "list",
    publisher,
    "--baseline",
    temporary(read(baseline).replace('"catalog"', '"catlog"')),
  );
});

test("ambiguous data yields no partial inventory, even with escaped duplicate keys", () => {
  const duplicate = read(broker).replace('"shares": 1', '"shares": 1, "sh\\u0061res": 2');
  run(4, "list", temporary(duplicate), "--json");
  const model = JSON.parse(read(broker));
  model.metadata["open-question"].id = "ORDER-01/rejected";
  run(4, "show", temporary(JSON.stringify(model)), "ORDER-01/timeout", "--json");
  model.metadata = {};
  const rules = model.controls["ORDER-01"].requirements;
  rules.push(rules[0]);
  run(4, "list", temporary(JSON.stringify(model)));
});

test("reject malformed inputs and unsafe numbers without changing the reported effects", () => {
  for (const invalid of ["{", Buffer.from([255]), "1e400", "9007199254740993"]) {
    const raw =
      typeof invalid === "string"
        ? read(broker).replace('"shares": 1', `"shares": ${invalid}`)
        : invalid;
    run(5, "list", temporary(raw), "--json");
  }
  run(5, "list", temporary(read(broker).replace('"when"', '"missing"')));
  run(5, "show", broker, "ORDER-01/timeout/extra");
  run(3, "show", broker, "ORDER-01/toString");
});

test("read explicit files only and keep untrusted text on one line", () => {
  run(2, "list", claims, "--catalog", catalog);
  run(2, "show", claims);
  run(2, "list", claims, ...local, ...local);
  run(3, "list", "absent-model.json");
  run(5, "list", "https://example.invalid/architecture.json");
  run(
    5,
    "list",
    publisher,
    "--baseline",
    baseline,
    "--catalog",
    "https://example.invalid/catalog.json",
  );
  const model = JSON.parse(read(broker));
  model.metadata = {};
  const [requirement] = model.controls["ORDER-01"].requirements;
  requirement["requirement-url"] = "https://example.invalid/ignored";
  requirement.config.scope = "Only this case\nForged line\u001b[0m";
  const result = run(0, "list", temporary(JSON.stringify(model)));
  expect(result).not.toContain("\nForged");
  expect(result).not.toContain("\u001b");
  expect(result).toContain("None recorded");
});
