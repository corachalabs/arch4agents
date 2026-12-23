# Can Bob start work?

**Proposed alpha.1 pilot** · [Acceptance issue](https://github.com/corachalabs/arch4agents/issues/5)

Alice and Bob read the same board. Alice starts work. Bob still has an
earlier view that says the work is available. Can he rely on it?

The answer depends on whether the two people are looking at one card or
two. This pilot asks a reviewer to explain the difference and give a test
author enough detail to check it. The case IDs below are local to this
example.

## One card with two competing claims

The public [Kanban4Agents tests](https://github.com/corachalabs/kanban4agents/blob/3bf8d359ad9e8a73a4e7f72723324eb9ad85a634/tests/test_board.py#L81-L113)
describe two behaviors at revision `3bf8d359`. The board decides whether
to commit a claim. A client seeing an available card cannot reserve it by
previewing a change.

| Case | Given | When | Then |
| --- | --- | --- | --- |
| `CLAIM-01/race` | Alice and Bob preview a claim on the same unowned card. | They both try to commit. | Exactly one succeeds. The winner owns the card. Its history contains creation and one claim. |
| `CLAIM-01/stale` | Bob previews a claim on an unowned card. | Someone creates another card before he commits. | The board rejects the stale preview. The original card stays unowned. |

The first case allows either winner. A test that always expects Alice to win
would impose an ordering the rule never promised. These rows describe
`test_ownership_race` and `test_unrelated_change_stales_preview`. Reading the
tests establishes what they assert. A test run needs separate evidence.

## Two cards with overlapping work

[Kanban4Agents issue 35](https://github.com/corachalabs/kanban4agents/issues/35)
proposes a rule for suspected duplicates. Both people may plan. The
decision to start depends on when the board learns about the conflict.
Assume both clients use the same enforceable execution check.

### `START-01/known` · The board knows before Bob starts

- **Given** Alice is working on card A. Bob saw card B as eligible before
  the board recorded the conflict.
- **When** Bob tries to start B, the board checks the current conflict
  and assignment together.
- **Then** Bob must wait. Alice keeps her assignment. Both cards retain
  their independent planning history.

### `PAUSE-01/late` · Change only the time of detection

- **Given** Alice and Bob both started before the board learned of the
  conflict.
- **When** the coordinator requests a pause from one worker, but the
  worker has yet to confirm it.
- **Then** the board records a pending request, preserves progress and
  leaves the pause unconfirmed. An external process may still be running.

Which worker can safely pause? Without facts about the cost of interruption,
verified progress and dependencies, leave that choice open. Never infer
that a worker stopped from a board update alone.

The two-card cases are a design review. They make no claim about support
in the current product. The pilot can proceed while issue 35 remains open.

## How to accept alpha.1

1. Install the [standalone skill](https://github.com/corachalabs/arch4agents/issues/2)
   from a clean archive. Record its checksum and both repository revisions.
   Use public files and disposable data. Keep live boards untouched.
2. Ask the skill to explain both timelines. Retrieve a case by its stable
   ID from the [local CALM example](https://github.com/corachalabs/arch4agents/issues/3).
   Confirm the actor, event and expected effects match the story.
3. [Validate the example](https://github.com/corachalabs/arch4agents/issues/4).
   Delete a required outcome in a copy and check the exact failure.
   Challenge a second change that still fits the schema but contradicts
   the rule.
4. Hand another developer one agreed case to implement without guessing.
   Record open questions, model diagnostics and any actual product test
   results separately. Confirm the original inputs are unchanged.

No separate Arch4Agents CLI, remote integration or change to Kanban4Agents
is needed for this review.
