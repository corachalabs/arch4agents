# Contributing to Arch4Agents

Anyone can [open an issue](https://github.com/corachalabs/arch4agents/issues).
Search for an existing report first. Describe the decision you need to make,
the expected outcome and a small example. For a bug, include the revision,
steps to reproduce it and what actually happened. Use synthetic data and
remove private architecture details, credentials and internal links.

Maintainers decide what to prioritize, review and merge. We cannot guarantee
a response, review, acceptance or individual support. There are no response
or review deadlines.

## Pull requests

Only repository collaborators can open pull requests for now. Agree on
the scope in a public issue before preparing a change. An invitation in
an issue does not grant repository access.

See [local checks and CI](docs/development.md) for locked setup, test
commands, link validation and the optional pre-commit hook.

Use a branch and a pull request for every change. Link the issue, explain
the outcome and report what you checked and what remains unverified.
For a rule change, give an example and a boundary case. Separate model
validation from evidence that the product behaves as expected. Address
check failures and review feedback.

Start the title with the owning issue, for example
`[#8] Verify independent CLI and skill installations`. In the description,
use `Refs #8` for partial work or `Closes #8` when merging completes the issue.
Identify any affected [public contract](#release-contract) and the impact
on existing users.

## Commit messages

Use [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)
for new commits. Write a short imperative summary in English. A scope is
optional. Append the public issue number when applicable.

```text
test(install): verify independent CLI and skill installations (#8)
docs(install): distinguish the trial revision from a release (#8)
```

Use `feat` for capabilities, `fix` for corrections and `refactor`, `perf`,
`test`, `docs`, `build`, `ci` or `chore` for other changes. Mark a break
with `!` before the colon or a `BREAKING CHANGE:` footer. Explain the
migration. For example, changing the exit code for an incomplete check
would affect scripts even if the command name stayed the same.

Check the final message when squashing. Generated merge commits are exempt.
Preserve existing shared history.

## Release contract

Use [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html) for
Arch4Agents releases. The CLI and skill can be installed independently
from the same source revision. Review changes to these interfaces together.

- CLI commands, arguments, [exit codes and JSON output](docs/cli.md#script-interface),
  including [validation reports](docs/cli.md#read-a-validation-report).
- [Model, baseline and catalog inputs](docs/cli.md#supply-an-approved-baseline)
  and how they select a rule.
- The [skill entry point](skills/arch4agents/SKILL.md), its name, bundled
  references and ability to run a review without the CLI.

These interfaces are experimental during initial development. Document
breaking changes and migrations for known consumers. A maintainer approves
each release and records its tag, full commit and artifact checksums.
The [installation trial](docs/installations.md#choose-a-revision) shows
how to identify an unreleased snapshot.

## Boy Scout Rule

Consider a small improvement to the material you touch. Include it when it
fits the issue, preserves behavior and is easy to review. For example, give
an ambiguous case a clearer explanation without changing its stable ID.
Track broader changes separately.

See the Coracha Labs [contribution policy](https://github.com/corachalabs/corachalabs.github.io/blob/fadfdc64f61aa2bbe414510e3aa4e4d59e318f2a/docs/decisions/contributions.md)
and [licensing decision](https://github.com/corachalabs/corachalabs.github.io/blob/fadfdc64f61aa2bbe414510e3aa4e4d59e318f2a/docs/decisions/licensing.md).
The [license](LICENSE) governs use of the software independently of who
can submit a pull request.
