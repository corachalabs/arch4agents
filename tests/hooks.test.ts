import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { devNull, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, onTestFinished, test } from "vitest";

const root = resolve(import.meta.dirname, "..");
const manage = [process.execPath, join(root, "tools/hooks.ts")];
const setup = ["pnpm", "run", "setup", "--offline"];

function command(cwd: string, [exe, ...args]: string[], shouldFail = false) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("GIT_") || key.startsWith("LEFTHOOK")) delete env[key];
  }
  const result = spawnSync(exe, args, {
    cwd,
    env: { ...env, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: "1" },
    timeout: 60_000,
    encoding: "utf8",
    shell: exe === "pnpm" && process.platform === "win32",
  });
  if (result.error) throw result.error;
  const output = result.stdout + result.stderr;
  expect(result.signal, output).toBeNull();
  expect(result.status !== 0, output).toBe(shouldFail);
  return output;
}

function repository() {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "arch4agents-hooks-")));
  onTestFinished(() => rmSync(directory, { force: true, recursive: true }));
  const repo = join(directory, "scratch repo");
  mkdirSync(repo);
  command(repo, ["git", "init", "--quiet", "--template="]);
  command(repo, ["git", "config", "user.name", "Integration test"]);
  command(repo, ["git", "config", "user.email", "test@example.invalid"]);
  mkdirSync(join(repo, ".git/hooks"), { recursive: true });
  return { repo, hook: join(repo, ".git/hooks/pre-commit") };
}

test("existing hooks and custom paths survive both commands", () => {
  const { repo, hook } = repository();
  writeFileSync(hook, "existing hook");
  for (const action of ["install", "uninstall"]) {
    expect(command(repo, [...manage, action], true)).toContain("left intact");
    expect(readFileSync(hook, "utf8")).toBe("existing hook");
  }
  command(repo, ["git", "config", "core.hooksPath", "custom"]);
  for (const action of ["install", "uninstall"]) {
    expect(command(repo, [...manage, action], true)).toContain("core.hooksPath");
  }
  expect(existsSync(join(repo, "custom"))).toBe(false);
});

test("hook management refuses symlinks, including dangling links", () => {
  const { repo, hook } = repository();
  const target = join(repo, "external");
  symlinkSync(target, hook);
  for (const action of ["install", "uninstall"]) {
    expect(command(repo, [...manage, action], true)).toContain("symlink");
    expect(existsSync(target)).toBe(false);
  }
});

function checkout() {
  const { repo, hook } = repository();
  for (const file of [
    ".gitignore",
    ".jscpd.json",
    "biome.json",
    "lefthook.yml",
    "package.json",
    "pnpm-lock.yaml",
    "tools/setup.ts",
    "tools/check-code.ts",
    "tools/check-staged.ts",
    "tools/hooks.ts",
    "tools/calm/package.json",
    "tools/calm/pnpm-lock.yaml",
  ]) {
    const target = join(repo, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(root, file), target);
  }
  command(repo, ["git", "add", "."]);
  command(repo, ["git", "commit", "-m", "Prepare fixture"]);
  return { repo, hook };
}

test("setup rejects shared installs before changing either directory", () => {
  const { repo } = checkout();
  const other = join(repo, "../elsewhere");
  mkdirSync(other);
  symlinkSync(other, join(repo, "tools/calm/node_modules"), "dir");
  expect(command(repo, setup, true)).toContain("worktree-local");
  expect(existsSync(join(repo, "node_modules"))).toBe(false);
});

function installed() {
  const { repo, hook } = checkout();
  command(repo, setup);
  expect(existsSync(hook)).toBe(false);
  command(repo, ["pnpm", "run", "hooks", "install"]);
  return { repo, hook };
}

function worktrees() {
  const { repo, hook } = installed();
  const original = readFileSync(hook, "utf8");
  const linked = resolve(repo, "../second worktree");
  command(repo, ["git", "worktree", "add", "--detach", linked]);
  command(linked, setup);
  expect(readFileSync(hook, "utf8")).toBe(original);
  for (const dir of [repo, linked]) {
    for (const folder of ["node_modules", "tools/calm/node_modules"]) {
      const path = join(dir, folder);
      expect(realpathSync(path)).toBe(path);
    }
    expect(realpathSync(join(dir, "node_modules/lefthook"))).toContain(join(dir, "node_modules/"));
    expect(realpathSync(join(dir, "tools/calm/node_modules/@finos/calm-cli"))).toContain(
      join(dir, "tools/calm/node_modules/"),
    );
  }
  return { repo, hook, linked };
}

test("offline linked worktree checks only the index and preserves partial edits", () => {
  const { repo, hook, linked } = worktrees();
  const sample = "sample with spaces.ts";
  const file = join(linked, sample);
  writeFileSync(file, "export const value=1;\n");
  command(linked, ["git", "add", sample]);
  writeFileSync(file, "export const value = 2;\n");
  const before = command(linked, ["git", "write-tree"]);
  expect(command(linked, ["git", "commit", "-m", "Bad index"], true)).toContain(sample);
  expect(command(linked, ["git", "write-tree"])).toBe(before);
  expect(readFileSync(file, "utf8")).toBe("export const value = 2;\n");

  command(linked, ["git", "add", sample]);
  writeFileSync(file, "export const value=3;\n");
  command(linked, ["git", "commit", "-m", "Valid index"]);
  expect(command(linked, ["git", "show", `HEAD:${sample}`])).toBe("export const value = 2;\n");
  expect(readFileSync(file, "utf8")).toBe("export const value=3;\n");
  command(linked, ["pnpm", "run", "hooks", "uninstall"]);
  expect(existsSync(hook)).toBe(false);
  expect(command(repo, ["git", "status", "--porcelain"])).toBe("");
});

test("a staged copy matches unchanged source even if the working files and config differ", () => {
  const { repo } = installed();
  const original = join(repo, "original.ts");
  const copy = join(repo, "copy.ts");
  const lines = Array.from({ length: 15 }, (_, i) => `export const item${i} = ${i};\n`);
  writeFileSync(original, lines.join(""));
  command(repo, ["git", "add", original]);
  command(repo, ["git", "commit", "-m", "Original"]);
  copyFileSync(original, copy);
  command(repo, ["git", "add", copy]);
  writeFileSync(original, "export const first = 1;\n");
  writeFileSync(copy, "export const second = 2;\n");
  writeFileSync(join(repo, ".jscpd.json"), '{"minTokens": 99999}\n');
  const output = command(repo, ["git", "commit", "-m", "Duplicate"], true);
  expect(output).toContain("original.ts");
  expect(output).toContain("copy.ts");
});
