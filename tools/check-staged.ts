import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { checkCode } from "./check-code.ts";

const configs = [".jscpd.json", "biome.json"];

function git(...args: string[]) {
  return execFileSync("git", args, { timeout: 30_000, maxBuffer: 16 * 1024 * 1024 });
}

function relevant(name: string) {
  return configs.includes(name) || name.endsWith(".ts");
}

// Include unchanged sources so a new copy can match a file already in the index.
function snapshot(directory: string) {
  for (const entry of git("ls-files", "--stage", "-z").toString().split("\0")) {
    if (!entry) continue;
    const separator = entry.indexOf("\t");
    const [mode, blob] = entry.slice(0, separator).split(" ");
    const name = entry.slice(separator + 1);
    if (!["100644", "100755"].includes(mode) || !relevant(name)) continue;
    if (isAbsolute(name) || name.split(/[\\/]/).includes(".."))
      throw new Error("Invalid index path");
    const target = join(directory, name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, git("cat-file", "blob", blob), { flag: "wx" });
  }
  for (const name of configs) {
    if (!existsSync(join(directory, name)))
      throw new Error(`Missing regular file in index: ${name}`);
  }
}

function checkStaged() {
  if (git("ls-files", "--unmerged", "-z").length) {
    throw new Error("Resolve merge conflicts before checking staged files.");
  }
  const changed = git("diff", "--cached", "--name-only", "--no-renames", "-z").toString();
  if (!changed.split("\0").some(relevant)) return 0;
  const directory = mkdtempSync(join(tmpdir(), "arch4agents-staged-"));
  try {
    snapshot(directory);
    return checkCode(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

process.exitCode = checkStaged();
