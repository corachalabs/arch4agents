"""Regression checks for local Markdown links and table structure."""

from pathlib import Path

import pytest

from tools import check_docs


def _check(tmp_path: Path, text: str):
    guide = tmp_path / "skills/demo/Guide one.md"
    guide.parent.mkdir(parents=True)
    guide.write_text(text, encoding="utf-8")
    page = guide.with_name("index.md")
    page.write_text("# Start\n\n## Try **this**!\n\n## Try this\n", encoding="utf-8")
    root_doc = tmp_path / "README.md"
    root_doc.write_text("# Project\n\n[skill](skills/demo)\n", encoding="utf-8")
    return check_docs.check(tmp_path, {guide, page, root_doc})


def test_valid_references_and_code_samples(tmp_path):
    text = r"""# Example

[heading](index.md#try-this-1) [line](index.md#L1-L5)
[self](Guide%20one.md#example) [host](https://example.invalid)
[reference][id] and `[inline](not-a-link)`

[id]: index.md

| Field | Outcome |
| --- | --- |
| A \| B | [valid](index.md) |

~~~
[missing](skip.md)
~~~
"""
    assert _check(tmp_path, text) == []


@pytest.mark.parametrize(
    ("body", "reason"),
    [
        ("[broken](missing.md)", "missing or untracked"),
        ("![image](missing.png)", "missing or untracked"),
        ("[section](index.md#try-this-2)", "unknown fragment"),
        ("[range](index.md#L4-L6)", "unknown fragment"),
        ("[escape](../../README.md)", "outside standalone skill"),
        ("| A | B |\n| --- | --- |\n| one |", "expected 2 table cells"),
        ("# Another", "expected one level-one heading"),
    ],
)
def test_diagnostics_name_the_broken_document(tmp_path, body, reason):
    [error] = _check(tmp_path, f"# Help\n\n{body}\n")
    assert "skills/demo/Guide one.md" in error
    assert reason in error
