# Designing within an approved architecture

**Design proposal** · [Review guide](review-guide.md) · [Roadmap](proposal.md#milestones)

A publisher wants typo fixes to reach readers faster. Alice owns the
publication policy. Bob is designing the change. He can choose how to
store revisions and notify reviewers. Can he reuse yesterday's approval?

An **architectural harness** gives Bob the rules that apply before he
designs the change. It gives a reviewer the same rules to check his
proposal, even if Bob changes the policy file in his branch. The same
separation applies when an AI agent drafts the design.

When Bob asks about a queue, the harness must still find rules about
publication. See [how the harness selects context](ports-and-adapters.md)
and why the reviewer checks the baseline independently.

## Try the same design under two policies

An editor approves revision 7. A typo fix creates revision 8. Bob's
design publishes revision 8 using the earlier approval. Assume an
authorized editor has classified the change as a typo.

| Project decision | Expected review |
| --- | --- |
| The newsroom has a local rule that carries approval over when an authorized editor verifies a typo. It uses no catalog. | The design meets this rule for the verified edit. Without the editor's classification, publication must wait. |
| The journal adopts a catalog rule requiring approval of the exact revision. | The design violates the rule. Require approval of revision 8 or propose a policy change. |
| The journal requires that rule, but the selected catalog version is unavailable. | The check is inconclusive. The journal cannot treat it as a pass. |

For the journal, publishing revision 7 after approval is the normal
case. Change only the revision and the publication must stop. A test
author can use both cases even if the implementation changes completely.
Bob could send revision 8 to an expedited review queue and wait for its
own approval. This design still preserves the journal's guarantee.

## Choose the rules before evaluating the change

The **baseline** is the set of decisions the project has approved for
the system or subsystem under review. A project can keep local rules,
adopt individual entries from its own or a community catalog, or combine
both. Coracha Labs principles would be one optional source. Installing
the skill selects nothing. With no applicable rule, report the decision
as open if the design needs one. An explicit choice to use local rules
alone is different from failing to load an adopted catalog.

A **catalog** describes reusable principles. The project decides where
and how each one applies. For example, the journal could record this
adoption in a review document.

| Field | Example |
| --- | --- |
| Source | Fictional editorial catalog, version 1, entry `revision-approval` |
| Local rule and scope | `PUB-01` applies to every route that publishes an article |
| Authority | The publication policy owner approves amendments and exceptions |
| Requirement | Only release the exact revision an editor approved |
| Check | Compare the approved and requested revisions in a product test |
| Response | Required before integration |

For automated checks, pin the catalog identity, version, entry and
content digest. Keep the approved baseline revision separate from the
candidate revision. If a pin is missing, requirements conflict or the
scope is ambiguous, report the gap. Never select a newer catalog, drop
a rule or let the most local file win by default. A subsystem can add
constraints within its authority. Relaxing a parent rule needs that
rule owner's approval.

## Trace a principle to a test

Bob wants to move publication from a web request to a queue. Does the
journal have to change its policy? Separate what the journal wants to
preserve from how Bob proposes to preserve it.

| Question | Journal example |
| --- | --- |
| What could go wrong? | An article can change between approval and publication. |
| What property matters? | Readers receive the text an editor approved. |
| Which principle helps? | Bind an approval to the version of the work it covers. |
| What did the project adopt? | `PUB-01` requires matching approval on every publication route. |
| What mechanism could implement it? | Queue an immutable revision with its approval reference. At release, check that the approval still applies to that revision. |
| What evidence would help? | Run both cases below on the new path. Record the software revision, the decision and the text readers can see. |

Assume revision 7 is approved, revision 8 is not and all other release
conditions hold.

- **`PUB-01/match`** — Request revision 7. Readers get revision 7.
- **`PUB-01/edited`** — Request revision 8 with the same approval.
  Refuse publication and leave the public article unchanged.

A worker that checks only the article ID on the approval could publish
both requested revisions. The first case would pass and the second
would expose the error. Moving publication to a worker calls for fresh
evidence against the same rule. Allowing the earlier approval to cover
the edit would change the rule and needs Alice's authorization.
These cases describe expected behavior. No product test has run.

### Using a catalog without inheriting its assumptions

A catalog can group principles by topic and link each to several
properties. Binding approval to a revision can also help an auditor
reconstruct a decision. It does not ensure the journal keeps records.
If the catalog links to a retention principle, show it as related.
Only a separate adoption can make that entry binding. If an adopted
rule itself requires records, that obligation already applies.

Use the catalog's own terms, or skip the categories entirely. A reviewer
should be able to follow the same rule and cases either way. An agent
may suggest a connection and explain its assumptions. The suggestion
alone cannot change the approved baseline or count as test evidence.

## Review a proposal without granting it authority

1. **Before design**, obtain the baseline from a source the project
   trusts. Give the designer the relevant rules, owners, exceptions,
   unresolved questions and choices left open.
2. **During design**, link decisions to the affected rules. A person or
   skill can suggest another solution or request an amendment. Keep the
   original obligation visible while the request is pending.
3. **At review**, compare the candidate with the approved baseline.
   Flag removals, narrower scopes, weaker checks and changes to who can
   approve. If Bob deletes `PUB-01` and its test together, the reviewer
   must still see both losses. A valid candidate file alone cannot
   establish compliance.
4. **At integration**, the project checks the exact candidate against
   the still-current baseline. An independently authorized policy change
   establishes a new baseline and requires a fresh evaluation. A proposed
   rule cannot authorize the change that introduces it.

An exception must identify the rule, approving authority, reason,
affected revision or scope and expiry. Check those limits again when
acting. Report an applicable exception separately from a passing check.
An expired exception leaves the original requirement in force.

## Decide what a finding means

| Project policy | Project response |
| --- | --- |
| Advisory | Show the finding and its evidence for review. |
| Required | Require a pass. If the policy allows exceptions, accept only an independently authorized exception within its scope. |
| Approval required | Obtain the designated owner's decision for this change, even if all automated checks pass. |

Keep the finding, evidence and authorization separate. A missing tool
can make a check inconclusive. An inconclusive result cannot satisfy a
required check. A known violation remains visible even when the owner
permits a narrow exception.

## Where enforcement lives

The skill guides the author. Arch4Agents would report what it could
verify, with source references and gaps. The adopting project protects
the baseline, checker, required checks and approval permissions outside
the author's control. It decides whether to accept a change. If the
author can replace the checker or bypass it, the review is advisory in
practice. A local skill cannot enforce repository permissions.

For example, a read-only CI job would load the policy and verifier from
protected revisions and inspect the proposed model as data. It would
report the baseline, candidate and verifier revisions with the rule ID,
finding and evidence. A proposed replacement for the verifier must not
run with that job's authority.

The first integration would use [CALM patterns](https://calm.finos.org/core-concepts/patterns/)
for declared structure and [controls](https://calm.finos.org/core-concepts/controls/)
for requirements. The project would link a control to its adopted
entry without copying the entire catalog into the model. The link and
review policy are proposed Arch4Agents conventions. CALM users can
keep their existing controls. A rule about declared connections may need
only a model check. A claim about actual publication needs evidence from the
product. See [levels of formalization](formalization.md) for what each
kind of evidence can establish.
