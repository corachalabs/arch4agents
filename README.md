# Arch4Agents

Arch4Agents is a proposed toolkit for people and AI agents who design and
review software architecture. Start with a decision, explain it in plain
language and write a test case that another developer can implement.

**In design.** The first milestone is a standalone agent skill. There is
no installable skill, CLI or release yet.

## What should happen if two agents start the same work?

Alice and Bob both see an available card. Only one can claim it. Now
give them different cards and discover halfway through that the work
overlaps. Who can request a pause? How will they know it took effect?

The [Kanban4Agents pilot](docs/kanban4agents-pilot.md) shows why the
order of events changes the test. The first design uses the
[Common Architecture Language Model (CALM)](https://calm.finos.org/)
from FINOS to record decisions and expected outcomes. Arch4Agents is an
independent Coracha Labs project.

- [Read the proposal and roadmap](docs/proposal.md)
- [Browse the public board](https://github.com/orgs/corachalabs/projects/4)
- [See the first milestone](https://github.com/corachalabs/arch4agents/milestone/1)
- [Report a problem or suggest a change](CONTRIBUTING.md)

## License and responsibility

The original design materials and software in this repository are licensed
under the [GNU Affero General Public License, version 3 only](LICENSE)
(`AGPL-3.0-only`). Third-party materials retain their own licenses.

**You are responsible for the actions you authorize AI agents and other
automated systems to take on your behalf.** A model can pass validation
while describing the wrong behavior. Review proposed rules and changes,
limit access to the files needed and verify the results with product tests.
Keep recoverable backups before using automation in critical environments.

We provide these materials as is, without warranty to the extent permitted
by applicable law. See [sections 15–17 of the GNU AGPL v3](LICENSE#L587-L621)
for the warranty disclaimer and limitation of liability.
