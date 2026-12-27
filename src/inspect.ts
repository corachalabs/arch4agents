import { type Adoption, readBaseline } from "./baseline.ts";
import { type Fields, InspectionError, load, names, record, text } from "./input.ts";

function part(value: string) {
  if (text(value, "ID").includes("/")) throw new InspectionError(5, "Unexpected slash in ID");
  return value;
}

function split(id: string) {
  const parts = id.split("/");
  if (parts.length !== 2) throw new InspectionError(5, "Expected RULE/key");
  return parts.map(part);
}

function openQuestion(model: Fields, rules: Fields) {
  if (model.metadata === undefined) return;
  const raw = record(model.metadata, "metadata", true)["open-question"];
  if (raw === undefined) return;
  const question = record(raw, "open question");
  const id = text(question.id, "open question ID");
  const [rule] = split(id);
  if (!Object.hasOwn(rules, rule))
    throw new InspectionError(5, "Unknown rule for open question", rule, "unresolved-rule");
  const owner = text(question.owner, "question owner");
  const status = text(question.status, "question status");
  const body = text(question.question, "question");
  return { id, rule, value: { ...question, id, question: body, status, owner } };
}

function readCase(raw: unknown, id: string) {
  const data = record(raw, id);
  const given = record(data.given, "given");
  const when = record(data.when, "when");
  text(when.event, "event");
  const then = record(data.then, "then");
  return { given, when, then };
}

function nodeNames(nodes: unknown) {
  const result = new Map<string, string>();
  if (nodes === undefined) return result;
  if (!Array.isArray(nodes)) throw new InspectionError(5, "Expected a list of nodes");
  for (const raw of nodes) {
    const node = record(raw, "node");
    const id = text(node["unique-id"], "node ID");
    if (result.has(id)) throw new InspectionError(4, `Ambiguous node '${id}'`);
    result.set(id, text(node.name, "node name"));
  }
  return result;
}

function readRule(id: string, raw: unknown, adoption?: Adoption) {
  const { requirements, description } = record(raw, id);
  if (!Array.isArray(requirements) || !requirements.length) {
    throw new InspectionError(5, `Missing requirements for ${id}`);
  }
  if (requirements.length > 1) throw new InspectionError(4, `Ambiguous requirements for ${id}`);
  const requirement = record(requirements[0], id);
  const config = record(requirement.config, "inline config");
  if (config["control-id"] !== id)
    throw new InspectionError(5, `Mismatched control ID for ${id}`, id, "unresolved-rule");
  const source = record(config.source, "source");
  text(source.path, "source path");
  text(source.revision, "source revision");
  const owners = names(config.owners, "owners");
  const scope = text(config.scope, "scope");
  const policy = text(config["review-policy"], "review policy");
  const { cases: rawCases, ...declaration } = config;
  const cases = record(rawCases, "cases");
  const approvedCases = adoption?.cases ?? [];
  if (approvedCases.some((key) => !Object.hasOwn(cases, key))) {
    throw new InspectionError(6, `Unknown baseline case for ${id}`);
  }
  return {
    details: { owners, scope, source, "review-policy": policy, catalog: adoption?.catalog },
    declaration: {
      description,
      config: declaration,
      "requirement-url": requirement["requirement-url"],
    },
    cases,
    approvedCases,
  };
}

function inventory(
  id: string,
  rule: ReturnType<typeof readRule>,
  labels: Map<string, string>,
  question: ReturnType<typeof openQuestion>,
) {
  const { details, cases, approvedCases } = rule;
  const ownerNames = details.owners.map((owner) => labels.get(owner) ?? owner);
  const questions = question?.rule === id ? [question.value] : [];
  const context = { ...details, ownerNames, questions };
  const keys = Object.keys(cases).sort();
  const examples = new Map<string, ReturnType<typeof readCase>>();
  for (const key of keys) {
    const full = `${id}/${part(key)}`;
    if (question?.id === full)
      throw new InspectionError(
        4,
        `Open question also has a case '${full}'`,
        id,
        "duplicate-case-id",
      );
    examples.set(key, readCase(cases[key], full));
  }
  const status = !approvedCases.length
    ? "proposed"
    : approvedCases.length === keys.length
      ? "approved"
      : "mixed";
  const summary = { id, ...context, status, cases: keys, approvedCases };
  return { summary, context, examples, declaration: rule.declaration, cases };
}

export function inlineRules(model: Fields, approvals = new Map<string, Adoption>()) {
  const controls = record(model.controls, "controls");
  const labels = nodeNames(model.nodes);
  const question = openQuestion(model, controls);
  for (const id of approvals.keys()) {
    if (!Object.hasOwn(controls, id)) throw new InspectionError(6, `Unknown baseline rule '${id}'`);
  }

  // Check the whole inventory before returning even one case. A broken rule must stay visible.
  const rules = Object.keys(controls)
    .sort()
    .map((id) => {
      try {
        return inventory(id, readRule(part(id), controls[id], approvals.get(id)), labels, question);
      } catch (error) {
        if (!(error instanceof InspectionError) || error.rule) throw error;
        throw new InspectionError(error.code, error.message, id, error.diagnostic);
      }
    });
  return { rules, question, labels };
}

export function inspect(path: string, target?: string, baseline?: string, catalog?: string) {
  const { data: model, sha256 } = load(path);
  const { rules, question } = inlineRules(model, readBaseline(sha256, baseline, catalog));
  if (target === undefined) return { version: 1, rules: rules.map(({ summary }) => summary) };
  if (target === question?.id)
    throw new InspectionError(3, `Open question '${target}' has no agreed result`);
  const [id, key] = split(target);
  const rule = rules.find(({ summary }) => summary.id === id);
  const example = rule?.examples.get(key);
  if (!rule || !example) throw new InspectionError(3, `Unknown case '${target}'`);
  const status = rule.summary.approvedCases.includes(key) ? "approved" : "proposed";
  return { version: 1, id: target, ...rule.context, status, case: example };
}
