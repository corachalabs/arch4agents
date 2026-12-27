import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, lstatSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

// Linked worktrees share this hook. Older branches can lack the staged checker.
const hook = `#!/bin/sh
# Arch4Agents pre-commit
test -f tools/check-staged.ts || exit 0
if ! test -f node_modules/lefthook/bin/index.js; then
    echo "Run pnpm run setup in this worktree first." >&2
    exit 1
fi
exec node node_modules/lefthook/bin/index.js run pre-commit --no-auto-install --no-stage-fixed
`;

function manage(action: string) {
  if (process.argv.length !== 3 || !["install", "uninstall"].includes(action)) {
    throw new Error("Usage: pnpm run hooks install|uninstall");
  }
  const configured = spawnSync("git", ["config", "--get", "core.hooksPath"], { timeout: 10_000 });
  if (configured.status !== 1) {
    throw new Error("Cannot manage hooks with a custom or unreadable core.hooksPath");
  }
  const file = execFileSync("git", ["rev-parse", "--git-path", "hooks/pre-commit"], {
    encoding: "utf8",
    timeout: 10_000,
  }).trimEnd();
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (
    stat?.isSymbolicLink() ||
    lstatSync(dirname(file), { throwIfNoEntry: false })?.isSymbolicLink()
  ) {
    throw new Error("Refusing to follow a symlink in the hook path");
  }
  if (stat) {
    if (!stat.isFile() || readFileSync(file, "utf8") !== hook) {
      throw new Error(`Existing hook left intact at ${file}`);
    }
    if (action === "uninstall") unlinkSync(file);
    else chmodSync(file, stat.mode | 0o100);
  } else if (action === "install") {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, hook, { flag: "wx", mode: 0o755 });
  }
}

try {
  manage(process.argv[2]);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
