import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempDisposableSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { digest } from "../src/input.ts";

const root = dirname(import.meta.dirname);
const pilot = "kanban4agents/architecture.json";
const pattern = ["--pattern", "kanban4agents/pattern.json"];
const baseline = ["--baseline", "kanban4agents/baseline.json"];

function files(dir: string) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const file = join(entry.parentPath, entry.name);
      return [file.slice(dir.length + 1), digest(readFileSync(file))];
    })
    .sort();
}

function consumer(dir: string) {
  for (const name of ["kanban4agents", "newsroom", "publisher"]) {
    cpSync(join(root, "examples", name), join(dir, name), {
      recursive: true,
      filter: (path) => !path.endsWith(".md"),
    });
  }
  const proposal = JSON.parse(readFileSync(join(dir, pilot), "utf8"));
  const outcome = proposal.controls["CLAIM-01"].requirements[0].config.cases.race.then;
  delete outcome["successful-claims"];
  writeFileSync(join(dir, "kanban4agents/missing.json"), JSON.stringify(proposal));
  outcome["successful-claims"] = 2;
  writeFileSync(join(dir, "kanban4agents/two.json"), JSON.stringify(proposal));
  const catalog = JSON.parse(readFileSync(join(dir, "publisher/catalog.json"), "utf8"));
  writeFileSync(join(dir, "publisher/v2.json"), JSON.stringify({ ...catalog, version: "2" }));
  const bob = JSON.parse(readFileSync(join(dir, "publisher/architecture.json"), "utf8"));
  const edit = bob.controls["PUB-01"].requirements[0].config.cases.edited.then;
  delete edit["article-unchanged"];
  edit.decision = "publish";
  edit["published-revision"] = 8;
  writeFileSync(join(dir, "publisher/bob.json"), JSON.stringify(bob));
}

function installValidator(cli: string) {
  const result = spawnSync(
    "pnpm",
    ["install", "--offline", "--ignore-scripts", "--frozen-lockfile"],
    {
      cwd: join(cli, "tools/calm"),
      encoding: "utf8",
      timeout: 45_000,
      shell: process.platform === "win32",
    },
  );
  expect(result.status, result.error?.message ?? result.stdout + result.stderr).toBe(0);
}

function commands(cli: string, cwd: string, home: string) {
  const empty = join(home, "empty");
  mkdirSync(empty);
  return (status: number, ...args: string[]) => {
    const result = spawnSync(process.execPath, [join(cli, "src/cli.ts"), ...args, "--json"], {
      cwd,
      env: { HOME: home, USERPROFILE: home, PATH: empty, SystemRoot: process.env.SystemRoot },
      encoding: "utf8",
      timeout: 30_000,
    });
    expect(result.status, result.error?.message ?? (result.stderr || result.stdout)).toBe(status);
    if (status === 6) {
      expect(result.stdout).toBe("");
      expect(result.stderr).toMatch(/catalog/i);
      return;
    }
    expect(result.stderr).toBe("");
    const output = JSON.parse(result.stdout);
    if (args[0] === "validate") expect(output.product).toBe("unverified");
    return output;
  };
}

type Run = ReturnType<typeof commands>;

function checkClaims(run: Run, cli: string) {
  const lookup = () => run(0, "show", pilot, "CLAIM-01/race", ...baseline);
  const race = lookup();
  expect(race).toMatchObject({
    source: { path: "tests/test_board.py", revision: "3bf8d359ad9e8a73a4e7f72723324eb9ad85a634" },
    scope: expect.stringContaining("same board"),
    status: "approved",
  });
  expect(race.case.then["successful-claims"]).toBe(1);
  const check = ["validate", pilot, ...pattern, ...baseline];
  expect(run(3, ...check)).toMatchObject({
    model: "incomplete",
    policy: "passed",
    findings: [{ code: "validator-unavailable" }],
  });

  installValidator(cli);
  expect(lookup()).toEqual(race);
  expect(run(0, ...check)).toMatchObject({
    model: "valid",
    policy: "passed",
    checked: ["CLAIM-01/race"],
    findings: [],
  });
  expect(run(1, "validate", "kanban4agents/missing.json", ...pattern)).toMatchObject({
    model: "invalid",
    findings: [
      {
        rule: "CLAIM-01",
        code: "control-requirement-validation",
        message: expect.stringContaining("successful-claims"),
      },
    ],
  });
  const two = run(
    1,
    "validate",
    "kanban4agents/two.json",
    ...pattern,
    ...baseline,
    "--approved-model",
    pilot,
  );
  expect(two).toMatchObject({
    model: "valid",
    policy: "failed",
    findings: [{ code: "case-changed", rule: "CLAIM-01" }],
  });
}

