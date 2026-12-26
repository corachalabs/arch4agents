"""Lint the indexed sources without stashing, formatting or restaging edits."""

import os
from pathlib import Path
import subprocess
import sys
import tempfile

_CONFIG = {"pyproject.toml", ".jscpd.json", "biome.json"}


def _git(*args: str) -> bytes:
    return subprocess.check_output(["git", *args], timeout=30)


def _relevant(name: str) -> bool:
    return name in _CONFIG or name.endswith((".py", ".pyi", ".js", ".mjs"))


def _snapshot(directory: Path) -> None:
    """Include unchanged code so a new copy can match an existing source file."""
    for entry in _git("ls-files", "--stage", "-z").split(b"\0"):
        if not entry:
            continue
        metadata, raw_name = entry.split(b"\t", 1)
        mode, blob, _ = metadata.split()
        name = os.fsdecode(raw_name)
        if mode not in (b"100644", b"100755") or not _relevant(name):
            continue
        path = Path(name)
        if path.is_absolute() or ".." in path.parts:
            sys.exit("Invalid path in Git index")
        target = directory / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(_git("cat-file", "blob", blob.decode("ascii")))
    for config in _CONFIG:
        if not (directory / config).is_file():
            sys.exit(f"Missing regular file in Git index: {config}")


def main() -> int:
    """Run the prepared tools on a temporary copy of the active Git index."""
    if _git("ls-files", "--unmerged", "-z"):
        sys.exit("Resolve merge conflicts before checking staged files.")
    names = _git("diff", "--cached", "--name-only", "--no-renames", "-z")
    if not any(_relevant(os.fsdecode(name)) for name in names.split(b"\0")):
        return 0
    with tempfile.TemporaryDirectory(prefix="arch4agents-staged-") as directory:
        _snapshot(Path(directory))
        checker = Path(__file__).resolve().with_name("quality.py")
        return subprocess.run(
            [sys.executable, checker, "lint-code"], cwd=directory, timeout=90
        ).returncode


if __name__ == "__main__":
    sys.exit(main())
