import { basename } from "node:path";
import { type CalmResult, checkCalm } from "./calm.ts";
import { digest, InspectionError, load, readBytes } from "./input.ts";
import { inlineRules } from "./inspect.ts";
import { checkPolicy, type Finding, type PolicyInputs, type PolicyResult } from "./policy.ts";

type Options = PolicyInputs & { path: string; pattern?: string };
type Validation = {
  version: 1;
  validator: { name: string; version: string | null };
  inputs: PolicyInputs & { model?: string; pattern?: string; requirements: Record<string, string> };
  model: CalmResult["status"];
  policy: PolicyResult["status"];
  checked: string[];
  product: "unverified";
  unverified: string[];
  findings: Finding[];
};

function diagnostic(error: unknown, source: string): Finding {
  if (!(error instanceof InspectionError)) throw error;
  return {
    check: "references",
    code: error.diagnostic ?? (error.code === 3 ? "unavailable-input" : "invalid-input"),
    rule: error.rule ?? null,
    source,
    message: error.message,
  };
}

function checkReferences(model: ReturnType<typeof load>, findings: Finding[], source: string) {
  try {
    const { rules, labels, question } = inlineRules(model.data);
    for (const { summary } of rules) {
      const owners = new Set(summary.owners);
      if (question?.rule === summary.id) owners.add(question.value.owner);
      for (const owner of owners) {
        if (!labels.has(owner))
          findings.push({
            check: "references",
            code: "unresolved-owner",
            rule: summary.id,
            source,
            message: `Unknown decision owner '${owner}'`,
          });
      }
    }
    return rules;
  } catch (error) {
    findings.push(diagnostic(error, source));
  }
}

function calmFinding(issue: CalmResult["issues"][number], source: string): Finding {
  const match = issue.path?.match(/^\/controls\/([^/]+)/);
  const rule = issue.rule ?? (match ? match[1].replaceAll("~1", "/").replaceAll("~0", "~") : null);
  return {
    ...issue,
    check: "calm",
    rule,
    source: issue.source === "architecture" || !issue.source ? source : issue.source,
  };
}

export async function validate(options: Options): Promise<Validation> {
  const source = basename(options.path);
  const report: Validation = {
    version: 1,
    validator: { name: "@finos/calm-cli", version: null },
    inputs: { requirements: {} },
    model: "incomplete",
    policy: options.baseline ? "incomplete" : "not-requested",
    checked: [],
    product: "unverified",
    unverified: ["Approval authority", "Source contents", "Policy meaning", "Product behavior"],
    findings: [],
  };
  let model: ReturnType<typeof load>;
  try {
    const bytes = readBytes(options.path);
    report.inputs.model = digest(bytes);
    model = load(options.path, bytes);
  } catch (error) {
    if (report.inputs.model) report.model = "invalid";
    report.findings.push(diagnostic(error, source));
    return report;
  }

  const calm = await checkCalm(model, options.path, options.pattern);
  report.validator.version = calm.version;
  report.inputs.pattern = calm.pattern;
  report.inputs.requirements = calm.requirements;
  report.model = calm.status;
  report.findings.push(...calm.issues.map((issue) => calmFinding(issue, source)));
  const rules = checkReferences(model, report.findings, source);
  if (report.model === "valid" && report.findings.length) report.model = "invalid";

  const policy = checkPolicy(options, model, rules);
  report.policy = policy.status;
  report.checked = policy.checked;
  Object.assign(report.inputs, policy.inputs);
  report.findings.push(...policy.findings);
  return report;
}

export function exitCode(report: Validation) {
  if (report.model === "invalid" || report.policy === "failed") return 1;
  if (report.model === "incomplete" || report.policy === "incomplete") return 3;
  return 0;
}

export function describeValidation(report: Validation) {
  const { validator, inputs, model, policy, product, checked, findings } = report;
  const lines = [
    `Model      ${model}`,
    `Policy     ${policy}${checked.length ? ` (${checked.join(", ")})` : ""}`,
    `Product    ${product}`,
    `Validator  ${validator.name} ${validator.version ?? "(not run)"}`,
    "SHA-256",
  ];
  for (const [label, hash] of Object.entries(inputs)) {
    if (typeof hash === "string") lines.push(`  ${label}  ${hash}`);
  }
  for (const [name, hash] of Object.entries(inputs.requirements)) lines.push(`  ${name}  ${hash}`);
  for (const issue of findings) {
    const where = `${issue.source}${issue.path ?? ""}`;
    lines.push(
      `[${issue.check}] ${issue.code} · ${issue.rule ?? "document"} · ${where}`,
      `  ${issue.message}`,
    );
  }
  lines.push(`Unverified  ${report.unverified.join(", ")}`);
  return lines;
}
