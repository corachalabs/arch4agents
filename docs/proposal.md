# From project rules to architecture decisions and tests

**Proposal** · [Public board](https://github.com/orgs/corachalabs/projects/4)

An architecture diagram can show which components communicate while leaving
the outcome of an interaction open to interpretation. A developer writing
a test then has to fill in the gap. If that choice lives only in the test,
the next reviewer may never know it was a design decision.

Arch4Agents would help teams answer three questions at different points
in the life of a system.

1. **Before design**, which decisions already bind the author, and
   which choices can the author make?
2. **Before implementation**, can another person derive the expected
   behavior from the design without making a policy decision?
3. **When the system changes**, which expectations are affected and what
   evidence do we have for the revision under review?

## How the architectural harness works

The project supplies the approved rules for the scope under review.
The [architectural harness](architectural-harness.md) would bring those
rules into the design conversation and check changes against the
independently selected baseline. Authors can challenge an existing
decision without gaining permission to override it.

The review method works with local rules alone. A team can also adopt
specific versions of principles from an optional catalog. The project
chooses the rules, architectural style and consequences of a finding.
The same method works for a service, a monolith or an agent workflow.

For example, the [publisher](architectural-harness.md#try-the-same-design-under-two-policies)
can require a new approval after every edit. Removing that requirement
from the proposed model should trigger a policy review even if the
revised model passes its schema checks.

## What makes a principle reusable?

A team should be able to change its implementation and still recognize
the promise it made. In the [publication example](architectural-harness.md#trace-a-principle-to-a-test),
moving work to a queue leaves the approval rule intact. Carrying approval
over to another revision changes the promise.

An optional catalog can offer two ways to find a principle. Browse by
topic, or start with a property the system should preserve and follow
the links to principles that might help. Several principles may support
one property, and one principle may serve several goals. A catalog
author should explain when the connection holds and give a case where
it breaks down.

Arch4Agents would follow the project's explicit choice from the catalog
entry to the local rule, cases and evidence. Projects can use their
own terminology. For the first milestone, a reviewer can trace the
example on paper without installing tools or adopting a taxonomy.

This proposal draws on [MIT SEAri's work on relationships between system properties](https://seari.mit.edu/documents/preprints/DEWECK_CESUN12.pdf#page=6)
and [Gregor, Chandra Kruse and Seidel's work on expressing design principles](https://aisel.aisnet.org/jais/vol21/iss6/2/).
The adoption and evidence rules are our design choices.

## What a team would keep

Start with an existing proposal, a design document or a description of a
change. The [review guide](review-guide.md) works before any code exists.
The first milestone would produce two things that a team can review together.

- **A short explanation** of the problem, the applicable rules and their
  sources, who decides and which changes still need approval.
- **A test specification** with stable rule IDs and cases that state the
  initial conditions, triggering event and observable outcome. Each rule
  should have a normal case and a boundary case.

The explanation gives the rationale. The specification holds the agreed
outcomes. A reviewer can follow an ID from one to the other without
maintaining a second copy of every case.

Trace [`ORDER-01/timeout`](../examples/multibroker/README.md) to the
customer's purchase limit. Compare a silent broker with one that has
definitively rejected the order. Who to notify after an hour remains open.

## How much evidence does a rule need?

Choose a [level of formalization](formalization.md) **per rule**. A written
decision (L0) and a check of its structure (L1) may be enough to start.
Challenge the decision with a boundary case (L2). If event order matters,
explore an executable model (L3). For a critical guarantee, ask a proof
checker to verify it for every execution allowed by the model (L4).

The levels describe evidence. The milestones below describe what we plan
to ship. A project can use several levels at once and still needs product
tests for implementation claims.

## What the skill adds

The [standalone skill](../skills/arch4agents/SKILL.md) packages the
review method for use outside this repository. A person can follow the
guide and an agent can use the skill to explain a disagreement. Both
should identify the same rule, owner and agreed outcome. An agent can
suggest a missing case or a fact needed for a proof. The policy owner
settles disputed outcomes. Later tools would check specific claims.

People must be able to use the core tools without an AI model, provider
credentials or a hosted service. The skill can use an agent's existing
capabilities. Installing it must not be a prerequisite for the CLI or CI.

## How the tools would fit together

The first modeling format is the Common Architecture Language Model
([FINOS CALM](https://calm.finos.org/working-with-calm/how-the-tools-fit/)).
CALM describes the participants and their relationships. We would store
each rule and its cases in the model's controls, where a schema can check
the required fields. The review method itself works independently of CALM.

Further milestones would add three capabilities in the same repository.

| Component | Input | Result |
| --- | --- | --- |
| Command-line interface (CLI) | Local model, baseline and any selected catalog entries | Cases, rule sources and validation diagnostics in readable text or JSON. |
| Test result importer | Case-to-test links and results from a project's test runner | A report of what ran under which rules, what failed and which cases still lack evidence. |
| Change review in continuous integration (CI) | Trusted baseline, proposed revision and available evidence | A list of changed obligations, broken test links and results that need refreshing. |

The [Ports and Adapters design](ports-and-adapters.md#ports-and-adapters)
keeps format details behind operations such as finding the applicable
rules, inspecting a case and checking a proposal. Readers and checkers
must preserve source references and explain gaps. A team could keep its
own test framework and use the same operations without AI.

The [four responsibilities](ports-and-adapters.md#four-responsibilities)
separate architecture, knowledge, behavior specification and verification.
For example, a team could [review an edited Gherkin scenario](ports-and-adapters.md#what-if-someone-edits-a-gherkin-scenario)
without changing the approved case or running a test.

The harness would [select context for a decision](ports-and-adapters.md#select-context-without-narrowing-the-review)
before drafting. The independent review still checks the full set of
applicable obligations. If a summary misses a rule, the reviewer must
be able to see the omission. Any effect on accuracy or token use needs
to be measured.

## What counts as evidence?

A rule can have several cases. A case can require several product tests,
and one test may cover more than one case. A report should let the reader
follow these links in either direction and inspect the underlying results.

| Question | Evidence | Limit |
| --- | --- | --- |
| Is the rule clear? | An owner can explain the normal and boundary cases. | A disputed outcome stays open. |
| Does the rule apply? | The approved scope and local decision or pinned catalog entry identify the obligation. | A proposal alone cannot change it. |
| Does the model meet its constraints? | A valid example passes and a deliberately broken one fails for the expected reason. | A valid model can describe a bad decision. |
| Is there a test? | A stable case ID resolves to a product test. | A link cannot establish that the test ran. |
| Did this revision pass? | A result identifies the test, product revision, specification digest, applicable baseline and run. | Missing, stale or conflicting evidence stays visible. |

[CALM validation](https://calm.finos.org/tutorials/build-a-calm-architecture/converting-controls/)
checks the documented configuration. A product test checks behavior under
specific conditions. If an expectation changes while its ID stays the same,
the earlier result still belongs to the previous specification. A reviewer
needs to see which expectation changed and which tests need another run.

Arch4Agents would report these findings. Decisions to approve a design,
block a change, assign work or run a deployment belong to the adopting
project.

## Milestones

The milestones group work by outcome. They do not set release dates or
authorize publishing packages. The [board](https://github.com/orgs/corachalabs/projects/4)
tracks priority, status and blocking issues.

| Milestone | What a contributor can do when it is complete |
| --- | --- |
| [alpha.1](https://github.com/corachalabs/arch4agents/milestone/1) | Identify the baseline, proposed changes and open decisions by hand and with the standalone skill. Hand off the same checked case. Use the publisher to rehearse catalog adoption on paper. |
| [alpha.2](https://github.com/corachalabs/arch4agents/milestone/2) | Inspect cases and check local rules or explicitly pinned catalog entries using a read-only CLI. Match the skill's findings without AI. |
| [alpha.3](https://github.com/corachalabs/arch4agents/milestone/3) | Trace a rule and its adopted version to evidence for the exact specification and product revision. Keep model findings separate from product results. |
| [alpha.4](https://github.com/corachalabs/arch4agents/milestone/4) | Detect changes to rules and checks against a trusted baseline. Rehearse advisory reports, required checks and owner approvals in read-only CI. |

The first release needs no catalog service or policy engine. The later
CLI would start with local files. Remote discovery, automatic policy
inheritance and enforcement across hosting providers are outside these
milestones.

The [hybrid strategy](formalization.md#how-to-find-supporting-facts)
is a research direction. The first four alphas require no pattern
generator, state explorer or proof assistant. The publisher exercise
keeps the method independent of the pilot's domain.

Experiments outside the milestones include
[evaluating RDF, OWL and SHACL alongside CALM](https://github.com/corachalabs/arch4agents/issues/15),
[a visual comparison](https://github.com/corachalabs/arch4agents/issues/16),
[an optional Gherkin adapter](https://github.com/corachalabs/arch4agents/issues/19)
and [read-only access through the Model Context Protocol (MCP)](https://github.com/corachalabs/arch4agents/issues/17).

## First pilot

The [Kanban4Agents pilot](kanban4agents-pilot.md) will try the method on
an existing behavior and a proposed feature. That gives us a way to check
the specification against real tests and to assess whether a developer
can use it before tests exist.

In a separate [two-card experiment](kanban4agents-experiment.md), we
explored and proved properties of a small model. The planned pilot still
needs to show that a contributor can install the skill and use it to
produce a test specification from public inputs.
