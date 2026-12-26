# Can the reader collect the book at 17:00:00?

A reader scans a valid card at 16:59:59. The book is reserved for them
until 17:00:00. Two seconds after the scan the desk is ready to hand
over the book. Which time should the desk use?

Alice sets pickup policy for every library desk. Bob can design the
scanner. The [approved paragraph in policy v1](../../skills/arch4agents/references/try-it.md#try-it-with-two-inputs)
says the desk checks the library clock **at handover**. An earlier scan
cannot extend the hold. A refusal alone is insufficient if the desk
also changes the loan record.

## Change one fact

Keep the card, reader, reservation and deadline fixed. All times are on
the same library day. Only the time of the handover request changes.

| Reference | Library clock | What to check |
| --- | --- | --- |
| `HOLD-01/before` | 16:59:59 | The desk permits pickup. The policy makes no promise here about the final loan entry. |
| `HOLD-01/after` | 17:00:01 | The desk refuses pickup. Compare the loan record before and after the request. It must be identical. |
| `HOLD-01/equal` | 17:00:00 | Open question for Alice. There is no agreed test result. |

**Proposal for discussion.** Count the displayed deadline as the last
permitted instant. A strict cutoff would also fit policy v1. Neither
interpretation has Alice's approval. The proposal lives in
`metadata.open-question` outside the agreed cases. Bob's draft and
this suggestion cannot amend the rule or grant an exception.

## Trace one case by hand

1. Open [architecture.json](architecture.json) and find `HOLD-01` under
   `controls`. Open the single requirement's `config`. Read `source`,
   `scope`, `owners` and `review-policy`. The node `policy-owner` is Alice.
   The desk applies the rule. The reader observes the decision and a
   tester with access to the loan store can check the record.
2. Follow `cases` → `after`. **Given** describes the reservation and card.
   **When** points to the `request-pickup` interaction and gives the
   handover time. **Then** states both observable results. A test that
   checks only the refusal misses a possible write.
3. Follow `source.path` relative to the model. Compare the expectation
   with the paragraph named in `source.clause` at the
   [approved revision](https://github.com/corachalabs/arch4agents/blob/769da3a76b502c780616cddf9910fb81217347f7/skills/arch4agents/references/try-it.md#try-it-with-two-inputs).
   Only the paragraph headed **Approved by the library, policy v1.**
   supplies the rule. Use the original revision if the checkout changes.
   If you cannot establish that baseline, leave the comparison inconclusive.

## Look up the same case locally

From this directory, the optional [reader](read_case.py) uses only
Python 3.11+ and its standard library. It reads the adjacent model.
It needs no account, AI, catalog, network access or Arch4Agents installation.

```sh
python3 read_case.py
python3 read_case.py HOLD-01/after
```

The first command lists the rule ID and its agreed case keys. The second
returns one case in JSON with the owner, source, scope and review policy.
It reports what the model says. Verify the source separately.

### Check the limits of the reader

- Run `python3 read_case.py HOLD-01/equal`. Expect `Open question`.
  The proposal supplies no agreed result. Try `HOLD-01/missing`
  instead. Expect `Unknown case`.
- In a disposable copy of this directory, duplicate the entire object
  in `HOLD-01.requirements` so that the array holds two definitions.
  Run `python3 read_case.py HOLD-01/after` there. Expect
  `Ambiguous requirements`. The reader must never pick the first match.
- These failures return exit code 1 with a diagnostic on standard error
  and no JSON on standard output. Discard the copy after the check.

For contributors changing the Python example, these optional checks
use [uv](https://docs.astral.sh/uv/) from the repository root.

```sh
uvx ruff@0.17.8 format --target-version py311 --check examples/library-pickup/read_case.py
uvx ruff@0.17.8 check --target-version py311 examples/library-pickup/read_case.py
uvx jscpd@5.4.4 --format python --min-lines 5 --min-tokens 45 --threshold 0 .
```

## What the files establish

The [CALM pattern](pattern.json) requires the participants, their
connections and one inline specification for `HOLD-01`. The
[local requirement schema](pickup.requirement.json) defines the case
fields and requires a loan-record observation for the late case.
The case vocabulary is specific to this example.

These are specifications for a hypothetical desk. A structural check
can detect a missing result. A reviewer still needs to compare the
result with the approved rule, and a product test would have to
observe an actual desk. [#4](https://github.com/corachalabs/arch4agents/issues/4)
covers the reproducible validation and challenge exercise.
