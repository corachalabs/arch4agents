import { lstatSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { load } from "./input.ts";

type Document = ReturnType<typeof load>;
type Issue = {
  code: string;
  message: string;
  path?: string;
  schemaPath?: string;
  source?: string;
  rule?: string;
};
type Requirements = Map<string, Set<string>>;

export type CalmResult = {
  status: "valid" | "invalid" | "incomplete";
  version: string | null;
  pattern?: string;
  requirements: Record<string, string>;
  issues: Issue[];
};

const calm = "https://calm.finos.org/release/1.3/meta/calm.json";
const draft = "https://json-schema.org/draft/2020-12/schema";
const external = new Set([
  "config-url",
  "definition-url",
  "detailed-architecture",
  "required-pattern",
  "control-requirement-url",
  "control-config-url",
]);

function sibling(name: string) {
  return /^[\w-][\w.-]*\.json$/.test(name) && !/^(architecture|pattern)\.json$/i.test(name);
}

// Only the model can select sibling requirement files. A pattern may describe the
// requirement-url property without actually referring to another document.
function references(doc: Document, source: string, files?: Requirements) {
  const issues: Issue[] = [];
  const schema = source === "architecture" || source === "pattern" ? calm : draft;
  if (source === "architecture" && typeof doc.data.$schema !== "string") {
    issues.push({
      code: "unsupported-reference",
      message: "Expected the bundled CALM 1.3 schema",
      source,
      path: "/$schema",
    });
  }
  function visit(value: unknown, path: string) {
    if (!value || typeof value !== "object") return;
    for (const [key, item] of Object.entries(value)) {
      const pointer = `${path}/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`;
      if (typeof item !== "string") {
        visit(item, pointer);
        continue;
      }
      if (key === "$schema") {
        if (item === schema) continue;
      } else if (key === "$ref" || key === "$dynamicRef" || key === "$recursiveRef") {
        if (item.startsWith("#")) continue;
      } else if (key === "requirement-url") {
        const control = path.match(/^\/controls\/([^/]+)\/requirements\/\d+$/);
        if (files && control && sibling(item)) {
          const owners = files.get(item) ?? new Set<string>();
          owners.add(control[1].replaceAll("~1", "/").replaceAll("~0", "~"));
          files.set(item, owners);
          continue;
        }
      } else if (!external.has(key)) continue;
      issues.push({
        code: "unsupported-reference",
        message: `Unsupported offline reference in ${key}`,
        source,
        path: pointer,
      });
    }
  }
  visit(doc.data, "");
  return issues;
}

function stage(
  dir: string,
  model: Document,
  modelPath: string,
  patternPath: string | undefined,
  result: CalmResult,
) {
  const files: Requirements = new Map();
  const { issues } = result;
  issues.push(...references(model, "architecture", files));
  writeFileSync(join(dir, "architecture.json"), model.bytes);
  if (patternPath !== undefined) {
    try {
      const pattern = load(patternPath);
      result.pattern = pattern.sha256;
      issues.push(...references(pattern, "pattern"));
      writeFileSync(join(dir, "pattern.json"), pattern.bytes);
    } catch {
      issues.push({
        code: "pattern-unavailable",
        message: "Cannot read the supplied local JSON pattern",
        source: "pattern",
      });
    }
  }
  for (const [name, owners] of files) {
    const report = (issue: Issue) => {
      for (const rule of owners) issues.push({ ...issue, rule });
    };
    try {
      const path = join(dirname(modelPath), name);
      if (!lstatSync(path).isFile()) throw new Error();
      const requirement = load(path);
      result.requirements[name] = requirement.sha256;
      for (const issue of references(requirement, name)) report(issue);
      writeFileSync(join(dir, name), requirement.bytes, { flag: "wx" });
    } catch {
      report({
        code: "requirement-unavailable",
        message: `Expected a local JSON requirement file '${name}'`,
        source: name,
      });
    }
  }
}

function inconclusive({ code, message }: Issue) {
  return (
    code === "control-legacy-naming" ||
    code.endsWith("-unresolved") ||
    /Could not (compile|resolve|load)|Requirement schema not found|can't resolve reference/.test(
      message,
    )
  );
}

async function run(dir: string, result: CalmResult) {
  // Keep the inspection commands usable without the optional FINOS installation.
  try {
    const adapter = await import("../tools/calm/validate.ts");
    const cli = adapter.localCli();
    result.version = cli.version;
    // FINOS uses an explicit pattern in place of the model's schema. Run both
    // passes and keep each shared control diagnostic once.
    const seen = new Set<string>();
    for (const withPattern of result.pattern ? [false, true] : [false]) {
      const report = adapter.validate(dir, withPattern, cli);
      for (const issue of [...report.schema, ...report.spectral]) {
        const { code = "calm", message, path, schemaPath, source } = issue;
        const finding = { code, message: message.replaceAll(dir, "."), path, schemaPath, source };
        const key = JSON.stringify(finding);
        if (!seen.has(key)) result.issues.push(finding);
        seen.add(key);
      }
    }
    if (!result.issues.some(inconclusive))
      result.status = result.issues.length ? "invalid" : "valid";
  } catch {
    result.issues.push(
      result.version
        ? { code: "validator-report", message: "FINOS CALM returned no usable report" }
        : {
            code: "validator-unavailable",
            message: "Install the pinned FINOS CALM CLI in tools/calm",
          },
    );
  }
}

export async function checkCalm(
  model: Document,
  modelPath: string,
  patternPath?: string,
): Promise<CalmResult> {
  const result: CalmResult = { status: "incomplete", version: null, requirements: {}, issues: [] };
  let dir: string | undefined;
  try {
    dir = mkdtempSync(join(tmpdir(), "arch4agents-calm-"));
    stage(dir, model, modelPath, patternPath, result);
    if (!result.issues.length) await run(dir, result);
  } catch {
    result.issues.push({
      code: "staging-error",
      message: "Could not prepare isolated CALM inputs",
    });
  } finally {
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
  return result;
}
