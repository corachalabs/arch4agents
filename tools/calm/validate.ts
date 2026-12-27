import assert from "node:assert/strict";
import { type SpawnSyncReturns, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

interface Diagnostic {
  message: string;
  code?: string;
  severity?: string;
  source?: string;
  path?: string;
  schemaPath?: string;
}

interface CalmReport {
  hasErrors: boolean;
  hasWarnings: boolean;
  jsonSchemaValidationOutputs: Diagnostic[];
  spectralSchemaValidationOutputs: Diagnostic[];
}

export function localCli() {
  const pkg = join(import.meta.dirname, "node_modules/@finos/calm-cli");
  const expected = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8"))
    .devDependencies["@finos/calm-cli"];
  try {
    const installed = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8"));
    if (installed.version === expected) {
      const path = join(pkg, installed.bin.calm);
      if (existsSync(path)) return { path, version: String(expected) };
    }
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
  }
  throw new Error(
    `Inconclusive. Install FINOS CALM CLI ${expected} with pnpm --dir tools/calm install --frozen-lockfile --ignore-scripts.`,
  );
}

function readReport({ stdout, stderr, status, error }: SpawnSyncReturns<string>) {
  if (error || (status !== 0 && status !== 1) || !stdout?.trim()) {
    throw new Error(`Inconclusive. No usable CALM report. ${error ?? stderr}`);
  }
  let report: CalmReport;
  try {
    report = JSON.parse(stdout);
  } catch (cause) {
    throw new Error("Inconclusive. Expected a JSON report from CALM.", { cause });
  }
  const {
    hasErrors,
    hasWarnings,
    jsonSchemaValidationOutputs: schema,
    spectralSchemaValidationOutputs: spectral,
  } = report;
  assert.equal(typeof hasErrors, "boolean");
  assert.equal(typeof hasWarnings, "boolean");
  assert.equal(status, hasErrors || hasWarnings ? 1 : 0);
  assert.ok(Array.isArray(schema) && Array.isArray(spectral));
  assert.equal(schema.length + spectral.length > 0, hasErrors || hasWarnings);
  for (const issue of [...schema, ...spectral]) {
    assert.equal(typeof issue.message, "string");
    if (/ENOENT|EACCES|Could not load requirement schema/.test(issue.message)) {
      throw new Error(`Inconclusive. ${issue.message}`);
    }
  }
  return { hasErrors, hasWarnings, schema, spectral };
}

// Keep the caller's CALM Hub, authentication and remote host settings out of the run.
export function validate(directory: string, withPattern = true, cli = localCli()) {
  const pattern = withPattern ? ["-p", "pattern.json"] : [];
  const home = mkdtempSync(join(tmpdir(), "calm-home-"));
  try {
    writeFileSync(join(home, ".calm.json"), '{"allowedRemoteHosts":[]}');
    const result = spawnSync(
      process.execPath,
      [cli.path, "validate", "--strict", ...pattern, "-a", "architecture.json", "-f", "json"],
      {
        cwd: directory,
        env: { HOME: home, USERPROFILE: home, SystemRoot: process.env.SystemRoot },
        encoding: "utf8",
        timeout: 30_000,
      },
    );
    return readReport(result);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

export function requireValid(directory: string) {
  assert.deepEqual(validate(directory), {
    hasErrors: false,
    hasWarnings: false,
    schema: [],
    spectral: [],
  });
}

// Some loaders omit import.meta.main. A direct invocation must never silently skip validation.
if (
  import.meta.main ??
  (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))
) {
  const directory = process.argv[2];
  if (process.argv.length !== 3 || !directory) {
    throw new Error("Usage: node validate.ts MODEL_DIRECTORY");
  }
  requireValid(resolve(directory));
  console.log("L1 passed. FINOS CALM reported no errors or warnings.");
}
