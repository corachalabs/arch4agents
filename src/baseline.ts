import { type Fields, InspectionError, load, names, record, text } from "./input.ts";

type Catalog = { id: string; version: string; entry: string; sha256: string; requirement: string };
export type Adoption = { cases: string[]; catalog?: Catalog };

function restrict(data: Fields, allowed: string[]) {
  const unexpected = Object.keys(data).find((key) => !allowed.includes(key));
  if (unexpected !== undefined)
    throw new InspectionError(5, `Unknown baseline field '${unexpected}'`);
}

// Only command-line arguments select files. Neither the model nor a pin can supply a path.
function resolveEntry(pin: Fields, catalog: ReturnType<typeof load> | undefined): Catalog {
  restrict(pin, ["id", "version", "entry", "sha256"]);
  if (!catalog) throw new InspectionError(6, "The baseline requires --catalog FILE");
  const { data, sha256 } = catalog;
  const id = text(pin.id, "catalog ID");
  const version = text(pin.version, "catalog version");
  const entry = text(pin.entry, "catalog entry");
  if (id !== data.id || version !== data.version || sha256 !== pin.sha256) {
    throw new InspectionError(6, `Catalog identity, version or SHA-256 mismatch for '${id}'`);
  }
  const entries = record(data.entries, "catalog entries");
  if (!Object.hasOwn(entries, entry))
    throw new InspectionError(6, `Missing catalog entry '${entry}'`);
  const requirement = text(record(entries[entry], entry).requirement, "catalog requirement");
  return { id, version, entry, sha256, requirement };
}

export function readBaseline(modelSha256: string, baselinePath?: string, catalogPath?: string) {
  const adoptions = new Map<string, Adoption>();
  if (!baselinePath) {
    if (catalogPath) throw new InspectionError(2, "--catalog requires --baseline");
    return adoptions;
  }

  const { data } = load(baselinePath);
  restrict(data, ["version", "modelSha256", "rules"]);
  if (data.version !== 1) throw new InspectionError(5, "Expected baseline version 1");
  if (data.modelSha256 !== modelSha256)
    throw new InspectionError(6, "Model differs from baseline SHA-256");
  const rules = record(data.rules, "baseline rules");
  const catalog = catalogPath ? load(catalogPath) : undefined;
  for (const [id, item] of Object.entries(rules)) {
    const rule = record(item, id);
    restrict(rule, ["cases", "catalog"]);
    const cases = names(rule.cases, `baseline cases for ${id}`).sort();
    const pin = rule.catalog;
    adoptions.set(id, {
      cases,
      catalog: pin === undefined ? undefined : resolveEntry(record(pin, "catalog pin"), catalog),
    });
  }
  if (catalog && ![...adoptions.values()].some((rule) => rule.catalog)) {
    throw new InspectionError(6, "The baseline has no catalog reference");
  }
  return adoptions;
}
