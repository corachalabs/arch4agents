# One purchase, two brokers

A customer authorizes the platform to buy **one AAPL share for at most
USD 200** through either of two independent brokers. The platform sends
the order to Broker A. Two seconds pass without a reply. Can it try
Broker B?

**Bob's proposal** is to switch automatically after two seconds to avoid
missing the purchase. Here is a fictional run of that design. The reviewer
can see both brokers' records. The platform sees only its own messages.

| Time | What happens |
| --- | --- |
| 10:00:00.000 | The customer authorizes one share. |
| 10:00:00.100 | The platform sends the order to A. |
| 10:00:00.300 | A buys one share for USD 199. |
| 10:00:00.400 | A's confirmation is lost. |
| 10:00:02.100 | The platform times out. |
| 10:00:02.200 | The platform sends a replacement to B. |
| 10:00:02.500 | B buys one share for USD 200. |

Each broker executed its order just once. The customer got **two shares
for USD 399**. Even if each broker recognizes retries of its own orders,
B has no way to know what A did.

## What must the platform know before it retries?

Alice owns [purchase policy v1](policy-v1.md#order-01). Under `ORDER-01`,
all attempts spend the **same authorization**. The first order might never
have arrived, might still be waiting or might already have filled. The
platform cannot distinguish those histories from silence alone.

Before the first send, the platform reserves the share in a durable
journal. While A's answer is unknown, it keeps the reservation and checks
the original order with A. A confirmed purchase moves that share from
reserved to confirmed. A definitive rejection with no fills frees it.

> For each instruction, confirmed shares + reserved shares ≤ authorized
> shares. Reservations cover orders that could still execute and purchases
> the broker may have made without our knowledge.

This is an upper bound. The customer might buy nothing. Waiting can cost
the opportunity, but a timeout cannot authorize a second purchase.

## Change one fact

Compare `ORDER-01/rejected` and `ORDER-01/timeout`. The same one-share
order went to A and the original terms remain valid. Only the evidence
available to the platform changes.

| Case | What to look for |
| --- | --- |
| `ORDER-01/success` | A confirms the purchase. Check the fill count and both brokers' order logs. |
| `ORDER-01/rejected` | A definitively rejects the order without a fill. Can the platform now try B? |
| `ORDER-01/timeout` | A is silent for two seconds. Does the platform check the first order or place another? |
| `ORDER-01/late-confirmation` | A reports the purchase after the timeout. Check that the same share changes state once. |
| `ORDER-01/restart` | Restart while A's answer is unknown. Inspect the recovered reservation and outgoing requests. |
| `ORDER-01/concurrent-retry` | After a final rejection, two workers try to claim the free share. Count new orders across both workers. |

**Open question for Alice.** After an hour of silence, who should be
notified? The suggestion to alert the customer and involve an operator
is recorded as `ORDER-01/prolonged-outage` in `metadata.open-question`.
It has no agreed outcome. The purchase limit still applies.

## Trace one case by hand

1. In [architecture.json](architecture.json), find `ORDER-01` under
   `controls`. Open the single requirement's `config`. Check `source`,
   `scope`, `owners` and `review-policy`. The node `policy-owner` is Alice.
   Bob can propose a design. Only Alice can change the rule.
2. Follow `cases` → `timeout`. **Given** describes the attempt at A.
   **When** records the two seconds of silence. **Then** tells a tester
   what to check in the journal and the traffic to both brokers.
   Zero confirmed shares means the platform has no confirmation yet.
   The share remains reserved. Look for a status check at A and **no
   new order at either broker**. A true `reconcile-a` requires that
   check. A false value leaves further checks optional.
3. Compare `rejected`. The field `max-new-orders` limits new submissions
   across all workers until new evidence changes the decision. One
   permits a single replacement on the original terms. It never
   requires a purchase. Even if two workers see the same free share,
   only one can claim it and send the order.
4. Follow `source.path` relative to the model. Compare `source.clause`
   with [the pinned policy at source.revision](https://github.com/corachalabs/arch4agents/blob/c2bef184a957099d42600b8315d9a543a799413b/examples/multibroker/policy-v1.md#order-01).
   If you cannot establish that baseline, leave the comparison inconclusive.

## Look up the same case locally

From this directory, the optional [reader](read_case.py) uses only
Python 3.11+ and its standard library. It reads the adjacent model.
It needs no account, AI, catalog, network access or Arch4Agents installation.

```sh
python3 read_case.py
python3 read_case.py ORDER-01/timeout
```

The first command lists the rule ID and its agreed case keys. The second
returns one case in JSON with the owner, source, scope and review policy.
It reports what the model says. Verify the source separately.

### Check the limits of the reader

- Run `python3 read_case.py ORDER-01/prolonged-outage`. Expect `Open question`.
  The proposal supplies no agreed result. Try `ORDER-01/missing`
  instead. Expect `Unknown case`.
- In a disposable copy of this directory, duplicate the entire object
  in `ORDER-01.requirements` so that the array holds two definitions.
  Run `python3 read_case.py ORDER-01/timeout` there. Expect
  `Ambiguous requirements`. The reader must never pick the first match.
- These failures return exit code 1 with a diagnostic on standard error
  and no JSON on standard output. Discard the copy after the check.

For contributors changing the Python example, these optional checks
use [uv](https://docs.astral.sh/uv/) from the repository root.

```sh
uvx ruff@0.17.8 format --target-version py311 --check examples/multibroker/read_case.py
uvx ruff@0.17.8 check --target-version py311 examples/multibroker/read_case.py
uvx jscpd@5.4.4 --format python --min-lines 5 --min-tokens 45 --threshold 0 .
```

## What the files establish

The [CALM pattern](pattern.json) requires the participants, connections
and one inline specification for `ORDER-01`. The [local requirement
schema](order.requirement.json) defines the case fields. The expected
outcomes live in the CALM control.

A structurally valid result can still violate the policy. For example,
allowing one new order on timeout would reproduce Bob's mistake. A
product test could withhold A's confirmation after a simulated fill,
advance the clock and check both brokers' logs for a second submission.
The reader runs no trading software. [Run the CALM check and challenge
the decision](../../docs/check-calm.md) using the same inputs as GitHub
Actions, or [adapt the checks to your project](../../docs/check-calm.md#use-your-own-model).
