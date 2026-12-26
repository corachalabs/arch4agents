import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Older Node versions silently skip the command when import.meta.main is undefined.
if (typeof import.meta.main !== "boolean") {
  throw new Error("Inconclusive. Use Node.js 24.13.0 for the CALM checks.");
}

function localCli() {
  const pkg = join(import.meta.dirname, "node_modules/@finos/calm-cli");
  const expected = JSON.parse(readFileSync(new URL("package.json", import.meta.url)))
    .devDependencies["@finos/calm-cli"];
  try {
    const installed = JSON.parse(readFileSync(join(pkg, "package.json")));
    if (installed.version === expected) return join(pkg, installed.bin.calm);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  throw new Error(
    `Inconclusive. Install FINOS CALM CLI ${expected} with pnpm --dir tools/calm install --frozen-lockfile --ignore-scripts.`,
  );
}

function readReport({ stdout, stderr, status, error }) {
  if (error || ![0, 1].includes(status) || !stdout?.trim()) {
    throw new Error(`Inconclusive. No usable CALM report. ${error ?? stderr}`);
  }
  let report;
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
  for (const issue of [...schema, ...spectral]) {
    if (/ENOENT|EACCES|Could not load requirement schema/.test(issue.message)) {
      throw new Error(`Inconclusive. ${issue.message}`);
    }
  }
  return { hasErrors, hasWarnings, schema, spectral };
}

// Keep the caller's CALM Hub, authentication and remote host settings out of the run.
export function validate(directory) {
  const cli = localCli();
  const home = mkdtempSync(join(tmpdir(), "calm-home-"));
  try {
    writeFileSync(join(home, ".calm.json"), '{"allowedRemoteHosts":[]}');
    const result = spawnSync(
      process.execPath,
      [cli, "validate", "--strict", "-p", "pattern.json", "-a", "architecture.json", "-f", "json"],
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

export function requireValid(directory) {
  assert.deepEqual(validate(directory), {
    hasErrors: false,
    hasWarnings: false,
    schema: [],
    spectral: [],
  });
}

if (import.meta.main) {
  if (process.argv.length !== 3) throw new Error("Usage: node validate.mjs MODEL_DIRECTORY");
  requireValid(resolve(process.argv[2]));
  console.log("L1 passed. FINOS CALM reported no errors or warnings.");
}
