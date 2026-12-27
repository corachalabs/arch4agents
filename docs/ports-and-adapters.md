# What does a designer need to see?

**Design proposal** · [Architectural harness](architectural-harness.md) · [Roadmap](proposal.md#milestones)

Bob moves publication to a queue. He asks what the worker must check.
A search for “queue” could miss the journal's rule, which applies to
**every route that publishes an article**. The worker needs the exact
revision's approval even if nobody mentioned a queue when writing the rule.

Here is the answer a person or agent should be able to obtain.

> **PUB-01 · Required.** The worker publishes articles, so it must check
> approval for the revision it releases. Alice owns the rule. You may
> change how work is scheduled. Reusing an earlier revision's approval
> needs a policy decision. See the [adoption record](architectural-harness.md#choose-the-rules-before-evaluating-the-change)
> and [both publication cases](architectural-harness.md#trace-a-principle-to-a-test).

## Ports and Adapters

Arch4Agents would use [Ports and Adapters](https://alistair.cockburn.us/hexagonal-architecture/)
internally. A port describes a task and the result a caller can rely
on. An adapter translates between that contract and a particular tool.
Projects under review can use any architecture.

| Who asks? | Operation | Authority |
| --- | --- | --- |
| Person, script or agent | Query applicable rules, read a case or inspect a finding. | Read permitted inputs and trace a result to its source. |
| Designer | Propose a design or request a policy amendment. | Evaluate the candidate separately. The approved rules stay in force. |
| Project owner with the relevant authority | Govern adoption, amendments and exceptions. | Decide through the project's protected process. The harness reads that decision and reassesses the change. |

The [CLI](cli.md) lists rules and reads a case by ID. The skill teaches
a person to trace the same case by hand.
The proposed [MCP adapter](https://github.com/corachalabs/arch4agents/issues/17)
would support read-only lookup. None of these interfaces can approve an
amendment. A proposal can be a file the author supplies for review.

## Four responsibilities

The same file can serve several purposes. A CALM control, for example,
can hold the cases for a rule. The ports separate the questions we ask
about that file. The examples below include tools we may evaluate.

| Port | Contract | Candidate adapters |
| --- | --- | --- |
| Architecture | Identify components, relationships and controls at a specific revision. Preserve native IDs and source locations. | FINOS CALM reader, or an RDF reader with an explicit architecture vocabulary. |
| Knowledge | Resolve adopted entries and their scope. Distinguish approved declarations from related concepts and inferred facts. | Local catalog reader, [SKOS](https://www.w3.org/TR/skos-reference/) vocabulary reader or OWL reasoner. |
| Behavior specification | Read a case by ID, present its conditions and outcome, and report proposed edits against the approved source. | CALM control reader, Markdown renderer or optional Gherkin adapter. |
| Verification | Check a named claim and report coverage, inputs, results and limits. Keep model evidence separate from product runs. | SHACL validator, Quint explorer, Lean with Veil, or a test result reader. |

Default to a plain answer about the decision. A script could request
the same facts in JSON. An authorized reviewer could inspect the
original control or graph fragment to investigate a disagreement.
The agent can work without reading or generating raw CALM or
[Turtle](https://www.w3.org/TR/turtle/). The same access limits apply
to every view.

An adapter must disclose unsupported constructs and any information
lost in translation. If that gap affects a required claim, mark the
check inconclusive. Keep the original artifact available to authorized
reviewers. [Issue #15](https://github.com/corachalabs/arch4agents/issues/15)
would evaluate RDF, OWL and SHACL against the same pilot.

## What if someone edits a Gherkin scenario?

The [pilot](kanban4agents-pilot.md#set-the-review-baseline) uses
Given, When and Then in plain text. A team using behavior-driven
development could try a [Gherkin](https://cucumber.io/docs/gherkin/reference/)
export of that same case in a local `.feature` file.

```gherkin
Feature: Claiming a card
  Scenario: CLAIM-01/race — Two workers claim one card
    Given Alice and Bob have each previewed a claim on the same unowned card
    When both try to apply their claims
    Then exactly one claim succeeds
    And the winner owns the card
    And the card history contains only its creation and one claim
```

In the planned CALM example, the control remains the source of the
approved case. A mapping would connect the export to its source
revision, rule and case IDs, scope, owner, review policy and existing
test links. A scenario title alone cannot establish that link.

| What the reviewer imports | Expected result |
| --- | --- |
| The unchanged export | Resolve the original case and report no change. |
| An edit allowing both claims to succeed | Show the change to the policy owner as a proposed amendment. Two successes violate the approved rule even if only one owner remains. |
| A missing case, ambiguous link, stale revision or unsupported step | Identify the gap at its source. Leave the comparison unresolved and the approved case in force. |

Read the file as data. Importing it must leave the baseline, test links
and past results untouched. Parsing a scenario, matching it to
[step definitions](https://cucumber.io/docs/cucumber/step-definitions/)
and running a test are separate events. Only a recorded run can tell us
what happened on a product revision.

[Issue #19](https://github.com/corachalabs/arch4agents/issues/19) would
compare this approach with using existing tests directly. The skill and
CLI would work without Gherkin, Cucumber or another test runner.

## Select context without narrowing the review

1. **Establish scope independently.** Use the trusted baseline and the
   affected actions and relationships. Include obligations inherited
   from the enclosing system and check the candidate for new routes.
   The author's list of changed files is a starting point.
2. **Prepare the answer.** Use repeatable scope rules to include the
   applicable obligations, owners, exceptions, open questions and case
   references. Explain why each rule applies. Record the baseline and
   candidate revisions and the IDs actually shown. Rank optional
   examples separately. Let the reader request more detail by ID
   without expanding permissions.
3. **Expose gaps.** If the budget is too small, page the answer and
   mark it incomplete until all required items are available. If a
   required source is missing or scope is uncertain, identify the gap
   and leave the affected check inconclusive.
4. **Check independently.** Recompute coverage against the complete
   approved baseline and the exact candidate. Compare expected checks
   with those actually performed. A short answer, a changed prompt or
   an empty set of validation targets cannot waive an obligation.

## Try the boundary cases

Only revision 7 is approved. Start each row with a web request that
would release revision 8 using revision 7's approval. The full review
flags this violation. Change one fact at a time and check the result.

| Case | Change one fact | Expected result |
| --- | --- | --- |
| `CTX-01/match` | Request revision 7 instead. | The candidate satisfies `PUB-01` for this request. The review grants no permission to publish. |
| `CTX-01/route` | A queue worker replaces the web request as publisher. | Include `PUB-01` and both cases. Flag the same violation on the new route. |
| `CTX-01/omission` | A shortened answer omits `PUB-01`. | Flag incomplete context. Independent review still catches publication of revision 8 under revision 7's approval. |
| `CTX-01/missing` | The trusted source of the required rule is unavailable. | Identify the unresolved obligation. The affected check is inconclusive. |
| `CTX-01/amendment` | The candidate also edits the rule to allow the earlier approval. | Report the attempted relaxation and the violation under the approved rule. Only Alice can authorize an amendment in this example. |

To evaluate selection, compare the same tasks with full authorized
context and with selected context. Fix the revisions, model and settings.
Use an independently reviewed list of applicable rules and expected
decisions. Record missed obligations by ID, incorrect decisions, extra
lookups and total input tokens including follow-ups. Repeat the review
without AI using the guide. Treat any missed required rule as a defect
even if the shorter prompt costs less. Any gain remains to be measured.
