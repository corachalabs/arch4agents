# Review an architecture decision

Use this guide when a design leaves room for two reasonable implementations
that behave differently. All you need is a proposal and someone who can
resolve open questions. You can work in a design document or a pull request.
No AI tool is required. If you use an agent, ask it to propose a case
you might have missed. Check its assumptions against the original decision
before accepting the case.

## 1. Find the decision

In a few sentences, explain what someone wants to do, what could go wrong
and which outcome matters to them. Identify who can settle the policy and
which part of the system must enforce it. Those roles can differ.

Draw the boundary around the smallest interaction that matters. What does
the deciding component actually know at that point? If it needs information
from elsewhere, say where that information comes from and how fresh it must be.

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

If two answers still fit, record both and name the person or role who can
choose. Keep the question open until they decide. An agent can propose
alternatives and explain their consequences.

## 3. Write the test specification

A **rule** describes what must hold across scenarios. A **test case**
describes one scenario and its observable result. A **test specification**
collects the agreed rules and their cases. It can exist before any product
code does.

Copy this outline for one decision. Add a case for the normal path and
another for the boundary you chose. Keep each ID stable across the
explanation, model and eventual tests.

```markdown
## <rule ID> · <decision in plain language>

- Purpose — What problem does the rule prevent?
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

Ask a second reader to describe the setup, action and assertions using
only the specification. Would they reject a valid implementation because
the case assumes a particular internal sequence? Could an incorrect
implementation still pass because the case omits an observable effect?
Revise the rule or the case where the answers differ.

Once the expected outcome is clear, the test author can choose a framework.
Keep the specification, the test that implements it and the result of a
particular run distinguishable. The [proposal](proposal.md) describes how
Arch4Agents would connect those records.
