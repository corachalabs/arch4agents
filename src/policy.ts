import { basename } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { adoption, baselineRules } from "./baseline.ts";
import { InspectionError, load, record } from "./input.ts";
import { inlineRules } from "./inspect.ts";

type Document = ReturnType<typeof load>;
type Rule = ReturnType<typeof inlineRules>["rules"][number];
export type PolicyInputs = { baseline?: string; approvedModel?: string; catalog?: string };
export type Finding = {
  check: "calm" | "references" | "policy";
  rule: string | null;
  source: string;
  code: string;
  message: string;
  path?: string;
  schemaPath?: string;
};

function compare(original: Rule, candidate: Rule | undefined, cases: string[]) {
  const { id } = original.summary;
  for (const key of cases) {
    if (!original.examples.has(key))
      throw new InspectionError(6, `Unknown baseline case '${id}/${key}'`);
  }
  if (!candidate) return [{ code: "rule-removed", message: `Missing approved rule '${id}'` }];
  const changes = [];
  if (
    !isDeepStrictEqual(original.declaration, candidate.declaration) ||
    !isDeepStrictEqual(original.context.ownerNames, candidate.context.ownerNames)
  ) {
    changes.push({
      code: "rule-changed",
      message: `Declaration or decision owner changed for '${id}'`,
    });
  }
  for (const key of cases) {
    if (
      !candidate.examples.has(key) ||
      !isDeepStrictEqual(original.cases[key], candidate.cases[key])
    ) {
      const expected = original.examples.get(key);
      const submitted = candidate.examples.get(key);
      const part = (["given", "when", "then"] as const).find(
        (field) => !isDeepStrictEqual(expected?.[field], submitted?.[field]),
      );
      const change = !submitted
        ? "is missing"
        : `differs from the approved model${part ? ` in '${part}'` : ""}`;
      changes.push({
        code: "case-changed",
        message: `Case '${id}/${key}' ${change}`,
      });
    }
  }
  return changes;
}

// A missing catalog must not hide a change to a separate local rule.
function catalogFile(path?: string) {
  if (!path) return {};
  try {
    return { document: load(path) };
  } catch (error) {
    return { error };
  }
}

export type PolicyResult = {
  status: "not-requested" | "passed" | "failed" | "incomplete";
  inputs: PolicyInputs;
  findings: Finding[];
  checked: string[];
};

function approvedInputs(options: PolicyInputs, model: Document, baseline: Document) {
  const reference = options.approvedModel ? load(options.approvedModel) : model;
  if (!options.approvedModel && baseline.data.modelSha256 !== model.sha256) {
    throw new InspectionError(
      6,
      "Candidate differs from the baseline digest. Supply the original with --approved-model",
    );
  }
  const rules = baselineRules(baseline.data, reference.sha256);
  const approved = inlineRules(reference.data).rules;
  return { rules, approved, sha256: reference.sha256, catalog: catalogFile(options.catalog) };
}

function unresolved(result: PolicyResult, source: string, rule: string | null, error: unknown) {
  const message =
    error instanceof InspectionError ? error.message : "Cannot resolve the policy inputs";
  result.findings.push({ check: "policy", source, rule, code: "unresolved-policy", message });
  if (result.status !== "failed") result.status = "incomplete";
}

// The candidate cannot choose the baseline, the reference model or any catalog.
export function checkPolicy(
  options: PolicyInputs,
  model: Document,
  candidate: Rule[] | undefined,
): PolicyResult {
  const result: PolicyResult = { status: "not-requested", inputs: {}, findings: [], checked: [] };
  if (!options.baseline) return result;
  const source = basename(options.baseline);
  let ids: string[] = [];
  let trusted: ReturnType<typeof approvedInputs>;
  try {
    const baseline = load(options.baseline);
    result.inputs.baseline = baseline.sha256;
    ids = Object.keys(record(baseline.data.rules, "baseline rules")).sort();
    trusted = approvedInputs(options, model, baseline);
  } catch (error) {
    for (const id of ids.length ? ids : [null]) unresolved(result, source, id, error);
    return result;
  }
  const { approved, rules, catalog } = trusted;
  result.inputs.approvedModel = trusted.sha256;
  if (catalog.document) result.inputs.catalog = catalog.document.sha256;
  result.status = "passed";
  let usesCatalog = false;
  for (const id of ids) {
    try {
      const original = approved.find((entry) => entry.summary.id === id);
      if (!original) throw new InspectionError(6, `Unknown rule '${id}' in the approved model`);
      const item = record(rules[id], id);
      if (Object.hasOwn(item, "catalog")) {
        usesCatalog = true;
        if (catalog.error) throw catalog.error;
      }
      const selection = adoption(id, item, catalog.document);
      if (!candidate && Object.hasOwn(model.data.controls ?? {}, id)) {
        throw new InspectionError(6, "Cannot resolve the candidate rule inventory");
      }
      const proposed = candidate?.find((entry) => entry.summary.id === id);
      const changes = compare(original, proposed, selection.cases);
      const origin = original.context.source;
      result.checked.push(...selection.cases.map((key) => `${id}/${key}`));
      for (const change of changes) {
        result.status = "failed";
        result.findings.push({
          check: "policy",
          rule: id,
          source: `${origin.path}@${origin.revision}`,
          ...change,
        });
      }
    } catch (error) {
      unresolved(result, source, id, error);
    }
  }
  if (options.catalog && !usesCatalog) {
    unresolved(
      result,
      source,
      null,
      new InspectionError(6, "The baseline has no catalog reference"),
    );
  }
  return result;
}
