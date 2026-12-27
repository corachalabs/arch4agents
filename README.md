# Arch4Agents

Arch4Agents helps people and AI agents review a design against a
project's approved rules. Identify which decisions still apply, which
ones a change would overturn and how to test the result.

**In development.** Use the standalone skill, manual guide or read-only
[CLI](docs/cli.md) from this checkout. There is no packaged release yet.

**AI is optional.** The system you review can use any architecture.
You can follow the same steps by hand or with an agent of your choice.

## Try a review

A customer wants one share. The first broker stops responding. Can the
platform try a second broker? [Review the two-broker example](examples/multibroker/README.md)
and trace the decision from the customer's authorization to a CALM test
case. Read it by hand or look up a case with Node.js. Then
[run the same checks as GitHub Actions](docs/check-calm.md) and see why
a structurally valid change can still let the platform buy twice.

With Node.js 24.13.0, run these commands from the repository root.

```sh
node src/cli.ts list examples/multibroker/architecture.json
node src/cli.ts show examples/multibroker/architecture.json ORDER-01/timeout
```

Look for `max-new-orders=0`. A timeout calls for checking the first
order. The person to notify after an hour remains an open question.
The [CLI guide](docs/cli.md) covers JSON output and how to supply an
approved baseline separately.

The [standalone skill exercise](skills/arch4agents/references/try-it.md)
uses a separate library scenario. Both examples work offline with a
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
