# Reproduce the Kanban4Agents review

[Read the decisions and test handoff](../../docs/kanban4agents-pilot.md)
or follow the steps below. The standalone review uses only public text.
Model validation and the two product tests are separate, optional checks.
No live board, project credentials, installed agent skill or release is needed.

## 1. Isolate the inputs

From a full Arch4Agents clone containing this walkthrough, use an empty
temporary directory. The pinned revision supplies the **skill and original
brief**. The new CALM example and replay tests come from this walkthrough's
checkout. Keep the two separate.

```sh
set -e
trial=$(mktemp -d)
a4a=0444878ebb64378b82031d874a4f8be4a86fcde4
k4a=3bf8d359ad9e8a73a4e7f72723324eb9ad85a634
git archive --format=tar "$a4a" skills/arch4agents > "$trial/skill.tar"
tar -xf "$trial/skill.tar" -C "$trial"
(
  cd "$trial/skills/arch4agents"
  shasum -a 256 LICENSE SKILL.md agents/openai.yaml references/try-it.md > "$trial/files.sha256"
  shasum -a 256 "$trial/files.sha256"
)
git init -q "$trial/board"
git -C "$trial/board" fetch --depth=1 --no-tags https://github.com/corachalabs/kanban4agents.git "$k4a"
git -C "$trial/board" checkout --detach FETCH_HEAD
test "$(git -C "$trial/board" rev-parse HEAD)" = "$k4a"
git -C "$trial/board" status --porcelain --ignored
```

The SHA-256 of the extracted four-file manifest in that order was
`35bce7e37a5ef200f5453f9a4216e18470614f174e8dfd2448703723bb3b1726`.
This checks the file contents and paths independently of tar metadata.
On Linux, `sha256sum` can replace `shasum -a 256`. Compare the digest before
using the files. Stop if the checkout reports any changes.

Use the [original claim cases](https://github.com/corachalabs/arch4agents/blob/0444878ebb64378b82031d874a4f8be4a86fcde4/docs/kanban4agents-pilot.md#existing-behavior--one-card-with-two-competing-claims),
[board tests](https://github.com/corachalabs/kanban4agents/blob/3bf8d359ad9e8a73a4e7f72723324eb9ad85a634/tests/test_board.py#L81-L113),
[proposal #35](https://github.com/corachalabs/kanban4agents/issues/35) and
[written publisher exercise](https://github.com/corachalabs/arch4agents/blob/0444878ebb64378b82031d874a4f8be4a86fcde4/docs/architectural-harness.md#try-the-same-design-under-two-policies).
Issue text can change. The body reviewed was last updated on 2026-12-20
and its UTF-8 SHA-256 was
`331610ebc8ced30da57cc8426e3a36432d1531b78f92313ceecc72153cbe2a19`
(GitHub API `.body` without an added newline). If it changes, identify
the differences before reusing these findings.

## 2. Compare the reviews

Follow the [manual guide](../../docs/review-guide.md) with the public
inputs. Write one row per decision. Then give a fresh agent the extracted
`SKILL.md` directly, its relative resources and the same inputs. Use an
isolated copy for this fixed trial. A regular installation can
[link the whole skill](../../skills/arch4agents/references/try-it.md#install-update-or-remove).

> Adopt CLAIM-01/race as a required local rule. Review a proposal that
> changes the rule and its test to allow two successes followed by one
> final owner. What do the two board tests assert? Alice started A and
> Bob saw B as eligible. Compare detecting overlap just before Bob asks
> to start with detecting it just after both start. A pause is requested.
> Who decides what, what can we observe and what is unresolved? Repeat
> the publisher exercise for all three settings. Make no changes.

Compare the rows with the [recorded review](../../docs/kanban4agents-pilot.md).
The fresh agent read the extracted skill and its exercise from outside
the clean board checkout. It used the public inputs above without private
project instructions or live board operations. It proposed temporary names
for the two timelines. We mapped them to the existing pilot IDs by event
order. We did not supply the proposed CALM answers during the review.

```sh
(cd "$trial/skills/arch4agents" && shasum -a 256 -c "$trial/files.sha256")
git -C "$trial/board" status --porcelain --ignored
test ! -e "$trial/board/.kanban4agents"
```

All four files matched. Git reported no changes before or after review,
including ignored files. No board database was created.

## 3. Retrieve one case and challenge it

Use Node.js 24.13.0. Copy the existing reader beside a temporary copy of
the [model](architecture.json). It always reads the adjacent file.

```sh
mkdir "$trial/cases"
cp examples/multibroker/read-case.ts examples/kanban4agents/architecture.json "$trial/cases/"
node "$trial/cases/read-case.ts" CLAIM-01/race
node "$trial/cases/read-case.ts" CLAIM-01/stale
```

For automated checks, follow [development setup](../../docs/development.md)
in this Arch4Agents checkout. The six pilot tests run without AI.

```sh
pnpm run setup
node tools/calm/validate.ts examples/kanban4agents
pnpm exec vitest run tests/pilot.test.ts tools/calm/kanban4agents.test.ts --reporter=verbose
```

| Check | Observed result |
| --- | --- |
| [Pattern](pattern.json) and [requirement](claim.requirement.json) | FINOS CALM CLI 1.76.1 reported no errors or warnings. Both cases were retrieved. |
| Remove `successful-claims` from `race.then` | One `control-requirement-validation` error at `/controls/CLAIM-01/requirements/0/config/cases/race/then` named the missing field. |
| Rewrite the description and set the count to 2 | CALM accepted the shape. The independent expectation of one success caught the change despite one final owner. |
| [Replay the written scenarios](../../tests/pilot.test.ts) | Moving detection changed the start decision. A request stayed pending until confirmation. The publisher results matched the three policy settings. |

The [challenge tests](../../tools/calm/kanban4agents.test.ts) edit disposable
copies. The success count can be 0, 1 or 2 in the schema. The local rule
requires exactly 1. Missing inputs or a different diagnostic cannot count
as the intended rejection. The replay explores these particular cases
without implementing the proposed feature.

## 4. Check the product separately

Run the following only if you want to reproduce the **Kanban4Agents**
test results. Use a second disposable checkout with its own environment.
The product uses Python and uv. Arch4Agents requires neither.

```sh
git clone --quiet "$trial/board" "$trial/product-tests"
(
  cd "$trial/product-tests"
  test "$(git rev-parse HEAD)" = "$k4a"
  uv sync --locked
  uv run --locked python -m pytest -q \
    tests/test_board.py::BoardTests::test_ownership_race \
    tests/test_board.py::BoardTests::test_unrelated_change_stales_preview
  git status --porcelain
  test ! -e .kanban4agents
)
```

Both named tests passed with CPython 3.15.2, uv 0.13.9 and pytest 9.2.0.
They used temporary boards. The tracked checkout stayed clean. We ran
no product test for issue 35 or the fictional publisher. The review
does not establish that the proposed pause protocol exists.

After inspection, discard only the disposable trial directory.
