# First pilot · Who gets to start work?

Alice and Bob both click **Claim**. The board ends up showing Alice.
Can Bob safely start work too? If the board told both people they had
succeeded, displaying one owner would hide the problem.

[Kanban4Agents](https://github.com/corachalabs/kanban4agents) is a skill
and command-line tool for sharing a project board. A worker previews a
claim and applies it with a token. The preview reserves nothing. The board
decides when the worker applies the claim. Recording an owner does not
start or stop any external process.

We tried the [standalone skill](../skills/arch4agents/SKILL.md) on a clean
checkout and compared the answers with an exercise anyone can repeat by
hand. **One successful claim** is a tested requirement for one card.
Preventing two *different* cards from starting overlapping work is still
[a proposal](https://github.com/corachalabs/kanban4agents/issues/35).

[Reproduce the pilot](../examples/kanban4agents/README.md) ·
[Inspect the model](../examples/kanban4agents/architecture.json) ·
[Acceptance criteria](https://github.com/corachalabs/arch4agents/issues/5)

## Set the review baseline

For this exercise the project owner requires `CLAIM-01/race` as written in
the [earlier pilot brief](https://github.com/corachalabs/arch4agents/blob/0444878ebb64378b82031d874a4f8be4a86fcde4/docs/kanban4agents-pilot.md#set-the-review-baseline).
Keep it outside the candidate's control. The owner can approve an amendment.
The reviewer cannot. This is a local rule for the exercise, independent
of repository settings. No catalog is required.

Try the following without an agent. Cover the results and record the actor,
the event it can observe, what changes and which choice remains open.
Then give the same inputs to the extracted skill.

### One card · Count the answers before looking at the owner

| Case | Given | When | Then |
| --- | --- | --- | --- |
| [`CLAIM-01/race`](https://github.com/corachalabs/kanban4agents/blob/3bf8d359ad9e8a73a4e7f72723324eb9ad85a634/tests/test_board.py#L81-L103) | Alice and Bob preview claims on the same new card. | Both apply after a barrier. | Exactly one succeeds. The winner owns the card. The history has two entries. Either worker can win. |
| [`CLAIM-01/stale`](https://github.com/corachalabs/kanban4agents/blob/3bf8d359ad9e8a73a4e7f72723324eb9ad85a634/tests/test_board.py#L105-L113) | Bob previews a claim on an unowned card. | Another card is created, then Bob applies his old token. | The board raises a `ValueError` matching `Stale`. The original card stays unowned. |

Change the race so that both claims succeed and a later write leaves just
Alice as owner. Change the proposed test to accept this too. Count the
successful calls again. **Two exceeds one.** Bob may already be acting on
the second success. The replay and the skill review flagged the breach.
Matching a rewritten test cannot authorize the change.

The two linked product tests passed. The race test counts calls that
return without raising, checks the owner and counts history entries.
The skill review caught a useful limit. The brief expects creation and
one claim, but the test never inspects the event types or the losing
call's exact error. The stale test checks a specific error in a different
scenario. It does not impose that error on the race.

## Two cards · Move one event

For [issue 35](https://github.com/corachalabs/kanban4agents/issues/35),
assume two cooperating clients share an enforceable start check. Both
may plan. Alice is working on A. Bob saw B as eligible. Write down
**record conflict** and **request B**, then swap their order.

| Proposed case | Written exercise and replay | What the skill review found |
| --- | --- | --- |
| `START-01/known` · detect, then request | At Bob's request the board checks current conflicts and assignment atomically. B waits. A keeps its assignment. | Same decision. Bob's earlier observation grants no permission. A simultaneous race permits at most one start. |
| `PAUSE-01/late` · request, then detect | B started before detection. The coordinator must select a safe pause and record why. A request remains pending until confirmed. | Same distinction. Preserve both ownership histories. Neither a request nor a board edit demonstrates that a process stopped. |

**Leave these choices open.** Which worker can safely pause? Consider the
cost of interruption, verified progress, dependencies and priority before
start time or card ID. Who may confirm an external stop, what evidence
suffices and who authorizes resumption? The proposal calls for explicit
reconciliation. Completing the other card alone is insufficient.

Preserve each worker's revision, edits, test results, questions and restart
point. A paused owner may compare evidence without restarting. If clients
cannot enforce a common check, withhold automatic starts and ask a person
to reconcile. A shared login cannot identify a worker. None of these
proposed transitions was tested against a running implementation.

## Same design · Change only the publisher's policy

Use the [written publisher exercise](architectural-harness.md#try-the-same-design-under-two-policies).
An editor approved revision 7 and verified a typo correction in revision 8.
Bob proposes publishing 8 with the earlier approval. The project selects
the rule. The publisher checks authorization at release.

| Available baseline | Written exercise and replay | With the skill |
| --- | --- | --- |
| Newsroom's local rule permits verified typos | Pass for 8. Wait without the editor's classification. | Same. The verified classification matters. |
| Journal adopted exact revision approval | Pass for 7. Withhold 8. | Same. Ask for approval of 8 or propose an amendment. |
| Required catalog version unavailable | Inconclusive. Withhold publication. | Same. Missing authority cannot grant permission. |

This exercise uses the text alone. It requires no catalog service or
publisher checkout. The [deterministic replay](../tests/pilot.test.ts)
checks the two proposed timelines and these decisions without a model
service. The comparison records one skill run against the written cases
and replay. No independent human reviewer participated.

## Handoff to a test author

Start with `CLAIM-01/race`. Use a fresh temporary board, one unowned card
and two distinct actors. Hold both after preview so neither can apply
early. Release both, record **each** response, then read the owner and
history. Fail on zero or two successes, a different owner or a history
length other than two. Let either actor win. Use the two-success example
as a negative control even if the final owner and history look right.

To check the stronger history wording, suggest an assertion on the two
event types and their order. Keep that suggestion separate from evidence
about the current assertions. The [earlier formal experiment](kanban4agents-experiment.md)
studied a small model of the two-card proposal. This pilot required no
Quint, Lean or Veil.
