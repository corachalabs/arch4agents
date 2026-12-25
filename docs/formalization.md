# How much evidence does a rule need?

**Design proposal** · [Roadmap](proposal.md) · [Review guide](review-guide.md)

An editor approves an article. Someone fixes a typo before publication.
Can the publisher still release it? A diagram of the two systems leaves
that question open. Suppose the editor decides that approval covers
**one revision**. We can now ask what could break that promise.

## Choose a level for each rule

Start with the least expensive check that answers the question. A team
may want a proof for the publication rule and a written decision for
the wording of a confirmation message. The levels describe the work
performed on a rule. Record the outcome separately.

| Level | Question | Example of useful evidence |
| --- | --- | --- |
| L0 · Describe | Who decides, and when? | The editor grants approval. The publisher checks the revision at publication. |
| L1 · Validate the specification | Are required fields present and references consistent? | A local CALM check rejects a missing outcome. A separate lookup checks that the rule ID resolves to one rule. |
| L2 · Identify risks and cases | Which change could expose a missing decision? | Move the edit between approval and publication. The owner agrees the publisher must reject the new revision. Record that case. |
| L3 · Explore behavior | Which allowed sequence breaks the rule? | A model that checks only the article ID permits approval of one revision and release of another. Save that sequence as a test case. |
| L4 · Prove a property | Does the rule hold throughout the modeled behavior? | A proof checker verifies that each published revision had matching approval, under the stated assumptions. |

These are illustrative checks. The [measured experiment](kanban4agents-experiment.md)
uses a different example. No level certifies a running product. A product
test needs its own inputs, code revision and observed result.

The [review policy](architectural-harness.md#decide-what-a-finding-means)
is a separate choice. A project can require an L1 structure check and
keep an L4 experiment advisory. Even a successful proof of a weaker
rule leaves the approved rule to be checked.

At L3, distinguish a sample of runs from an exhaustive search of a finite
instance. At L4, name the exact property, model, assumptions and proof
checker. Keep a timeout, missing tool or unsupported construct **inconclusive**.
If a team requests a proof and only a simulation runs, show both facts.

## How to find supporting facts

An **invariant** is a fact that should hold in every reachable state.
Sometimes a proof needs an additional invariant. For instance, checking
that the approval and article carry the same revision ID only helps if
an edit cannot silently reuse that ID for different content.

The proposed hybrid strategy starts with inexpensive, repeatable checks.
If a question remains open, a team can choose how to investigate it.

1. **Match patterns deterministically.** A library of examples can match
   an earlier approval to a later action on the same object. Ask what
   could change in between. Record the match and any missing information.
   A match suggests a question. Only the project can adopt a principle.
2. **Run an automated search.** Given explicit states, actions and a property,
   a tool such as Veil can search for supporting invariants or an
   execution that violates the property. Give the search a budget.
3. **Ask for help if useful.** A person or an AI agent using the skill
   can propose a missing fact, explain a trace or split a difficult proof.
   With AI disabled, keep the same manual entry point and diagnostics.
   Never send a design to an AI service as an automatic fallback.

Every candidate follows the same review. Record its origin and rationale.
At L4, prove that the original property and the supporting facts hold
initially and that each permitted action preserves them **together**.
Dropping an action or adding an assumption changes the question and
needs explicit review. For a fact outside the model, document who can
guarantee it and how to test it.

A useful candidate can become a reusable pattern after review. State when
it applies, exercise a matching case and a counterexample, and version the
pattern. A successful proof in one project cannot authorize a policy change
in another.

## One workflow, several ways to use it

A person can use the guide to write and challenge a case. The planned CLI
would let scripts repeat local checks with pinned inputs. A skill would
give an agent the same instructions and evidence, plus a way to suggest
alternatives in plain language. The agreed outcome, unresolved questions
and verification result must survive a change of interface.

AI assistance is optional at every level. A person can supply the same
candidate directly. Given the same model, a proof checker should accept
or reject a submitted proof regardless of who wrote it.

For future formal checks, try **one Quint specification** first. Use a
simulator for quick feedback, TLC to explore small finite instances and
[Veil through Quint](https://quint.sh/posts/quint-and-lean) for selected
Lean proofs. Reach for a handwritten model when the translation cannot
represent an essential behavior. Keep the mapping from architecture to
actions reviewable. The experiment used a manual mapping.

The [first four alphas](proposal.md#milestones) focus on review, lookup,
test evidence and change detection. Automatic pattern matching, model
generation and proof orchestration remain experiments. A project can
adopt the method without an AI provider or a formal verification toolchain.
