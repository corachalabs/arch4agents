"""Check tracked Markdown and local references without contacting external hosts."""

from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit

from markdown_it import MarkdownIt


def _anchors(tokens):
    anchors = set()
    for index, token in enumerate(tokens):
        if token.type != "heading_open":
            continue
        label = "".join(
            part.content
            for part in tokens[index + 1].children
            if part.type in {"text", "code_inline"}
        )
        base = re.sub(r"[^\w -]", "", label.lower()).replace(" ", "-")
        slug = base
        suffix = 0
        while slug in anchors:
            suffix += 1
            slug = f"{base}-{suffix}"
        anchors.add(slug)
    return anchors


def _width(line):
    # Markdown parsers pad short rows and silently drop excess cells.
    cells = re.split(r"(?<!\\)\|", line.strip())
    return len(cells) - (cells[0] == "") - (cells[-1] == "")


def _structure(text, tokens):
    if sum(t.type == "heading_open" and t.tag == "h1" for t in tokens) != 1:
        yield "1: expected one level-one heading"
    lines = text.splitlines()
    for token in tokens:
        if token.type != "table_open":
            continue
        start, end = token.map
        size = _width(lines[start])
        for number in range(start + 1, end):
            if _width(lines[number]) != size:
                yield f"{number + 1}: expected {size} table cells"


def _links(tokens):
    for token in tokens:
        if token.type != "inline":
            continue
        for child in token.children:
            if child.type in {"link_open", "image"}:
                key = "href" if child.type == "link_open" else "src"
                yield token.map[0] + 1, child.attrGet(key)


def _fragment_exists(target, fragment, anchors):
    if not target.is_file():
        return False
    if lines := re.fullmatch(r"L(\d+)(?:-L(\d+))?", fragment):
        first, last = lines.groups()
        length = len(target.read_bytes().splitlines())
        return 1 <= int(first) <= int(last or first) <= length
    return fragment in anchors.get(target, set())


def _link_error(source, href, root, paths, anchors):
    url = urlsplit(href)
    if url.scheme or url.netloc:
        return None
    target = (source.parent / unquote(url.path)).resolve() if url.path else source
    relative = source.relative_to(root)
    if relative.parts[0] == "skills" and not target.is_relative_to(
        root.joinpath(*relative.parts[:2])
    ):
        return "outside standalone skill"
    if target not in paths or not target.exists():
        return "missing or untracked target"
    if target.is_dir():
        target = target / "README.md"
    if url.fragment and not _fragment_exists(target, unquote(url.fragment), anchors):
        return "unknown fragment"
    return None


def check(root: Path, files: set[Path]) -> list[str]:
    """Return all defects in tracked documents under a resolved checkout root."""
    parser = MarkdownIt("commonmark").enable("table")
    paths = files | {
        parent
        for file in files
        for parent in file.parents
        if parent.is_relative_to(root)
    }
    errors = []
    anchors = {}
    links = []
    for source in sorted(files):
        if source.suffix.lower() != ".md":
            continue
        name = source.relative_to(root)
        if not source.is_file() or source.is_symlink():
            errors.append(f"{name}: expected a regular Markdown file")
            continue
        text = source.read_text(encoding="utf-8")
        tokens = parser.parse(text)
        anchors[source] = _anchors(tokens)
        errors.extend(f"{name}:{issue}" for issue in _structure(text, tokens))
        links.extend((source, line, href) for line, href in _links(tokens))
    for source, line, href in links:
        if error := _link_error(source, href, root, paths, anchors):
            errors.append(f"{source.relative_to(root)}:{line}: {error} {href}")
    return errors


def _main():
    root = Path(__file__).resolve().parents[1]
    tracked = subprocess.check_output(
        ["git", "ls-files", "-z"], cwd=root, text=True, timeout=10
    )
    files = {root / name for name in tracked.split("\0") if name}
    errors = check(root, files)
    if errors:
        sys.exit("\n".join(errors))
    print("Tracked Markdown and local references passed.")


if __name__ == "__main__":
    _main()