function checkPublishers(run: Run) {
  const journal = "publisher/architecture.json";
  const pin = ["--baseline", "publisher/baseline.json"];
  const selected = [...pin, "--catalog", "publisher/catalog.json"];
  const proposed = run(0, "show", journal, "PUB-01/edited");
  expect(proposed.status).toBe("proposed");
  expect(proposed).not.toHaveProperty("catalog");

  const local = "newsroom/architecture.json";
  const adopted = ["--baseline", "newsroom/baseline.json"];
  const newsroom = run(0, "show", local, "PUB-01/edited", ...adopted);
  expect(newsroom).not.toHaveProperty("catalog");
  expect(newsroom).toMatchObject({
    status: "approved",
    scope: expect.stringMatching(/newsroom/i),
    source: { clause: "try-the-same-design-under-two-policies" },
  });
  expect(newsroom.case.then).toEqual({ decision: "publish", "published-revision": 8 });
  expect(run(0, "show", local, "PUB-01/unverified", ...adopted).case.then.decision).toBe("wait");
  expect(run(0, "validate", local, ...adopted)).toMatchObject({
    model: "valid",
    policy: "passed",
    findings: [],
  });

  const edited = run(0, "show", journal, "PUB-01/edited", ...selected);
  expect(edited).toMatchObject({
    status: "approved",
    scope: expect.stringContaining("journal"),
    source: { clause: "trace-a-principle-to-a-test" },
    catalog: { id: "editorial", version: "1", entry: "revision-approval" },
  });
  expect(edited.case.then).toEqual({ decision: "refuse", "article-unchanged": true });
  expect(run(0, "show", journal, "PUB-01/match", ...selected).case.then.decision).toBe("publish");
  expect(run(0, "validate", journal, ...selected)).toMatchObject({
    model: "valid",
    policy: "passed",
    findings: [],
  });
  const bob = run(1, "validate", "publisher/bob.json", ...selected, "--approved-model", journal);
  expect(bob.model).toBe("invalid");
  expect(bob.policy).toBe("failed");
  expect(bob.findings).toContainEqual(
    expect.objectContaining({
      code: "case-changed",
      message: expect.stringContaining("PUB-01/edited"),
    }),
  );
  for (const options of [pin, [...pin, "--catalog", "publisher/v2.json"]]) {
    run(6, "show", journal, "PUB-01/edited", ...options);
    expect(run(3, "validate", journal, ...options)).toMatchObject({
      model: "valid",
      policy: "incomplete",
      checked: [],
      findings: [{ rule: "PUB-01", code: "unresolved-policy" }],
    });
  }
}

test.each(["CLI", "skill", "both"])("%s in a disposable consumer home", (mode) => {
  const trial = mkdtempDisposableSync(join(tmpdir(), "arch4agents trial "));
  onTestFinished(() => trial.remove());
  const home = join(trial.path, "home");
  const project = join(home, "project");
  const skills = join(home, ".agents/skills");
  const skill = join(skills, "arch4agents");
  const source = join(trial.path, "snapshot");
  const cli = join(trial.path, "cli");
  mkdirSync(join(skills, "other"), { recursive: true });
  writeFileSync(join(skills, "other/SKILL.md"), "Leave this skill alone.");
  consumer(project);
  const before = files(home);

  if (mode !== "CLI") {
    cpSync(join(root, "skills/arch4agents"), source, { recursive: true });
    symlinkSync(source, skill, "dir");
    expect(readFileSync(join(skill, "agents/openai.yaml"), "utf8")).toContain("$arch4agents");
    expect(existsSync(join(skill, "LICENSE"))).toBe(true);
    expect(readFileSync(join(skill, "SKILL.md"), "utf8")).toContain("references/try-it.md");
    expect(readFileSync(join(skill, "references/try-it.md"), "utf8")).toContain("HOLD-01");
  }
  if (mode !== "skill") {
    for (const path of [
      "LICENSE",
      "src",
      "tools/calm/validate.ts",
      "tools/calm/package.json",
      "tools/calm/pnpm-lock.yaml",
    ]) {
      cpSync(join(root, path), join(cli, path), { recursive: true });
    }
    const run = commands(cli, project, home);
    checkClaims(run, cli);
    checkPublishers(run);
    rmSync(cli, { recursive: true });
  }
  expect(existsSync(cli)).toBe(false);
  if (mode !== "CLI") {
    expect(realpathSync(skill)).toBe(realpathSync(source));
    unlinkSync(skill);
    expect(files(source)).toEqual(files(join(root, "skills/arch4agents")));
  }
  expect(readdirSync(skills)).toEqual(["other"]);
  expect(files(home)).toEqual(before);
});
