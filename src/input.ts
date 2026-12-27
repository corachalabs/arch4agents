import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";

export type Fields = Record<string, unknown>;

export class InspectionError extends Error {
  readonly code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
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
  const stack: Set<string>[] = [];
  for (const [token, quoted, colon] of json.matchAll(/("(?:[^"\\]|\\.)*")\s*(:)?|[{}]/g)) {
    if (token === "{") stack.push(new Set());
    if (token === "}") stack.pop();
    if (!colon) continue;
    const name: string = JSON.parse(quoted);
    const current = stack[stack.length - 1];
    if (current.has(name)) throw new InspectionError(4, `Duplicate JSON key '${name}'`);
    current.add(name);
  }
}

export function load(path: string) {
  if (/^[a-z][a-z0-9+.-]*:\/\/|^[/\\]{2}/i.test(path)) {
    throw new InspectionError(5, "Use a local file path");
  }
  let bytes: Buffer;
  try {
    if (!statSync(path).isFile()) throw new Error();
    bytes = readFileSync(path);
  } catch {
    throw new InspectionError(3, `Cannot read local file '${path}'`);
  }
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
  return { data: record(parsed, path), sha256: createHash("sha256").update(bytes).digest("hex") };
}
