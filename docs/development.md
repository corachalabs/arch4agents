# Local checks and CI

Use these checks when changing Arch4Agents. The
[standalone skill](../skills/arch4agents/SKILL.md) needs no installation.
The [inspection commands](cli.md#find-the-decision) and [standalone reader](../examples/multibroker/README.md#look-up-the-same-case-locally)
run with Node.js alone. Run setup before using [`validate`](cli.md#validate-a-changed-model).
For a structural check of your own design, follow [the CALM guide](check-calm.md#use-your-own-model).

## Start from a full clone

Use Git, Node.js 24.13.0 and pnpm 10.25.0. Run these commands from the
repository root.

```sh
pnpm run setup
pnpm run check
```

[Setup](../tools/setup.ts) installs [development tools](../package.json)
and the [FINOS CALM CLI](../tools/calm/package.json) from their own frozen
pnpm lockfiles. It disables dependency install scripts and leaves Git hooks
alone. The CALM challenge reads earlier revisions from Git, so a source
archive or shallow clone can leave it inconclusive.

Node runs the TypeScript scripts directly. Keep types erasable and use
explicit `.ts` imports. The compiler checks types separately without emitting
JavaScript. There is no package build or publication step.

If you use mise, review [mise.toml](../mise.toml) before trusting it.
It pins Node.js and pnpm. The shortcuts call the same commands.

| Task | Direct command | Optional shortcut |
| --- | --- | --- |
| Prepare the checkout | `pnpm run setup` | `mise run setup` |
| Format TypeScript in place | `pnpm run format` | `mise run format` |
| Check types, code and documentation | `pnpm run lint` | `mise run lint` |
| Run project tests | `pnpm test` | `mise run test` |
| Run lint, project tests and the CALM example | `pnpm run check` | `mise run check` |

### Reuse downloads across worktrees

Run setup in each worktree. pnpm reuses compatible packages from its store.
Keep `node_modules` and `tools/calm/node_modules` local to each worktree.
Setup refuses symlinks at either location. After a successful setup,
try `pnpm run setup --offline` in a second worktree with matching lockfiles,
runtime and platform. If a package is missing, repeat normal setup with
network access.

## What runs on GitHub

[Project checks](../.github/workflows/quality.yml) run setup, lint and test
on a GitHub-hosted Linux runner, then check that Git reports a clean checkout.

- TypeScript checks types in strict mode. Biome checks formatting and lint.
  jscpd reports copies spanning at least five lines and 45 tokens.
  Any detected clone fails the check.
- [Markdown checks](../tools/check-docs.ts) require one top-level heading
  per tracked document and consistent table widths. They check local files,
  images, heading anchors and line ranges. Links inside a skill must stay
  within its folder. External URLs are skipped. Add new documents and link
  targets to Git before checking them.
- Vitest covers CLI parity with the reader, documentation, consumer validation, Git hooks,
  offline setup in disposable linked worktrees and
  [independent installations](installations.md#repeat-the-comparison).

[CALM checks](../.github/workflows/calm.yml) run separately with
`pnpm run test:calm`. Vitest checks the broker example against the approved
revisions and the [claim model](../examples/kanban4agents/README.md) against
the pilot's local requirement. Both workflows run on pull requests, pushes to `main` and
manual dispatch. They report failures without fixing files or deploying.

### Focus on one area

```sh
pnpm run typecheck
pnpm run lint:docs
pnpm exec vitest run tests/reader.test.ts
pnpm exec vitest run tests/hooks.test.ts
pnpm exec vitest run tests/installation.test.ts
pnpm exec vitest run tests/validate.test.ts
pnpm exec vitest run tests/validation.test.ts tests/offline-validation.test.ts
pnpm run test:calm
```

For optional local semantic clone review, explicitly download the model
once with `pnpm exec jscpd --semantic-download`. Run `pnpm run semantic`
or `mise run semantic` to review matches. Setup, hooks and CI skip this
download and analysis. Semantic matches are advisory.

## Optional pre-commit hook

After setup, opt in with `pnpm run hooks install`. Remove the managed
hook with `pnpm run hooks uninstall`. Run both commands from the repository
root. Git shares the hook across linked worktrees. Prepare each worktree
that uses it. Older branches without the staged checker skip it.

The [installer](../tools/hooks.ts) refuses custom hook paths, symlinks
and other hooks. It only removes its own unchanged hook. The
[Lefthook job](../lefthook.yml) runs Biome and jscpd on a temporary
[snapshot of the Git index](../tools/check-staged.ts) when TypeScript
or either check's configuration changes. It includes unchanged code to
catch a copy of an existing function. A failure leaves the index and
working files alone. Inspect `git diff --cached`, fix the problem and stage
the intended changes again. Run the full check before opening a PR.
