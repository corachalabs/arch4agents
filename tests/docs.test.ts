import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { check } from "../tools/check-docs.ts";

const guide = join("skills", "demo", "Guide one.md");

function issues(text: string) {
  const root = mkdtempSync(join(tmpdir(), "arch4agents-docs-"));
  try {
    const page = join("skills", "demo", "index.md");
    mkdirSync(join(root, "skills", "demo"), { recursive: true });
    writeFileSync(join(root, guide), text);
    writeFileSync(join(root, page), "# Start\n\n## Try **this**!\n\n## Try this\n");
    writeFileSync(join(root, "README.md"), "# Project\n\n[skill](skills/demo)\n");
    writeFileSync(join(root, "skills", "demo", "untracked.md"), "# Draft\n");
    return check(root, [guide, page, "README.md"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("tracked links resolve across headings, references and tables while code stays literal", () => {
  const text = `# Example

[heading](index.md#try-this-1) [line](index.md#L1-L5)
[self](Guide%20one.md#example) [host](https://example.invalid)
[reference][id] and \`[inline](not-a-link)\`

[id]: index.md

| Field | Outcome |
| --- | --- |
| A \\| B | [valid](index.md) |

~~~
[missing](skip.md)
~~~
`;
  expect(issues(text)).toEqual([]);
});

test.each([
  ["[broken](missing.md)", "missing or untracked"],
  ["[draft](untracked.md)", "missing or untracked"],
  ["![image](missing.png)", "missing or untracked"],
  ["[section](index.md#try-this-2)", "unknown fragment"],
  ["[range](index.md#L4-L6)", "unknown fragment"],
  ["[escape](../../README.md)", "outside standalone skill"],
  ["| A | B |\n| --- | --- |\n| one |", "expected 2 table cells"],
  ["# Another", "expected one level-one heading"],
])("a diagnostic identifies the document containing %s", (body, reason) => {
  const errors = issues(`# Help\n\n${body}\n`);
  expect(errors).toHaveLength(1);
  expect(errors[0]).toContain(guide);
  expect(errors[0]).toContain(reason);
});
