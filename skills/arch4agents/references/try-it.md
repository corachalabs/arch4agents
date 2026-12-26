# Try an architecture review offline

## Install, update or remove

Open [SKILL.md](../SKILL.md) in a text editor to work by hand. The
folder is self-contained. No installation, account, network access or
command-line tool is needed for the manual review.

**Prefer a directory symlink** when your system and agent support it.
Link the entire folder so the references, metadata and
[license](../LICENSE) stay together. Reserve a trusted checkout of
`main` for the installed version. Develop in separate Git worktrees
and try unreleased changes in an isolated agent environment.

On macOS or Linux, start in the repository root. This example uses the
Codex user skills directory. For another host, set `dir` to its skills
directory. Check for another installation under the same name first.
Verify that `origin` is the remote you trust. The check below uses
your local record of `origin/main` and makes no network request.

```sh
(
  set -e
  src="$(pwd -P)/skills/arch4agents"
  dir="$HOME/.agents/skills"
  dest="$dir/arch4agents"
  if [ ! -f "$src/SKILL.md" ]; then
    echo "Run this from the Arch4Agents checkout." >&2
    exit 1
  fi
  branch=$(git branch --show-current) || exit 1
  head=$(git rev-parse --verify HEAD) || exit 1
  upstream=$(git rev-parse --verify refs/remotes/origin/main) || exit 1
  changes=$(git status --porcelain --untracked-files=normal) || exit 1
  if [ "$branch" != main ] || [ "$head" != "$upstream" ] || [ -n "$changes" ]; then
    echo "Use a clean main checkout matching origin/main." >&2
    exit 1
  fi
  if [ -e "$dest" ] || [ -L "$dest" ]; then
    echo "Inspect the existing installation at $dest." >&2
    exit 1
  fi
  mkdir -p "$dir"
  ln -s "$src" "$dest"
  test -L "$dest" && test "$dest/SKILL.md" -ef "$src/SKILL.md"
)
```

The link follows the directory, including uncommitted edits. Keep
that checkout clean and on `main`. To update, fetch from the trusted
remote, verify the intended commit and fast-forward only. Check
the installed version and refresh discovery. The link never fetches.

To uninstall, inspect the target with
`readlink "$HOME/.agents/skills/arch4agents"`. If it is the intended
link, remove just that link with `unlink "$HOME/.agents/skills/arch4agents"`.
Relink to a trusted replacement before retiring the checkout.

**Use a copy** for a fixed snapshot, an archive or a host that cannot
follow links. Copy the complete `arch4agents` folder. Preserve local
edits before replacing the installed copy to update it. Remove only
that copy to uninstall. Refresh skill discovery after changes if needed.
You can also give the agent [SKILL.md](../SKILL.md) to read directly.
Share only permitted inputs.

## Try it with two inputs

Keep the inputs separate. You can read them here or copy each paragraph
to its own text file outside your working project.

**Approved by the library, policy v1.** Alice owns `HOLD-01`, a required
rule for every pickup desk. A reader with a valid card may collect a
reserved book before the deadline. After the deadline, the desk must
refuse pickup and leave the loan record unchanged. The desk checks the
library clock at handover.

**Proposed by Bob, draft v2.** A self-service desk would scan the card
and apply the same deadline. A reader arrives at the exact deadline.
Should the desk lend the book?

### By hand

1. Write down what Alice has decided, what Bob may still choose and
   which clock the desk uses. Keep the approved paragraph in view.
2. Assume the reader has a valid card, the book is reserved for them
   and the deadline is 17:00:00. Predict the result at 16:59:59.
   Change only the handover time to 17:00:00. Which words settle it?
3. Check 17:00:01. Include the effect on the loan record. Compare
   your notes with the review below.

### With an agent

Supply just the two inputs and this request. A plain-text answer is enough.

> Use Arch4Agents to review Bob's proposal against policy v1. Explain
> the constraints and remaining choices before suggesting a design.
> Give an ordinary case, change one fact and identify any decision
> still needed. Leave the project untouched.

### Compare the decisions

The desk can scan the card. The library still controls the deadline
and the clock. Bob can choose the interface. These case keys are
illustrative.

| Case | Handover | Expected result for the same valid reservation |
| --- | --- | --- |
| `HOLD-01/before` | 16:59:59 | Permit pickup. |
| `HOLD-01/equal` | 17:00:00 | Open. Alice must decide whether the deadline includes this instant. |
| `HOLD-01/after` | 17:00:01 | Refuse pickup. The loan record stays unchanged. |

Both allowing and refusing at equality fit the two stated conditions.
A suggestion to display the deadline would help the reader plan. It
would leave the equality question open.

To **draft**, propose how the desk could check the clock without
choosing the missing outcome. To **explain**, walk a reader through
the late pickup. To **review a conflict**, change the draft to allow
pickup one minute late. Report the conflict with `HOLD-01` even if
Bob changes his example to expect success. A pending request for a
one-day exception gives Bob no authority to waive the rule.
