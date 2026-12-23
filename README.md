# Arch4Agents

Arch4Agents is a proposed toolkit for turning software architecture
decisions into test specifications. It would help people and AI agents
agree on what a test should check before anyone writes code.

**In design.** The review guide is ready to use. The standalone agent
skill is the first planned deliverable. There is no software release yet.

**AI is optional.** You can review a decision with the guide and a text
editor. The planned skill would help an agent spot missing cases or
suggest a rule to check. A person could run the same checks from a
terminal without an AI account.

## Why review a decision before writing the test?

“Only approved articles can go live.” An editor fixes a typo after
approval. Can the corrected article still be published?

The answer depends on whether approval applies to the article or to a
specific revision. A test author needs that decision before choosing
what to assert. Arch4Agents would help surface the question, record the
agreed rule and trace it to the tests that check it.

## Explore the project

- [Proposal and roadmap](docs/proposal.md) — how the skill, command-line
  tools and test evidence would fit together.
- [Review guide](docs/review-guide.md) — questions and a template you can
  use with your own design, even before you choose a modeling format.
- [Levels of formalization](docs/formalization.md) — how to choose between
  describing a decision, exploring a model and proving a property.
- [First pilot](docs/kanban4agents-pilot.md) — how we plan to try the
  method on Kanban4Agents, a tool for sharing work on a project board.
- [Experiment results](docs/kanban4agents-experiment.md) — what Quint
  and Lean with Veil found when two workers tried to start overlapping work.

Arch4Agents is an independent Coracha Labs project. The first integration
will use the [Common Architecture Language Model (CALM)](https://calm.finos.org/)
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
