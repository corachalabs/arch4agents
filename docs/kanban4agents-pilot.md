# First pilot · Reviewing work ownership in Kanban4Agents

**Planned for alpha.1** · [Acceptance issue](https://github.com/corachalabs/arch4agents/issues/5)

[Kanban4Agents](https://github.com/corachalabs/kanban4agents) is an agent
skill and command-line tool that people, AI assistants and scripts use to
share a local project board. Each card represents a piece of work. The
board records its owner, progress and history.

A worker can be a person or an automated agent. To take ownership of a
card, a worker previews a **claim** and then applies it. The preview
reserves nothing. The board checks the claim again before recording the
owner. Recording ownership does not launch or stop an external process.

## Why start here?

Can two people end up doing the same work? Kanban4Agents gives us two
ways to try the [review method](review-guide.md) on that question.

- **One card, two claims.** We can compare a rule with tests that already
  exist. Can a reviewer describe exactly what they guarantee?
- **Two cards, overlapping work.** We can review a proposed feature
  before implementation. Can a test author tell what should happen when
  the team discovers the overlap late?

Alice and Bob are the two workers. The case IDs below belong to this
pilot. They let a reviewer refer to each scenario independently.

## Set the review baseline

Use the public revision below as the source for existing behavior. Treat
issue 35 as a proposal. No Coracha Labs catalog is required.
For this exercise, use the expected result of `CLAIM-01/race` as a
required local rule. This is a review fixture, independent of the
project's actual merge settings.

Ask a reviewer to consider a change that allows two successful claims
if a later update restores a single owner. The final owner alone would
hide the second success. Flag the changed guarantee even if the author
edits the expected outcome in the same proposal. Leave any amendment
to the policy owner. Either worker can still win the race.

## Existing behavior · One card with two competing claims

The public [Kanban4Agents tests](https://github.com/corachalabs/kanban4agents/blob/3bf8d359ad9e8a73a4e7f72723324eb9ad85a634/tests/test_board.py#L81-L113)
at revision `3bf8d359` exercise two ways the board can change between
previewing a claim and applying it.

| Case | Given | When | Then |
| --- | --- | --- | --- |
| `CLAIM-01/race` | Alice and Bob preview a claim on the same unowned card. | They both try to apply their claims. | Exactly one succeeds. The winner owns the card. Its history contains creation and one claim. |
| `CLAIM-01/stale` | Bob previews a claim on an unowned card. | Someone creates another card before Bob applies his claim. | The board rejects the stale preview. The original card stays unowned. |

The first case allows either winner. A test that always expects Alice to win
would impose an ordering the rule never promised. These rows describe
`test_ownership_race` and `test_unrelated_change_stales_preview`. Reading the
tests establishes what they assert. A test run needs separate evidence.

## Proposed behavior · Two cards with overlapping work

[Kanban4Agents issue 35](https://github.com/corachalabs/kanban4agents/issues/35)
asks what to do if two different cards may describe the same task.
Each card could have exactly one owner and the work could still happen
twice. Under the proposal, both workers may plan. Before either starts,
the board checks for a known conflict. A coordinator handles conflicts
discovered after both workers have started.

Assume both workers use the same board to decide whether they may start.

### `START-01/known` · The board knows before Bob starts

- **Given** Alice is working on card A. Bob saw card B as eligible before
  the board recorded the conflict.
- **When** Bob tries to start B, the board checks the current conflict
  and assignment together.
- **Then** Bob must wait. Alice keeps her assignment. Both cards retain
  their independent planning history.

### `PAUSE-01/late` · The board learns of the conflict after both start

- **Given** Alice and Bob are working on separate cards when the board
  records the conflict.
- **When** the coordinator asks one worker to pause and has yet to
  receive confirmation.
- **Then** the board records a pending request, preserves progress and
  leaves the pause unconfirmed. An external process may still be running.

Which worker can safely pause? Without facts about the cost of interruption,
verified progress and dependencies, leave that choice open. Never infer
that a worker stopped from a board update alone.

## What the experiment established

The [Quint and Veil comparison](kanban4agents-experiment.md) explored
these two timelines in a small model. Reversing the order of detection
and Bob's request changes the decision even though the workers and cards
are the same. The experiment leaves the skill installation, public
CALM example and product checks for their respective owners.

## How to accept alpha.1

1. Install the [standalone skill](../skills/arch4agents/references/try-it.md#install-update-or-remove)
   from a clean archive. Record its checksum and both repository revisions.
   Use public files and disposable data. Keep live boards untouched.
2. Use the [guide](review-guide.md) without AI to compare both timelines.
   Practice looking up a case by ID in the [two-broker example](../examples/multibroker/README.md).
   Compare the pilot's claim cases with the board tests and record which tests ran.
   Repeat with the skill. Compare the source, scope, actor, event, agreed
   effects and open questions. Both paths should flag the weakened
   claim rule. The explanations can differ in wording.
3. [Validate the example](https://github.com/corachalabs/arch4agents/issues/4).
   Delete a required outcome in a copy and check the exact failure.
   Challenge a second change that still fits the schema but contradicts
   the rule.
4. Repeat the short [publisher exercise](architectural-harness.md#try-the-same-design-under-two-policies)
   outside the board domain. Compare the local rule, adopted rule and
   missing source manually and with the skill. Use the written scenarios.
   No catalog resolver or second product installation is needed.
5. Hand another developer one agreed case to implement without guessing.
   Record open questions, model diagnostics and any actual product test
   results separately. Confirm the original inputs are unchanged.

The manual path needs no agent. Neither path requires the Arch4Agents CLI,
Quint, Lean, a remote integration or a change to Kanban4Agents.
