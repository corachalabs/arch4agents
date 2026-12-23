# From architecture decisions to product tests

**Proposal** · [Public board](https://github.com/orgs/corachalabs/projects/4)

An architecture diagram can show which components communicate while leaving
the outcome of an interaction open to interpretation. A developer writing
a test then has to fill in the gap. If that choice lives only in the test,
the next reviewer may never know it was a design decision.

Arch4Agents would help teams answer two questions at different points
in the life of a system.

1. **Before implementation**, can another person derive the expected
   behavior from the design without making a policy decision?
2. **When the system changes**, which expectations are affected and what
   evidence do we have for the revision under review?

## What a team would keep

Start with an existing proposal, a design document or a description of a
change. The [review guide](review-guide.md) works before any code exists.
The first milestone would produce two things that a team can review together.

- **A short explanation** of the problem, who decides, what must hold and
  which questions still need a human decision.
- **A test specification** with stable rule IDs and cases that state the
  initial conditions, triggering event and observable outcome. Each rule
  should have a normal case and a boundary case.

The explanation gives the rationale. The specification holds the agreed
outcomes. A reviewer can follow an ID from one to the other without
maintaining a second copy of every case.

## How the tools would fit together

The first deliverable is a standalone skill for drafting, explaining and
challenging decisions. A team could use it in a local checkout without
an Arch4Agents account or hosted service. The skill would flag conflicting
interpretations for the policy owner to resolve.

The first modeling format is the Common Architecture Language Model
([FINOS CALM](https://calm.finos.org/working-with-calm/how-the-tools-fit/)).
CALM describes the participants and their relationships. We would store
each rule and its cases in the model's controls, where a schema can check
the required fields. The review method itself works independently of CALM.

Further milestones would add three capabilities in the same repository.

| Component | Input | Result |
| --- | --- | --- |
| Command-line interface (CLI) | Local model and an optional case ID | The requested cases or validation diagnostics in readable text or JSON. |
| Test result importer | Case-to-test links and results from a project's test runner | A report of what ran, what failed and which cases still lack evidence. |
| Change review in continuous integration (CI) | Two revisions and their available evidence | A list of affected rules, broken test links and results that need refreshing. |

The skill and CLI would share the same case lookup and validation rules.
Format readers, test result importers and CI integrations would be
independent. A project could keep its existing test framework and adopt
only the parts it needs.

## What counts as evidence?

A rule can have several cases. A case can require several product tests,
and one test may cover more than one case. A report should let the reader
follow these links in either direction and inspect the underlying results.

| Question | Evidence | Limit |
| --- | --- | --- |
| Is the rule clear? | An owner can explain the normal and boundary cases. | A disputed outcome stays open. |
| Does the model meet its constraints? | A valid example passes and a deliberately broken one fails for the expected reason. | A valid model can describe a bad decision. |
| Is there a test? | A stable case ID resolves to a product test. | A link cannot establish that the test ran. |
| Did this revision pass? | A result identifies the test, product revision, specification digest and run. | Missing, stale or conflicting evidence stays visible. |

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
| [alpha.1](https://github.com/corachalabs/arch4agents/milestone/1) | Install the skill alone, review a real design and hand a test author a checked specification. |
| [alpha.2](https://github.com/corachalabs/arch4agents/milestone/2) | Inspect rules, retrieve a case and validate inputs from a terminal, with repeatable JSON output. |
| [alpha.3](https://github.com/corachalabs/arch4agents/milestone/3) | Follow a case to product tests and tell which revision the results verify. |
| [alpha.4](https://github.com/corachalabs/arch4agents/milestone/4) | Review drift in a pull request, reproduce the findings locally and verify the resolution in CI. |

Three experiments remain outside the milestones. Evaluate
[another architecture format](https://github.com/corachalabs/arch4agents/issues/15),
[a visual comparison](https://github.com/corachalabs/arch4agents/issues/16)
and [read-only access through the Model Context Protocol (MCP)](https://github.com/corachalabs/arch4agents/issues/17)
against a concrete need before committing to support them.

## First pilot

The [Kanban4Agents pilot](kanban4agents-pilot.md) will try the method on
an existing behavior and a proposed feature. That gives us a way to check
the specification against real tests and to assess whether a developer
can use it before tests exist.
