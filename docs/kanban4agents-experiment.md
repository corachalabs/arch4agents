# Two cards, one decision

**Proof of concept** · [First pilot](kanban4agents-pilot.md) · [Levels of formalization](formalization.md)

Alice and Bob each see a different card as available. Alice starts work.
The board discovers the two cards may describe the same task. Should Bob
still be allowed to start?

The decision turns on **when the board learned of the conflict**.
We modeled a subset of [Kanban4Agents #35](https://github.com/corachalabs/kanban4agents/issues/35)
and changed the order of two events.

| First three events | Fourth | Fifth | Required result |
| --- | --- | --- | --- |
| Alice checks, Bob checks, Alice starts | Board detects conflict | Bob requests a start | Refuse Bob. Keep Alice active. Both may plan. |
| Alice checks, Bob checks, Alice starts | Bob starts | Board detects conflict | Preserve both assignments. Request a safe pause or escalate. |

The first row exercises `START-01/known`. The second exercises
`PAUSE-01/late`. A blanket ban on observing two active workers rejects
the second row, even though both starts were valid. A counterexample
can expose a mistake in the requirement itself.

## What we checked

We modeled the protocol separately in Quint and in Lean using Veil.
Each model has two workers, two cards, 14 Boolean fields and 15 actions.
An availability check reserves nothing. In the late case, either Bob can
safely pause or neither worker can. This choice keeps interruption policy
outside the experiment.

We checked four properties.

1. If both workers are active and the conflict is known, a pause request
   or escalation must be on record. Only late detection creates either marker.
2. The shared execution guard must be present while anyone is active. We
   modeled loss of the guard before either worker starts.
3. Reporting Bob paused requires a saved checkpoint, confirmation from
   Bob and an inactive assignment. A receipt or timeout is insufficient.
4. After Alice finishes, Bob can resume only after explicit reconciliation.

## L3 · Finding failures

| Check | Correct model | Negative controls caught | Median wall time |
| --- | --- | ---: | ---: |
| Quint simulator, TypeScript | 1,000 traces of 20 steps | 6/6 | 0.783 s |
| Quint through TLC | 64 reachable states | 6/6 | 3.523 s |
| Native Veil, interpreted | 64 reachable states | 6/6 | 6.565 s |

Five controls each introduced one defect. The sixth changed the rule
alone. Both exhaustive checkers found the same shortest sequence for
each control. An independent Python enumeration reproduced all 18 traces,
including the simulator's longer examples.

| Change | Shortest sequence, in steps |
| --- | ---: |
| Accept Bob's stale read | 5 |
| Ignore loss of the guard | 3 |
| Treat a connector receipt as a confirmed pause | 6 |
| Resume before reconciliation | 9 |
| Skip escalation when neither worker can pause | 5 |
| Reject every known overlap, including late detection | 5 |

## L4 · What made the proof work

Automatic proof search reached our 360-second limit on both full models.
That left the result open. With AI assistance we proposed five additional
facts, called **auxiliary invariants**.

| Recorded condition | What else must be true? |
| --- | --- |
| A pending request | Both workers are active, the conflict is known and Bob has yet to confirm. |
| Alice has finished | Alice is inactive, has no unused eligibility check and Bob has confirmed. |
| Bob has confirmed | His checkpoint exists, the conflict is known and he has no unused eligibility check. |
| Alice has an unused eligibility check | Alice is inactive. |
| Bob has an unused eligibility check | Bob is inactive. |

Why does an unused check matter? Imagine Bob has confirmed his pause
but still has an unused eligibility check. Once Alice finishes, he could
use it to bypass reconciliation. The four original properties alone
allow us to imagine that state. The third supporting fact rules it out.

These are facts about this particular protocol. For example, Alice
finishes only on the recovery path modeled here. Lean checked all five
facts **and** the four original properties. We kept the initial state
and every action unchanged.

| Proof attempt | Result | Wall time |
| --- | --- | ---: |
| Full model without supporting facts, both routes | Inconclusive | 360 s budget each |
| Quint through Veil with five supporting facts | Certified | 41.194 s |
| Native Veil with the same five facts | Certified | 51.020 s |
| Native replay with SMT proof reconstruction enabled | Certified | 49.913 s |
| Admission alone through Quint and Veil | Certified | 7.474 s |
| Same smaller model with Bob's recheck removed | Certified counterexample | 6.936 s |

Lean's kernel checked both full proofs using only `propext`,
`Classical.choice` and `Quot.sound`. The first certified native run warned about
auxiliary declarations. The final replay disabled trust in the solver
and completed without warnings. The isolated admission model combines
Alice's check and start, so its counterexample takes four steps.

## What to take forward

Keep one Quint source where possible. A team could explore it with TLC
and request a Lean proof through Veil for a critical property. The
experiment also shows where a skill could help. It can suggest facts to
prove while the verifier checks them independently. We did not test
automatic generation from CALM or compare AI providers.

The two models agreed on the checks above. This comparison did not
prove that their definitions are equivalent. Each proof covers every
reachable state of its own two-card model. It leaves
eventual progress, external workers, real transactions, identity, handoffs
and preservation of files to separate tests. The experiment did not run
Kanban4Agents or satisfy the [alpha.1 acceptance issue](https://github.com/corachalabs/arch4agents/issues/5).

### Measurement notes

We used Quint 0.35.1, Apalache 0.62.4 for translation to TLC, Lean 4.35.0
and [Veil at `5744772`](https://github.com/verse-lab/veil/tree/57447722e7f25f06c75cff8735d10d41697afc14)
on macOS arm64. L3 medians cover three invocations including startup.
The simulator reused seed 35. L4 figures are individual runs. TLC ran
during dependency compilation. Treat the timings as local observations.
Initial Lean and Veil setup took about 17½ minutes and occupied about 4.7 GiB.

The base models used 67 code lines in Quint and 109 in Lean. Counting
whole files with `o200k_base` gave 855 and 654 tokens respectively.
These measure source size. Authoring time, AI usage and long-term
maintenance cost remain unmeasured. This report summarizes a local run.
It does not include an executable integration or a benchmark suite.
