# Local checks and CI

Use these checks when changing Arch4Agents. Reading the
[standalone skill](../skills/arch4agents/SKILL.md) needs no installation.
For the example alone, follow [the CALM guide](check-calm.md).

## Start from a full clone

Use Git, Python 3.11 or later as `python3`, uv 0.13.9, Node.js 24.13.0
and pnpm 10.25.0. Run the following commands at the repository root.

```sh
python3 tools/quality.py setup
python3 tools/quality.py check
```

[Setup](../tools/quality.py) installs the locked development dependencies
in `.venv`, `tools/quality/node_modules` and `tools/calm/node_modules`.
It leaves Git hooks alone. The CALM challenge reads earlier revisions
from Git, so a source archive or shallow clone can leave it inconclusive.

If you use mise, review [mise.toml](../mise.toml) before trusting it.
It pins uv, Node.js and pnpm. The shortcuts call the same commands.

| Task | Direct command | Optional shortcut |
| --- | --- | --- |
| Prepare the checkout | `python3 tools/quality.py setup` | `mise run setup` |
| Format Python and JavaScript in place | `python3 tools/quality.py format` | `mise run format` |
| Check code and documentation | `python3 tools/quality.py lint` | `mise run lint` |
| Run project tests | `python3 tools/quality.py test` | `mise run test` |
| Run lint, project tests and the CALM example | `python3 tools/quality.py check` | `mise run check` |

### Reuse downloads across worktrees

Run setup in each worktree. uv and pnpm can reuse compatible cached
packages. Keep the environment and both dependency directories local
to each worktree. Avoid shared symlinks or a shared
`UV_PROJECT_ENVIRONMENT`. After a successful setup you can try
`python3 tools/quality.py setup --offline` in a second worktree with
matching lockfiles, runtime and platform. If a package is missing,
repeat normal setup with network access.

## What runs on GitHub

[Project checks](../.github/workflows/quality.yml) run on GitHub-hosted
Linux runners with Python 3.11 and 3.15. The job runs setup, lint and
test, then checks that Git still reports a clean checkout.

- Ruff checks Python formatting and lint. Biome checks JavaScript.
  jscpd reports copies spanning at least five lines and 45 tokens in
  either language. Any detected clone fails the check.
- [Markdown checks](../tools/check_docs.py) require one top-level heading
  per tracked document and consistent table widths. They check local
  files, images, heading anchors and line ranges. Links inside a skill
  must stay within its folder. External URLs are skipped. Add new
  documents and link targets to Git before checking them.
- pytest covers the reader, documentation and isolated Git repositories.
  Node's test runner exercises the validator as a consumer would.

[CALM checks](../.github/workflows/calm.yml) run separately with
`pnpm --dir tools/calm test`. This job checks the example against the
approved revisions. Both workflows run on pull requests, pushes to
`main` and manual dispatch. They report evidence without fixing files,
publishing packages or deploying. There is no distributable build yet.

### Focus on one area

```sh
uv run --locked python -m pytest -q tests/test_reader.py
uv run --locked python -m pytest -q tests/test_hooks.py
uv run --locked python tools/check_docs.py
node --test tests/validate.test.mjs
```

For optional local semantic clone review, explicitly download the model
once with `uv run --locked jscpd --semantic-download`. Run
`uv run --locked jscpd --semantic --semantic-provider local --semantic-scope same --kind semantic .`
or `mise run semantic` to review matches. Setup, hooks and CI skip this
download and analysis. Semantic matches are advisory.

## Optional pre-commit hook

After setup, opt in with `python3 tools/hooks.py install`. Remove the
managed hook with `python3 tools/hooks.py uninstall`. Run both commands
from the repository root. Git shares the hook across linked worktrees.
Prepare each worktree that uses it. Older branches without the staged
checker skip it.

The [installer](../tools/hooks.py) refuses custom hook paths, symlinks
and other hooks. It only removes its own unchanged hook. The
[Lefthook job](../lefthook.yml) checks a temporary snapshot of the
Git index when Python, JavaScript or their check configuration changes.
It includes unchanged code to catch a copy of an existing function.
A failure leaves the index and working files alone. Inspect
`git diff --cached`, fix the problem and stage the intended changes
again. Run the full check before opening a PR.
