// List inline rules or read one agreed case from the adjacent CALM model.
import { readFileSync } from "node:fs";

type Fields = Record<string, unknown>;
type Rule = { config: Fields; cases: Fields };

function object(
  value: unknown,
  message = "Invalid inline specification in architecture.json",
): Fields {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(message);
  return value as Fields;
}

function loadModel() {
  const bytes = readFileSync(new URL("architecture.json", import.meta.url));
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const model = object(JSON.parse(text), "Expected a JSON object in architecture.json");

  // JSON.parse checks the syntax but keeps only the last value for each name.
  // Walk the original strings and braces, decoding keys so escapes cannot hide a duplicate.
  const objects: Set<string>[] = [];
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"(?:\s*:)?|[{}]/g)) {
    if (token === "{") objects.push(new Set());
    else if (token === "}") objects.pop();
    else if (token.endsWith(":")) {
      const key: string = JSON.parse(token.slice(0, -1));
      const keys = objects.at(-1);
      if (keys?.has(key)) throw new Error(`Ambiguous JSON key '${key}'`);
      keys?.add(key);
    }
  }
  return model;
}

function openQuestion(model: Fields) {
  if (!Object.hasOwn(model, "metadata")) return;
  const metadata = object(model.metadata);
  if (!Object.hasOwn(metadata, "open-question")) return;
  const { id } = object(metadata["open-question"]);
  if (typeof id !== "string") throw new Error("Missing open question ID");
  return id;
}

function inlineRules(model: Fields, question: string | undefined) {
  const controls = object(model.controls, "No rules in architecture.json");
  const rules = new Map<string, Rule>();
  for (const [rule, control] of Object.entries(controls)) {
    const { requirements } = object(control);
    if (!Array.isArray(requirements) || requirements.length === 0) {
      throw new Error(`Missing requirement for ${rule}`);
    }
    if (requirements.length !== 1) throw new Error(`Ambiguous requirements for ${rule}`);
    const config = object(object(requirements[0]).config);
    if (config["control-id"] !== rule) throw new Error(`Mismatched control ID for ${rule}`);
    const cases = object(config.cases, `No cases for ${rule}`);
    const keys = Object.keys(cases);
    if (!keys.length) throw new Error(`No cases for ${rule}`);
    if (keys.some((key) => `${rule}/${key}` === question)) {
      throw new Error(`Ambiguous ID '${question}' is both agreed and open`);
    }
    rules.set(rule, { config, cases });
  }
  if (!rules.size) throw new Error("No rules in architecture.json");
  return rules;
}

function select(fields: Fields, keys: string[]) {
  const result: Fields = {};
  for (const key of keys) {
    if (!Object.hasOwn(fields, key)) {
      throw new Error(`Invalid inline specification in architecture.json (missing '${key}')`);
    }
    result[key] = fields[key];
  }
  return result;
}

function readCase(rules: Map<string, Rule>, id: string) {
  const [rule, key, extra] = id.split("/");
  if (!rule || !key || extra !== undefined) {
    throw new Error("Expected a rule ID and case key such as ORDER-01/timeout");
  }
  const entry = rules.get(rule);
  if (!entry || !Object.hasOwn(entry.cases, key)) throw new Error(`Unknown case '${id}'`);
  return {
    id,
    ...select(entry.config, ["owners", "source", "scope", "review-policy"]),
    case: select(object(entry.cases[key]), ["given", "when", "then"]),
  };
}

function main(args: string[]) {
  if (args.length > 1) throw new Error("Usage: node read-case.ts [RULE-ID/case-key]");
  const model = loadModel();
  const question = openQuestion(model);
  const rules = inlineRules(model, question);
  const [id] = args;
  if (id === undefined) {
    return Array.from(rules, ([rule, { cases }]) => ({ rule, cases: Object.keys(cases) }));
  }
  if (id === question) throw new Error(`Open question '${id}' has no agreed result`);
  return readCase(rules, id);
}

try {
  console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
