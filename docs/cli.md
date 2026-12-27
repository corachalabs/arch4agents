# Inspect and validate rules from the terminal

Use [the CLI](../src/cli.ts) from a trusted checkout with Node.js 24.13.0.
Run the examples from the repository root. `list` and `show` need only
Node.js. [Validation](#validate-a-changed-model) also uses a local FINOS
CALM installation. All three commands work offline after setup, leave
inputs unchanged and require no AI service.

## Find the decision

```sh
model=examples/multibroker/architecture.json
node src/cli.ts list "$model"
node src/cli.ts show "$model" ORDER-01/timeout
node src/cli.ts show "$model" ORDER-01/timeout --json
```

Look for Alice, the policy revision and the two-second timeout. The
first attempt still reserves the share. The test should expect a status
check and zero new orders. The question about who gets notified after an
hour belongs to Alice. Asking for `ORDER-01/prolonged-outage` exits with
code 3 because a suggestion has no agreed result.

IDs are literal and case-sensitive. Copy one full `RULE/key` from the
text list. A pattern such as `ORDER-01/.*` matches only that exact ID.

## Supply an approved baseline

**Proposed** means the supplied inputs establish no approval for this
case. It says nothing about decisions outside this inspection. Even a
model that calls its own policy required starts here. Obtain the baseline
independently from the authority for the review. The examples below
simulate that choice with files in this checkout.

### Compare the broker decision

```sh
dir=examples/multibroker
node src/cli.ts list "$dir/architecture.json" --baseline "$dir/baseline.json"
node src/cli.ts show "$dir/architecture.json" ORDER-01/timeout --baseline "$dir/baseline.json"
```

The [broker baseline](../examples/multibroker/baseline.json) pins the
[model revision used by CI](https://github.com/corachalabs/arch4agents/blob/7c62f62001550b28678d29459f2025f1a4d5e2f5/examples/multibroker/architecture.json)
by its file digest. Only `timeout` is selected, so the rule is `mixed`
and the case is `approved`. Its expected outcome stays the same as in
the first lookup. The [CI checks](check-calm.md) also compare the purchase
policy against its Git history. The CLI reads no history.

### A local decision

```sh
dir=examples/kanban4agents
node src/cli.ts list "$dir/architecture.json" --baseline "$dir/baseline.json"
node src/cli.ts show "$dir/architecture.json" CLAIM-01/race --baseline "$dir/baseline.json"
```

The [pilot baseline](../examples/kanban4agents/baseline.json) selects
only `race`. Exactly one claim must succeed. The `stale` case records a
different test and stays outside this approval. The list therefore shows
`mixed` for the rule. No catalog is involved.

### A catalog decision

```sh
dir=examples/publisher
node src/cli.ts show "$dir/architecture.json" PUB-01/edited \
  --baseline "$dir/baseline.json" --catalog "$dir/catalog.json" --json
```

In the [journal exercise](architectural-harness.md#trace-a-principle-to-a-test),
the [baseline](../examples/publisher/baseline.json) selects both cases
in the [model](../examples/publisher/architecture.json). The rule uses
entry `revision-approval` from version `1` of the
[editorial catalog](../examples/publisher/catalog.json). The **approved**
case expects the publisher to **refuse** revision 8. Try omitting
`--catalog` while keeping the baseline. The CLI reports a missing reference
instead of treating the rule as a local decision.

A version 1 baseline pins the exact model bytes in `modelSha256`. Each
key under `rules` selects a nonempty `cases` list of local keys. An optional
`catalog` pins a string ID, string version, entry key and `sha256` of the
whole catalog. One catalog file can serve several rules. Both digests
use lowercase hexadecimal SHA-256 over the files as stored, including
line endings. Even an edit to whitespace requires a fresh comparison.

Matching bytes establishes which inputs you inspected. The project
decides who can approve them. A candidate author who controls the
baseline could replace its digest too. Keep the approved files and the
inspector outside that author's control for an independent review.
Use `show` without the baseline to inspect a changed candidate or
`validate` to compare it with the approved model.

## Validate a changed model

Two workers claim the same card. The board ends up with one owner.
Could both workers have been told they succeeded? The
[Kanban4Agents pilot](../examples/kanban4agents/README.md) requires
exactly one successful claim.

Run [setup](development.md#start-from-a-full-clone) once with pnpm
10.25.0. Keep local requirement schemas beside the model. Validation
uses the installed FINOS CLI and never downloads missing dependencies.
Start with the original model and its local rule.

```sh
pnpm run setup
dir=examples/kanban4agents
node src/cli.ts validate "$dir/architecture.json" \
  --pattern "$dir/pattern.json" --baseline "$dir/baseline.json"
```

Expect a `valid` model and a `passed` policy check. FINOS CALM checks
structure, including the local requirement schema. It checks a pattern
only when you supply `--pattern`. Arch4Agents checks case IDs and rule
references separately. Without `--baseline`, policy is `not-requested`.

The offline adapter supports the bundled CALM 1.3 schema and top-level
controls with inline configurations. Give each `requirement-url` a
plain sibling JSON filename such as `claim.requirement.json`. Use local
fragments for schema references. An unsupported reference, a symlink
in place of a requirement or a missing requested pattern leaves the
check incomplete. Source URLs are evidence labels and stay offline.

### Challenge one outcome

Keep the original files fixed. In the same shell, make two temporary
copies. The next two validation commands should each exit with code 1.

```sh
trial=$(mktemp -d)
cp "$dir/claim.requirement.json" "$trial/"
sed 's/"successful-claims": 1, //' "$dir/architecture.json" > "$trial/missing.json"
sed 's/"successful-claims": 1/"successful-claims": 2/' "$dir/architecture.json" > "$trial/two.json"

node src/cli.ts validate "$trial/missing.json" --pattern "$dir/pattern.json"
```

The missing count makes the model `invalid`. Look for
`control-requirement-validation` at
`/controls/CLAIM-01/requirements/0/config/cases/race/then` naming
`successful-claims`. A missing schema would leave the check `incomplete`.

```sh
node src/cli.ts validate "$trial/two.json" --pattern "$dir/pattern.json" \
  --baseline "$dir/baseline.json" --approved-model "$dir/architecture.json" --json
```

Two is a permitted integer in the schema. The model is `valid`, but
policy is `failed` because `CLAIM-01/race` now allows two successes.
The CLI compares the selected cases and rule fields with the approved
model. This includes the control description, requirement filename,
owner names and configuration outside `cases`, plus the exact contents
of each selected case. Other cases still receive structural checks.
When candidate bytes differ, supply that original separately via
`--approved-model`. Its digest must match the baseline. Without a matching
original, the comparison is `incomplete`. You can now discard the
temporary directory in `$trial`.

### Check a pinned catalog

```sh
dir=examples/publisher
node src/cli.ts validate "$dir/architecture.json" \
  --baseline "$dir/baseline.json" --catalog "$dir/catalog.json"
```

Expect `valid` and `passed`. Omit `--catalog` and the model stays
`valid` while the policy check becomes `incomplete`. The CLI cannot
replace a missing or changed catalog with a newer version. A match
cannot establish that two policies mean the same thing or that the
running product follows either one. See [what a product test would need](check-calm.md#what-a-product-test-would-need).

### Read a validation report

`validate` writes its report to standard output even when a check fails.
Add `--json` for version 1. Compare `model` and `policy` separately.
Use the findings, validator version and input digests to reproduce the
result. Each finding names the check, diagnostic code, source and rule.
Document-wide findings use `null` for the rule. `checked` lists the cases
compared against policy. A policy pass covers that comparison only.
The CLI runs no product tests, so `product` remains `unverified`.

| Exit | Meaning for `validate` |
| --- | --- |
| 0 | All requested checks passed. |
| 1 | Invalid specification or failed policy check. |
| 2 | Invalid invocation. Usage goes to standard error. |
| 3 | Incomplete check, for example a missing validator or unsupported reference. |

If one rule fails and another needs a missing catalog, the command
reports both findings and exits with code 1.

## Script interface

The supported input is a UTF-8 JSON model like the
[broker example](../examples/multibroker/architecture.json). Each top-level
control has one inline requirement with a matching `control-id`, owners,
source path and revision, scope, review policy and named cases. Each
case has `given`, `when` (including `event`) and `then` objects. An optional
`metadata.open-question` records one unresolved decision. Use strings for
large identifiers. Numbers use JavaScript precision.

For `list` and `show`, use `--json` for scripts. Success writes one versioned
document to standard output. The same inputs produce the same bytes. Rule IDs and
case keys sort by UTF-16 code units. Diagnostics go to standard error.
A failure returns no partial document.

| Command | Version 1 fields |
| --- | --- |
| `list` | `version` and `rules`. Each rule includes `id`, `cases` and `approvedCases`. Its status is `approved` for all cases, `mixed` for some, or `proposed` for none. |
| `show` | `version`, full `id` and `case` with `given`, `when` and `then`. Status applies to the selected case alone. |
| Both | Each rule or case includes `owners`, `ownerNames`, `source`, `scope`, `review-policy`, `status` and `questions`. A resolved `catalog` includes the pin and requirement text. |

| Exit | Meaning for `list` and `show` |
| --- | --- |
| 0 | Inspection succeeded or help was requested. |
| 2 | Invalid command, arguments or option combination. |
| 3 | Unreadable file, unknown case or open question without an outcome. |
| 4 | Ambiguous data such as duplicate JSON keys, multiple requirements or an ID used for both a case and a question. |
| 5 | Malformed input, unsupported version, remote path or invalid case ID syntax. |
| 6 | Unresolved baseline or catalog selection, including changed bytes, missing entries and pins that disagree. |
