# Try Arch4Agents outside a checkout

Choose a tool, a revision and a project. Installing either tool leaves the
project's rules alone. The examples below use synthetic approvals.

| Use | Prerequisites | Removal |
| --- | --- | --- |
| CLI alone | Node.js 24.13.0 for lookup. Add pnpm 10.25.0 to install FINOS CALM 1.76.1 for validation. | Remove only the extracted `cli` directory, including its local dependencies. |
| Skill alone | A text editor or a compatible agent. Give it the whole skill folder and the review inputs. | Unlink the verified directory link or remove only your unmodified copy. |
| Both | Choose the same revision for both. Supply the CLI report alongside the original inputs. | Remove either independently. Keep the project's evidence. |

## Choose a revision

**Unreleased trial.** The [alpha.2 milestone](https://github.com/corachalabs/arch4agents/milestone/2)
groups work on inspection and validation. This trial has no product version
or release tag. The [tested commit](https://github.com/corachalabs/arch4agents/commit/9e15c6c1958707827c9d9fe139ab714bb6d95e4c)
identifies the source. The two SHA-256 digests below identify the CLI and
skill files extracted from it.

For a [versioned release](../CONTRIBUTING.md#release-contract), resolve the
published tag to its full commit and compare it with the release record.
For example, version `0.1.0-alpha.1` would have tag `v0.1.0-alpha.1`.
That example is illustrative. The CLI's JSON `version` field identifies
the document format independently of the product version.

Use a trusted clone containing the tested commit. Run the macOS or Linux
commands below to reproduce this trial. For any other commit, start in a
fresh directory and use the checksums for that revision.

```sh
rev=9e15c6c1958707827c9d9fe139ab714bb6d95e4c
test "$(git rev-parse --verify "$rev^{commit}")" = "$rev" &&
trial=$(mktemp -d) &&
git archive "$rev" 'examples/kanban4agents/*.json' 'examples/newsroom/*.json' \
  'examples/publisher/*.json' > "$trial/inputs.tar" &&
  tar -xf "$trial/inputs.tar" -C "$trial"
```

Run either or both sections from the repository root in the same shell.
Stop on an error or an unexpected digest. The checksums below cover the
ordered file manifests, including paths and exact bytes, before dependency
installation. On Linux, `sha256sum` can replace `shasum -a 256`.

### CLI snapshot

```sh
(
  set -e
  mkdir "$trial/cli"
  git archive "$rev" LICENSE src tools/calm/validate.ts tools/calm/package.json \
    tools/calm/pnpm-lock.yaml > "$trial/cli.tar"
  cd "$trial/cli"
  tar -xf ../cli.tar
  export LC_ALL=C
  shasum -a 256 LICENSE src/*.ts tools/calm/package.json tools/calm/pnpm-lock.yaml \
    tools/calm/validate.ts > ../cli.sha256
  shasum -a 256 ../cli.sha256
)
```

CLI manifest SHA-256 — `5fbdcddaffbfc100b2699fb786faabb2f5a65f11ef82a4c9238052cc49972593`.

Look up a case before installing the validator. Then install from the
frozen lockfile and check the same model. Add `--offline` to the install
command to use a store populated by [setup](development.md#start-from-a-full-clone).
Only the dependency download may need a network connection.

```sh
(
  set -e
  cd "$trial/examples/kanban4agents"
  cli="$trial/cli/src/cli.ts"
  node "$cli" show architecture.json CLAIM-01/race --baseline baseline.json
  pnpm --dir "$trial/cli/tools/calm" install --frozen-lockfile --ignore-scripts
  node "$cli" validate architecture.json --pattern pattern.json --baseline baseline.json
)
```

### Skill snapshot

For regular use, [link the whole folder from a clean, trusted checkout](../skills/arch4agents/references/try-it.md#install-update-or-remove).
For this fixed trial, extract a separate copy. Leave your live skills directory alone.

```sh
(
  set -e
  mkdir "$trial/snapshot"
  git archive "$rev" skills/arch4agents > "$trial/skill.tar"
  tar -xf "$trial/skill.tar" -C "$trial/snapshot"
  cd "$trial/snapshot/skills/arch4agents"
  shasum -a 256 LICENSE SKILL.md agents/openai.yaml references/try-it.md > "$trial/skill.sha256"
  shasum -a 256 "$trial/skill.sha256"
)
```

Skill manifest SHA-256 — `35bce7e37a5ef200f5453f9a4216e18470614f174e8dfd2448703723bb3b1726`.

Open `$trial/snapshot/skills/arch4agents/SKILL.md` directly or link its parent
directory into an isolated profile. Give the reviewer the extracted inputs
in `$trial/examples`. For a blind review, withhold the CLI reports.

## Repeat the comparison

After [setup](development.md#start-from-a-full-clone), run
`pnpm exec vitest run tests/installation.test.ts`. The
[installation tests](../tests/installation.test.ts) exercise the current
checkout in three disposable homes. They link the skill, check its resources
and run the CLI with a private home, an empty command search path and no AI
credentials. Node starts by absolute path. No agent host, Quint, Lean or Veil
is needed. The tests reinstall CALM offline and compare the project files
and unrelated skill before installation and after removal.

To repeat the judgment separately, give a fresh reviewer this request.
Make changes only to copies, keeping each original model and baseline.

> Treat each baseline and its matching model as the owner's reference.
> Identify the source, scope and expected action for each case. What changes
> if the claim count is omitted or becomes two? What if the validator is
> missing? Can Bob publish revision 8 using approval for 7? Compare the
> newsroom with and without editor verification and the journal with its
> selected catalog. Repeat the unchanged journal review with only version 2
> available offline. State what remains unverified.

## What the candidate showed

The standalone text review and the review with CLI reports agreed on the
decisions below. The CLI returned the same findings with and without the
skill. The text review inferred constraints from the files. Only the CLI
ran FINOS CALM. Every validation left product behavior unverified.

| Case and scope | Review finding | CLI evidence |
| --- | --- | --- |
| [`CLAIM-01/race`](https://github.com/corachalabs/kanban4agents/blob/3bf8d359ad9e8a73a4e7f72723324eb9ad85a634/tests/test_board.py#L81-L113) on one card on the same board | Exactly one claim succeeds. The local baseline leaves `stale` outside this approval. | Lookup unchanged after installing CALM. Model valid, policy passed. |
| Same claim without CALM | The case remains readable. Structural validation is unresolved. | `validator-unavailable`, model incomplete, policy passed, exit 3. |
| Drop `successful-claims` | The final owner alone cannot establish the count. | `control-requirement-validation`, model invalid, policy check omitted, exit 1. |
| Change the count to 2 | Two successes violate the approved case. | Model valid, policy failed with `case-changed`, exit 1. |
| [Newsroom](https://github.com/corachalabs/arch4agents/blob/7fda3c77e7dfe6c3786c105af4ae84eab6416d47/docs/architectural-harness.md#try-the-same-design-under-two-policies), every route, local only | `PUB-01/edited` publishes 8 after authorized verification. `unverified` waits. | Both expectations pass without a catalog. |
| [Journal](https://github.com/corachalabs/arch4agents/blob/d65630c4a9ef78bd5b91964c2e4a2f5240886dca/docs/architectural-harness.md#trace-a-principle-to-a-test), every route, `editorial` v1 | `PUB-01/match` publishes 7. `edited` refuses 8 and leaves the article unchanged. | The reference passes. Changing `edited` to publish 8 fails both schema and policy, exit 1. |
| Journal with v1 omitted or v2 supplied | The obligation remains. Identical wording in v2 cannot satisfy the pin. | `show` exits 6. `validate` reports `unresolved-policy`, model valid, policy incomplete, exit 3. |

The journal input says nothing about who verified a typo. Use the
[newsroom cases](../examples/newsroom/architecture.json) to vary that fact.
Without a baseline, the journal case stays `proposed` even with the catalog
beside it. The tests cover isolated files and links. Live agent discovery,
approval authority, product behavior and release packaging remain unverified.
