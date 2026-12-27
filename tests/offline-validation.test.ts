import { spawnSync } from "node:child_process";
import { cpSync, mkdtempDisposableSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";

const project = join(import.meta.dirname, "..");
const requirement = "order.requirement.json";

function fixture() {
  const dir = mkdtempDisposableSync(join(tmpdir(), "offline review "));
  onTestFinished(() => dir.remove());
  const design = join(dir.path, "design");
  cpSync(join(project, "examples/multibroker"), design, { recursive: true });
  return {
    cwd: dir.path,
    model: join(design, "architecture.json"),
    schema: join(design, requirement),
  };
}

function cli(cwd: string, exit: number, ...args: string[]) {
  // Fail the process on an outbound connection attempt, even if the CLI catches network errors.
  const guard =
    "import { Socket } from 'node:net'; Socket.prototype.connect = () => process.exit(99)";
  const result = spawnSync(
    process.execPath,
    [`--import=data:text/javascript,${encodeURIComponent(guard)}`, "src/cli.ts", ...args, "--json"],
    { cwd, encoding: "utf8", timeout: 10_000 },
  );
  expect(result.status, result.error?.message ?? result.stderr).toBe(exit);
  expect(result.stderr).toBe("");
  return JSON.parse(result.stdout);
}

function incomplete(cwd: string, code: string, ...args: string[]) {
  const report = cli(cwd, 3, "validate", ...args);
  expect(report).toMatchObject({ version: 1, model: "incomplete", product: "unverified" });
  expect(report.findings).toContainEqual(
    expect.objectContaining({ code, message: expect.stringMatching(/\S/) }),
  );
  return report;
}

test("a missing CALM installation leaves list and show available", () => {
  const { cwd, model } = fixture();
  for (const path of ["src", "tools/calm/validate.ts", "tools/calm/package.json"]) {
    cpSync(join(project, path), join(cwd, path), { recursive: true });
  }
  incomplete(cwd, "validator-unavailable", model);
  expect(cli(cwd, 0, "list", model).rules[0].id).toBe("ORDER-01");
  expect(cli(cwd, 0, "show", model, "ORDER-01/timeout").case.then["max-new-orders"]).toBe(0);
});

test("missing requested inputs cannot be silently skipped", () => {
  const { cwd, model, schema } = fixture();
  incomplete(project, "pattern-unavailable", model, "--pattern", join(cwd, "absent.json"));
  rmSync(schema);
  const result = incomplete(project, "requirement-unavailable", model);
  expect(result.findings).toContainEqual(
    expect.objectContaining({ rule: "ORDER-01", source: requirement }),
  );
});

test.each(["https://example.invalid/order.json", "../order.json"])(
  "reject a requirement outside the model directory at %s",
  (url) => {
    const { cwd, model, schema } = fixture();
    cpSync(schema, join(cwd, "order.json"));
    const data = JSON.parse(readFileSync(model, "utf8"));
    data.controls["ORDER-01"].requirements[0]["requirement-url"] = url;
    writeFileSync(model, JSON.stringify(data));
    incomplete(project, "unsupported-reference", model);
  },
);

test("reject nested remote references inside a local requirement", () => {
  const { model, schema } = fixture();
  const data = JSON.parse(readFileSync(schema, "utf8"));
  data.properties.name.$ref = "https://example.invalid/definitions.json#/$defs/text";
  writeFileSync(schema, JSON.stringify(data));
  incomplete(project, "unsupported-reference", model);
});
