# From architecture decisions to product tests

**Proposal** · [Public board](https://github.com/orgs/corachalabs/projects/4) · [First pilot](kanban4agents-pilot.md)

Two agents ask to do the same work. A reviewer says "only one may start."
What if the team discovers the overlap after both agents have started?
Changing that one fact exposes a second decision. Someone has to decide
what can safely pause and how to confirm that it did.

Arch4Agents would help a reviewer turn a story like this into a precise
test specification. Later, a maintainer could follow the same decision to
the tests that exercise it and see whether anyone ran them on the revision
under review.

## What we would build

| Task | Result for the reviewer |
| --- | --- |
| Design and explain | A short story, the decision owner, the observable outcome and any open questions. |
| Model | A record of participants, interactions and rules with stable identifiers. |
| Review | A counterexample or a change in timing that exposes a missing decision. |
| Specify tests | Given, When and Then for each agreed case, including what must stay unchanged. |
| Verify | Links from cases to product tests and results for a particular revision. |
| Detect drift | A list of changed expectations, broken links and evidence that needs refreshing. |
| Visualize | An optional view of the same participants and events, with links back to the cases. |

## How the parts fit

Start with one repository and a portable skill. A contributor can review a
proposal locally without an account, a running service or a configured board.
An agent can help explain ambiguity. A person responsible for the decision
resolves it.

The first format is [FINOS CALM](https://calm.finos.org/working-with-calm/how-the-tools-fit/).
Keep the expected behavior in the model's controls. The explanation and
product tests refer to the same rule and case IDs. Reuse the existing CALM
tools for schema validation, patterns and comparison. Defer a general
architecture format until a second use case demonstrates what has to move
between formats.

As the tooling grows, the skill and an independently installable CLI would
share the same case lookup and validation rules. The CLI would provide
repeatable local checks and structured output. An optional MCP adapter could
expose a read-only subset to agent hosts. Keep format readers, test result
importers and CI integrations separate so adopting one does not require the
others.

| Question | Evidence | Limit |
| --- | --- | --- |
| Is the rule clear? | An owner can explain the normal and boundary cases. | A disputed outcome stays open. |
| Does the model meet its constraints? | A valid example passes and a deliberately broken one fails for the expected reason. | A valid model can describe a bad decision. |
| Is there a test? | A stable case ID resolves to a product test. | A link cannot establish that the test ran. |
| Did this revision pass? | A result identifies the test, product revision, specification digest and run. | Missing, stale or conflicting evidence stays visible. |

The distinction follows the [scope of CALM control validation](https://calm.finos.org/tutorials/build-a-calm-architecture/converting-controls/).
Changing a mapped source file can warrant review. Establishing that the
change broke a rule requires further evidence.

## Milestones

The milestones group work by outcome. They do not set release dates or
authorize publishing packages. The [board](https://github.com/orgs/corachalabs/projects/4)
tracks priority, status and blocking issues.

| Milestone | What a contributor can do when it is complete |
| --- | --- |
| [alpha.1](https://github.com/corachalabs/arch4agents/milestone/1) | Install the skill alone, [review Kanban4Agents](kanban4agents-pilot.md) and hand a test author a checked specification. |
| [alpha.2](https://github.com/corachalabs/arch4agents/milestone/2) | Inspect rules, retrieve a case and validate inputs from a terminal, with repeatable JSON output. |
| [alpha.3](https://github.com/corachalabs/arch4agents/milestone/3) | Follow a case to product tests and tell which revision the results verify. |
| [alpha.4](https://github.com/corachalabs/arch4agents/milestone/4) | Review drift in a pull request, reproduce the findings locally and verify the resolution in CI. |

Three experiments remain outside the milestones. Evaluate
[another architecture format](https://github.com/corachalabs/arch4agents/issues/15),
[a visual comparison](https://github.com/corachalabs/arch4agents/issues/16)
and [MCP access](https://github.com/corachalabs/arch4agents/issues/17)
against a concrete need before committing to support them.

## Where responsibility ends

Arch4Agents describes decisions and evaluates evidence.
[Kanban4Agents](https://github.com/corachalabs/kanban4agents) owns work
state. [Q4Agents](https://github.com/corachalabs/q4agents) is the proposed
queue manager for execution. The tools can exchange references without
sharing a database. Reviewing a design grants no permission to change
a board, start a worker or deploy software.
