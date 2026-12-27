import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";

export type Fields = Record<string, unknown>;

export class InspectionError extends Error {
  readonly code: number;
  readonly rule?: string;
  readonly diagnostic?: string;
  constructor(code: number, message: string, rule?: string, diagnostic?: string) {
    super(message);
    this.code = code;
    this.rule = rule;
    this.diagnostic = diagnostic;
  }
}

export function record(value: unknown, label: string, allowEmpty = false): Fields {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    (!allowEmpty && !Object.keys(value).length)
  ) {
    throw new InspectionError(
      5,
      `Expected ${allowEmpty ? "an" : "a non-empty"} object for ${label}`,
    );
  }
  return value as Fields;
}

export function text(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new InspectionError(5, `Expected text for ${label}`);
  }
  return value;
}

export function names(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || !value.length) {
    throw new InspectionError(5, `Expected a non-empty list for ${label}`);
  }
  const result = value.map((name) => text(name, label));
  if (new Set(result).size !== result.length) throw new InspectionError(4, `Duplicate ${label}`);
  return result;
}

// JSON.parse validates syntax first. In valid JSON only a key can precede a colon.
// Compare decoded names within each object, even when the spellings use different escapes.
function rejectDuplicates(json: string) {
  const stack: { keys: Set<string>; field: string }[] = [];
  for (const [token, quoted, colon] of json.matchAll(/("(?:[^"\\]|\\.)*")\s*(:)?|[{}]/g)) {
    if (token === "{") stack.push({ keys: new Set(), field: "" });
    if (token === "}") stack.pop();
    if (!colon) continue;
    const name: string = JSON.parse(quoted);
    const current = stack[stack.length - 1];
    current.field = name;
    if (current.keys.has(name)) {
      const rule = stack[0].field === "controls" ? stack[1]?.field : undefined;
      if (rule && stack.at(-2)?.field === "cases") {
        throw new InspectionError(
          4,
          `Duplicate case ID '${rule}/${name}'`,
          rule,
          "duplicate-case-id",
        );
      }
      throw new InspectionError(4, `Duplicate JSON key '${name}'`, rule, "duplicate-key");
    }
    current.keys.add(name);
  }
}

export function readBytes(path: string) {
  if (/^[a-z][a-z0-9+.-]*:\/\/|^[/\\]{2}/i.test(path)) {
    throw new InspectionError(5, "Use a local file path");
  }
  try {
    if (!statSync(path).isFile()) throw new Error();
    return readFileSync(path);
  } catch {
    throw new InspectionError(3, `Cannot read local file '${path}'`);
  }
}

export function digest(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

export function load(path: string, bytes = readBytes(path)) {
  let json: string;
  let parsed: unknown;
  try {
    json = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    parsed = JSON.parse(json, (_, value: unknown) => {
      if (
        typeof value === "number" &&
        (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))
      ) {
        throw new InspectionError(5, "Unsupported number. Store large identifiers as strings");
      }
      return value;
    });
  } catch (error) {
    if (error instanceof InspectionError) throw error;
    throw new InspectionError(5, `Invalid UTF-8 JSON in '${path}'`);
  }
  rejectDuplicates(json);
  return { data: record(parsed, path), bytes, sha256: digest(bytes) };
}
