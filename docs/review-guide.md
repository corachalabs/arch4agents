# Review an architecture decision

Use this guide when a design leaves room for two reasonable implementations
that behave differently. All you need is a proposal and someone who can
resolve open questions. You can work in a design document or a pull request.
No AI tool is required. If you use an agent, ask it to propose a case
you might have missed. Check its assumptions against the original decision
before accepting the case.

## Before you start

Ask the project owner which decisions govern this change. Read them
from an approved source independent of the proposal. Record the scope
and revision, including any adopted catalog entries. A project can use
local rules alone. A missing required source leaves the check inconclusive.
For a new design, label undecided rules as proposals.

Try this request with a person or an agent.

> List the rules that apply to this subsystem and the decisions I can
> still make. For each rule, show why it applies and where I can check
> it. Flag anything you could not inspect. Suggest a design within those
> limits. If a rule prevents it, explain the trade-off and propose an
> amendment separately. Leave the approved rules and checks unchanged.

Compare the answer with the approved sources. Try [removing one rule
from the answer](ports-and-adapters.md#try-the-boundary-cases) while
keeping the baseline intact. Can the reviewer still catch the violation?
The [publisher example](architectural-harness.md) works with or without
a catalog.

## 1. Find the decision

In a few sentences, explain what someone wants to do, what could go wrong
and which outcome matters to them. Identify who can settle the policy and
which part of the system must enforce it. Those roles can differ.

Draw the boundary around the smallest interaction that matters. What does
the deciding component actually know at that point? If it needs information
from elsewhere, say where that information comes from and how fresh it must be.

If the proposal cites a principle, ask what it protects, for whom and
under which assumptions. Try [swapping the mechanism](architectural-harness.md#trace-a-principle-to-a-test).
Which observable outcome must stay the same? Check whether the project
requires the mechanism itself before treating it as replaceable.
Keep related suggestions separate from the rules the owner adopted.

## 2. Try to make the rule fail

Describe an ordinary successful outcome. Change just one fact and ask
whether the same outcome should still hold. Pick a question that could
change the design.

| Change one fact | Question for the reviewer |
| --- | --- |
| Move an event across a deadline. | What should happen exactly at the cutoff? |
| Deliver a request twice. | Which effects may repeat and which must happen only once? |
| Remove a permission. | Who can refuse the action and what must remain unchanged? |
| Lose a response after a write. | What can the caller safely conclude or retry? |
| Change the data after a check. | Which version does the decision cover? |
| Remove a rule and its test together. | Can the reviewer still identify the obligation from the approved baseline? |

If two answers still fit, record both and name the person or role who can
choose. Keep the question open until they decide. An agent can propose
alternatives and explain their consequences.

## 3. Write the test specification

A **rule** describes what must hold across scenarios. A **test case**
describes one scenario and its observable result. A **test specification**
collects the agreed rules and their cases. It can exist before any product
code does.

Use Given, When and Then as writing prompts. A Markdown list or table
is enough. The proposed [Gherkin adapter](ports-and-adapters.md#what-if-someone-edits-a-gherkin-scenario)
would let a team exchange scenarios with its existing tools.

For a structural constraint, record the affected elements and the check
that would detect a forbidden relationship. For a behavior, copy this
outline for one decision. Add a case for the normal path and
another for the boundary you chose. Keep each ID stable across the
explanation, model and eventual tests.

```markdown
## <rule ID> · <decision in plain language>

- Purpose — What problem does the rule prevent?
- Source and scope — Which approved revision or catalog entry applies where?
- Status — Is this an existing rule, a proposal or an open question?
- Review policy — Is the finding advisory, required or subject to approval?
- Policy owner — Who can resolve a disagreement?
- Enforcement — Which component decides, and using what information?
- Rule — What must hold whenever these conditions apply?

### <rule ID>/<case key> · <scenario>

- Given <initial state, actor and relevant assumptions>
- When <one event or attempted action at a specific point>
- Then <what an identified observer can check, including what stays unchanged>

### Open questions

- <unsettled choice, consequences and who can resolve it>
```

For a rule that needs a stronger check, record the
[level](formalization.md), assumptions and evidence separately. A proposed
invariant is a claim to check. Keep its origin and the reason it matters
so another reviewer can challenge it.

## 4. Hand it to a test author

Keep proposed policy edits separate from the case the owner approved.
For an exception, verify the rule, scope, approver, reason and expiry
against the project's records. Preserve the underlying finding.

Ask a second reader to describe the setup, action and assertions using
only the specification. Would they reject a valid implementation because
the case assumes a particular internal sequence? Could an incorrect
implementation still pass because the case omits an observable effect?
Revise the rule or the case where the answers differ.

Once the expected outcome is clear, the test author can choose a framework.
Keep the specification, the test that implements it and the result of a
particular run distinguishable. The [proposal](proposal.md) describes how
Arch4Agents would connect those records.
