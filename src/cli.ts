import { parseArgs } from "node:util";
import { InspectionError } from "./input.ts";
import { inspect } from "./inspect.ts";
import { describeValidation, exitCode, validate } from "./validate.ts";

const help = `Usage
  node src/cli.ts list MODEL [--json] [--baseline FILE [--catalog FILE]]
  node src/cli.ts show MODEL RULE/key [--json] [--baseline FILE [--catalog FILE]]
  node src/cli.ts validate MODEL [--json] [--pattern FILE] [--baseline FILE [--approved-model FILE] [--catalog FILE]]`;

function argumentsFor(args: string[]) {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        help: { type: "boolean", short: "h" },
        json: { type: "boolean", multiple: true },
        baseline: { type: "string", multiple: true },
        catalog: { type: "string", multiple: true },
        pattern: { type: "string", multiple: true },
        "approved-model": { type: "string", multiple: true },
      },
    });
    if (values.help) return;
    const [command, path, target] = positionals;
    if (
      !["list", "show", "validate"].includes(command) ||
      positionals.length !== (command === "show" ? 3 : 2) ||
      !path
    )
      throw new Error();
    const { json, baseline, catalog, pattern, "approved-model": approvedModel } = values;
    if (command !== "validate" && (pattern || approvedModel)) throw new Error();
    if (!baseline && (approvedModel || catalog)) throw new Error();
    for (const option of [json, baseline, catalog, pattern, approvedModel]) {
      if (option && (option.length !== 1 || !option[0])) throw new Error();
    }
    return {
      command,
      path,
      target,
      json,
      baseline: baseline?.[0],
      catalog: catalog?.[0],
      pattern: pattern?.[0],
      approvedModel: approvedModel?.[0],
    };
  } catch {
    throw new InspectionError(2, help);
  }
}

type Report = ReturnType<typeof inspect>;
type Rule = NonNullable<Report["rules"]>[number];

// Keep untrusted model text on one line and escape terminal control sequences.
function printable(line: string) {
  return line.replace(
    /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu,
    (char) => `\\u{${char.codePointAt(0)?.toString(16)}}`,
  );
}

function facts(fields: Record<string, unknown>) {
  return Object.entries(fields)
    .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
    .join(", ");
}

function describe(rule: Rule | Extract<Report, { id: string }>) {
  const owners = rule.owners.map((id, index) => {
    const name = rule.ownerNames[index];
    return name === id ? id : `${name} (${id})`;
  });
  const lines = [
    `${rule.id} [${rule.status}]`,
    `Decision owner  ${owners.join(", ")}`,
    `Scope           ${rule.scope}`,
    `Review policy   ${rule["review-policy"]}`,
    `Source          ${facts(rule.source)}`,
  ];
  if (rule.catalog) {
    const { id, version, entry, sha256, requirement } = rule.catalog;
    lines.push(
      `Catalog         ${id}@${version}/${entry} (SHA-256 ${sha256})`,
      `Requirement     ${requirement}`,
    );
  }
  if ("cases" in rule) {
    for (const key of rule.cases) {
      const status = rule.approvedCases.includes(key) ? "approved" : "proposed";
      lines.push(`  ${rule.id}/${key} [${status}]`);
    }
  } else {
    lines.push(
      `Given           ${facts(rule.case.given)}`,
      `When            ${facts(rule.case.when)}`,
      `Then            ${facts(rule.case.then)}`,
    );
  }
  if (!rule.questions.length) lines.push("Open questions  None recorded");
  for (const item of rule.questions) {
    lines.push(`Open question   ${item.id} [${item.status}, ${item.owner}] ${item.question}`);
  }
  return lines.map(printable).join("\n");
}

async function main() {
  const options = argumentsFor(process.argv.slice(2));
  if (!options) return help;
  const { path, target, json, baseline, catalog } = options;
  if (options.command === "validate") {
    const report = await validate(options);
    process.exitCode = exitCode(report);
    return json
      ? JSON.stringify(report, null, 2)
      : describeValidation(report).map(printable).join("\n");
  }
  const result = inspect(path, target, baseline, catalog);
  if (json) return JSON.stringify(result, null, 2);
  return result.rules ? result.rules.map(describe).join("\n\n") : describe(result);
}

try {
  console.log(await main());
} catch (error) {
  if (error instanceof InspectionError) {
    console.error(error.message === help ? help : printable(error.message));
    process.exitCode = error.code;
  } else {
    console.error("Could not inspect input");
    process.exitCode = 5;
  }
}
