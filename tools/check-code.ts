import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

// Use the prepared binaries even when checking a temporary index snapshot.
export function checkCode(cwd: string) {
  function run(entry: string, args: string[]) {
    const cli = resolve(import.meta.dirname, "../node_modules", entry);
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd,
      stdio: "inherit",
      timeout: 90_000,
    });
    if (result.error) throw result.error;
    return result.status ?? 1;
  }
  return (
    run("@biomejs/biome/bin/biome", [
      "check",
      "--error-on-warnings",
      "--no-errors-on-unmatched",
      ".",
    ]) || run("jscpd/run-jscpd.js", ["--threshold", "0", "."])
  );
}

if (import.meta.main ?? import.meta.filename === process.argv[1]) {
  process.exitCode = checkCode(process.cwd());
}
