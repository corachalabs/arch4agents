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

## Boy Scout Rule

Consider a small improvement to the material you touch. Include it when it
fits the issue, preserves behavior and is easy to review. For example, give
an ambiguous case a clearer explanation without changing its stable ID.
Track broader changes separately.

See the Coracha Labs [contribution policy](https://github.com/corachalabs/corachalabs.github.io/blob/fadfdc64f61aa2bbe414510e3aa4e4d59e318f2a/docs/decisions/contributions.md)
and [licensing decision](https://github.com/corachalabs/corachalabs.github.io/blob/fadfdc64f61aa2bbe414510e3aa4e4d59e318f2a/docs/decisions/licensing.md).
The [license](LICENSE) governs use of the software independently of who
can submit a pull request.
