import { spawnSync } from "node:child_process";
import { lstatSync } from "node:fs";

const args = process.argv.slice(2);
if (!import.meta.main) throw new Error("Run setup with Node.js 24.13.0.");
if (args.length && (args.length !== 1 || args[0] !== "--offline")) {
  throw new Error("Usage: pnpm run setup [--offline]");
}

// Check both installations before either install can change another worktree.
for (const path of ["tools", "tools/calm", "node_modules", "tools/calm/node_modules"]) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat && !stat.isDirectory())
    throw new Error(`Expected a worktree-local directory at ${path}`);
}

for (const directory of [".", "tools/calm"]) {
  const install = spawnSync("pnpm", ["install", "--frozen-lockfile", "--ignore-scripts", ...args], {
    cwd: directory,
    shell: process.platform === "win32",
    stdio: "inherit",
  });
  if (install.error) throw install.error;
  if (install.status !== 0) process.exit(install.status ?? 1);
}
