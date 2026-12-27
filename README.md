# Arch4Agents

Arch4Agents helps people and AI agents review a design against a
project's approved rules. Identify which decisions still apply, which
ones a change would overturn and how to test the result.

**In development.** Use the standalone skill, manual guide or read-only
[CLI](docs/cli.md) from this checkout. To
[try either tool outside the checkout](docs/installations.md), use the
unreleased snapshot pinned in the guide. The
[release contract](CONTRIBUTING.md#release-contract) identifies the
interfaces covered by versioning.

**AI is optional.** The system you review can use any architecture.
You can follow the same steps by hand or with an agent of your choice.

## Try a review

A customer wants one share. The first broker stops responding. Can the
platform try a second broker? [Review the two-broker example](examples/multibroker/README.md)
and trace the decision from the customer's authorization to a CALM test
case. Read it by hand or look up a case with Node.js. Then
[run the same checks as GitHub Actions](docs/check-calm.md) and see why
a structurally valid change can still let the platform buy twice.

### Compare the same model with and without approval

Run these examples from the repository root with Node.js 24.13.0.
`list` and `show` need no install or network connection. A **baseline** identifies
the exact model and the cases approved for a review. Supply it explicitly
with `--baseline`. Without it, every case appears as `proposed`, even
when a baseline file sits next to the model.

```sh
dir=examples/multibroker
node src/cli.ts list "$dir/architecture.json"
node src/cli.ts list "$dir/architecture.json" --baseline "$dir/baseline.json"
node src/cli.ts show "$dir/architecture.json" ORDER-01/timeout --baseline "$dir/baseline.json"
```

The [broker baseline](examples/multibroker/baseline.json) selects only
`ORDER-01/timeout`. The second list shows `ORDER-01 [mixed]` because the
other five cases remain `proposed`. In the approved case, look for
`max-new-orders=0`. Check the first order and keep the share reserved
while its outcome is unknown.
Who to notify after an hour remains an open question.

### Try a local rule and a catalog rule

**Kanban4Agents.** The [local baseline](examples/kanban4agents/baseline.json)
selects `CLAIM-01/race`. Exactly one claim must succeed. The separate
`CLAIM-01/stale` case stays `proposed`.

```sh
dir=examples/kanban4agents
node src/cli.ts list "$dir/architecture.json" --baseline "$dir/baseline.json"
```

**Publisher.** An editor approves revision 7 and verifies a typo correction
in revision 8. The [newsroom's local rule](examples/newsroom/architecture.json)
allows publication of 8. Without verification the publisher must wait.

```sh
dir=examples/newsroom
node src/cli.ts show "$dir/architecture.json" PUB-01/edited --baseline "$dir/baseline.json"
```

The [journal baseline](examples/publisher/baseline.json)
selects both cases and pins an entry in the [editorial catalog](examples/publisher/catalog.json).
Inspect the result as JSON. The case is `approved` and the expected
decision is `refuse`. The request targets revision 8 and the editor's
approval covers only revision 7.

```sh
dir=examples/publisher
node src/cli.ts show "$dir/architecture.json" PUB-01/edited \
  --baseline "$dir/baseline.json" --catalog "$dir/catalog.json" --json
```

These files simulate project decisions. For a real review, obtain the
baseline independently from the decision owner. The CLI checks the
file digests. It cannot authenticate the approver.

To check a changed model, [try `validate` with Kanban4Agents](docs/cli.md#validate-a-changed-model).
See why two successful claims can pass the schema check and still
break the approved rule.

### Review with an agent

The [standalone skill exercise](skills/arch4agents/references/try-it.md)
uses a separate library scenario. You can also follow it offline with a
text editor, without an account or AI.

For an agent, [link the whole skill folder](skills/arch4agents/references/try-it.md#install-update-or-remove)
from a clean, trusted checkout reserved for the installed version.
Use separate worktrees for development. You can also copy the
folder or have the agent read [SKILL.md](skills/arch4agents/SKILL.md)
directly. Give it the approved rules separately from the design.

> Use Arch4Agents to review this proposal against the owner's baseline.
> Show what is fixed, what I can still choose and one change that would
> break the rule. Leave unresolved decisions with their owner.

## Why review a decision before writing the test?

“Only approved articles can go live.” An editor fixes a typo after
approval. Can the corrected article still be published?

Suppose the publisher requires a fresh approval for every revision.
An agent can propose a faster review for typo fixes. If it also edits
the rule to let those fixes through, who agreed to that change?

The proposed **architectural harness** gives the designer the approved
rules up front and checks proposals against that same baseline. The
publisher can write rules locally or adopt selected principles from a
versioned catalog. Changing the rules requires the owner's authority.
The project controls what can merge.

## Explore the project

- [Proposal and roadmap](docs/proposal.md) — how the skill, command-line
  tools and test evidence would fit together.
- [Architectural harness](docs/architectural-harness.md) — try the same
  design under two policies and see what happens if a rule goes missing.
- [Ports and Adapters](docs/ports-and-adapters.md) — how a designer can
  ask about a queue and still discover the rules for publishing articles.
- [Review guide](docs/review-guide.md) — questions and a template you can
  use with your own design, even before you choose a modeling format.
- [Levels of formalization](docs/formalization.md) — how to choose between
  describing a decision, exploring a model and proving a property.
- [First pilot](docs/kanban4agents-pilot.md) — why one final owner can
  hide two successful claims. Compare a review by hand with the extracted
  skill and [repeat the checks](examples/kanban4agents/README.md).
- [Experiment results](docs/kanban4agents-experiment.md) — what Quint
  and Lean with Veil found when two workers tried to start overlapping work.

Arch4Agents is an independent Coracha Labs project. The example uses
the [Common Architecture Language Model (CALM)](https://calm.finos.org/)
from FINOS.

[Public board](https://github.com/orgs/corachalabs/projects/4) ·
[First milestone](https://github.com/corachalabs/arch4agents/milestone/1) ·
[Contributing](CONTRIBUTING.md)

## License and responsibility

The original design materials and software in this repository are licensed
under the [GNU Affero General Public License, version 3 only](LICENSE)
(`AGPL-3.0-only`). Third-party materials retain their own licenses.

**You are responsible for the actions you authorize AI agents and other
automated systems to take on your behalf.** A model can pass validation
while describing the wrong behavior. Review proposed rules and changes,
limit access to the files needed and verify the results with product tests.
Keep recoverable backups before using automation in critical environments.

We provide these materials as is, without warranty to the extent permitted
by applicable law. See [sections 15–17 of the GNU AGPL v3](LICENSE#L587-L621)
for the warranty disclaimer and limitation of liability.
