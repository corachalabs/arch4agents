# Purchase policy v1

This fictional policy is the approved source for the example. Alice owns
the policy. Only she may approve a change or an exception. A design
proposal has no effect on the current rule.

## ORDER-01

A customer authorizes one purchase across both brokers. The platform may
buy fewer shares than requested, but it must never buy more or exceed the
limit price per share. This applies to every attempt for that instruction,
including retries by different workers and recovery after a restart.

Count confirmed purchases and reserve the full quantity that could still
be filled or might already have been filled without confirmation. Before
sending an order, claim its quantity exclusively against the remaining
authorization. Keep that claim across restarts. A timeout alone releases
nothing. Check the original attempt with the broker.

Count each fill once against the instruction. A definitive rejection with
no fills releases the claim. After a cancellation, release only the
unfilled quantity once the broker confirms the final totals and that no
further fills are possible. A new attempt may use the remaining quantity
only while the original authorization is valid and on its original terms.
