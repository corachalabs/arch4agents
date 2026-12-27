# Check a CALM model and challenge a decision

[One purchase, two brokers](../examples/multibroker/README.md) asks what
the platform may do after two seconds of silence. A test author needs to
answer two questions. Does the model say how many new orders are allowed?
Does that number respect the customer's authorization?

For a single candidate and a local baseline, use
[`validate`](cli.md#validate-a-changed-model). The CI exercise below
also checks the broker policy against a pinned revision in Git history.

## Run the same checks as GitHub Actions

Use a full Git clone of Arch4Agents with Node.js 24.13.0,
[pnpm](https://pnpm.io/installation) 10.25.0. Run these commands from
the repository root.

```sh
pnpm run setup
pnpm run test:calm
```

The workflow reads the pnpm version from [package.json](../package.json).
Setup installs [Vitest and development tools](../pnpm-lock.yaml) and
[FINOS CALM CLI 1.76.1](../tools/calm/pnpm-lock.yaml) without running
dependency install scripts.
The checks change only temporary copies. They use the CLI's bundled CALM
1.3 schemas and the example's local files. They need no AI,
proof assistant, broker account or CALM Hub. The reader runs with Node.js
alone. The standalone skill requires none of these checks.

Expect eight broker checks and three
[Kanban4Agents checks](../examples/kanban4agents/README.md#3-retrieve-one-case-and-challenge-it).
A passing challenge means the check caught
the intended problem in a disposable copy. The submitted model must
itself pass. A missing dependency, missing history or unexpected
diagnostic cannot count as a successful challenge. Use a full clone if a
shallow checkout or source archive lacks the approved revisions.

The [workflow](../.github/workflows/calm.yml) runs on pull requests,
pushes to `main` and manual dispatch. It uses a GitHub-hosted runner with
read-only repository permissions. Open **Actions → Check CALM example**
and inspect **Check the models and challenge the decisions** for the
test results and both approved broker revisions.

## L1 · Check the specification

To run just the [FINOS CALM validation](https://calm.finos.org/calm-cli/validate/)
after setup, use the following command.

```sh
node tools/calm/validate.ts examples/multibroker
```

The [runner](../tools/calm/validate.ts) invokes the locked CLI with
`validate --strict -p pattern.json -a architecture.json -f json` in the
model directory. It uses a temporary home and an empty list of permitted
remote hosts. A clean report has zero errors and warnings.

In a copy, delete `max-new-orders` from the `then` object of
`ORDER-01/timeout`. The [test](../tools/calm/multibroker.test.ts)
requires one `control-requirement-validation` error at
`/controls/ORDER-01/requirements/0/config/cases/timeout/then` naming
the missing property. Removing `order.requirement.json` instead makes
the check **inconclusive**. The exit code alone cannot distinguish
these two failures.

The full suite also asks the [TypeScript reader](../examples/multibroker/read-case.ts)
to resolve the case once. This catches duplicate keys that an ordinary
JSON parser can silently collapse.

## L2 · Challenge the timeout decision

Open the [approved model](https://github.com/corachalabs/arch4agents/blob/7c62f62001550b28678d29459f2025f1a4d5e2f5/examples/multibroker/architecture.json)
and follow its source to [Alice's purchase policy](https://github.com/corachalabs/arch4agents/blob/c2bef184a957099d42600b8315d9a543a799413b/examples/multibroker/policy-v1.md#order-01).
The test reads those revisions from Git. The proposal cannot select its
own reference copy. Keep both originals fixed for the following exercise.

| Change in a disposable copy | CALM | What a reviewer can establish |
| --- | --- | --- |
| Allow one new order on timeout. | Passes | A still holds the reservation. One possible fill at A plus a new order at B exceeds the one-share authorization. |
| Rewrite the policy and rule to release the share on silence. Change the expected result to allow B and skip reconciliation. | Passes | The new numbers agree with the new rule. They lose the original guarantee. A may already have bought the share. Bob needs Alice's approval for an amendment. |
| Remove the referenced policy document. | Passes | The control still names a source. The current review is inconclusive until the required evidence is restored. |

To check this by hand, compare the two versions of `ORDER-01/timeout`
at the instant the timer expires. In both, imagine A bought the share
but its confirmation was lost. Which version lets B buy another share?
The original rule keeps the share reserved until A's outcome is known.

The automated comparison flags changes to the policy, source, owner,
scope, review policy, rule description and timeout case. It does not
interpret prose or compare every case. A wording change may need review
without changing the guarantee. The other five cases still receive
structural validation.

## What a product test would need

Have a simulated A fill the order and withhold confirmation. Advance
the clock by two seconds. Check for a status request to A, the existing
reservation and zero new orders across both brokers. Deliver the late
confirmation and check that the platform records exactly one fill.
Record the product revision and observed results separately. These
checks exercise a specification. No trading platform runs here.

## Use your own model

1. Copy [validate.ts](../tools/calm/validate.ts), its
   [manifest](../tools/calm/package.json) and
   [lockfile](../tools/calm/pnpm-lock.yaml) into `tools/calm` in your project.
   Run `pnpm --dir tools/calm install --frozen-lockfile --ignore-scripts`.
   The structural check needs only Node.js, pnpm and that local CLI.
   The reader, Vitest and historical Git references belong to the example.
2. Put `architecture.json`, `pattern.json` and the local requirements
   they reference in your model directory. For example, run
   `node tools/calm/validate.ts design/orders` from your project root.
   Start with reviewed, local files. The remote host setting is not a
   sandbox for untrusted input.
3. Copy the [workflow](../.github/workflows/calm.yml). Set
   `package_json_file` to `tools/calm/package.json`. Replace the two
   `run` commands with the install and model check from steps 1 and 2.
   Rename the job and select your default branch. Full history is only needed for history-based
   checks. Use public sample data on public runners. Keep sensitive
   material within your own approved environment.
4. To add a challenge, choose one decision, its owner and an independent
   approved revision. Replace the broker-specific test and reader with
   your own cases. Verify one exact rejection and one valid change that
   violates the original rule. Run your tests locally and in CI.

The example workflow tests code from the proposed change. Treat it as
review evidence. For an enforceable [architectural harness](architectural-harness.md#where-enforcement-lives),
protect the verifier, workflow, baseline and approval policy independently
of the proposal. [GitHub's secure use guide](https://docs.github.com/en/actions/reference/security/secure-use)
covers workflow permissions and action pins.
