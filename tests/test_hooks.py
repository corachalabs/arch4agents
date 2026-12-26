"""Exercise opt-in hooks and offline setup only in disposable Git repositories."""

import os
from pathlib import Path
import shutil
import subprocess
import sys

import pytest

_ROOT = Path(__file__).resolve().parents[1]
_MANAGE = (sys.executable, _ROOT / "tools/hooks.py")
_SETUP = (sys.executable, "tools/quality.py", "setup", "--offline")


def _run(*args, fail: bool = False) -> str:
    result = subprocess.run(
        args, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=90
    )
    assert (result.returncode != 0) == fail, result.stdout
    return result.stdout


@pytest.fixture
def repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Keep the caller's package caches but isolate Git, hooks and installations."""
    for key in list(os.environ):
        if key.startswith(("GIT_", "LEFTHOOK")) or key in {
            "VIRTUAL_ENV",
            "UV_PROJECT",
            "UV_DIRECTORY",
            "UV_PROJECT_ENVIRONMENT",
            "UV_CONFIG_FILE",
        }:
            monkeypatch.delenv(key)
    monkeypatch.setenv("GIT_CONFIG_GLOBAL", os.devnull)
    monkeypatch.setenv("GIT_CONFIG_NOSYSTEM", "1")
    monkeypatch.setenv("UV_PYTHON", sys._base_executable)
    root = tmp_path / "scratch repo"
    root.mkdir()
    monkeypatch.chdir(root)
    _run("git", "init", "--quiet", "--template=")
    _run("git", "config", "user.name", "Integration test")
    _run("git", "config", "user.email", "test@example.invalid")
    (root / ".git/hooks").mkdir(exist_ok=True)
    return root


def test_existing_hooks_and_custom_paths_survive(repo: Path) -> None:
    hook = repo / ".git/hooks/pre-commit"
    hook.write_bytes(b"existing hook")
    for action in ("install", "uninstall"):
        assert "left intact" in _run(*_MANAGE, action, fail=True)
        assert hook.read_bytes() == b"existing hook"
    _run("git", "config", "core.hooksPath", "custom")
    for action in ("install", "uninstall"):
        assert "core.hooksPath" in _run(*_MANAGE, action, fail=True)
    assert not (repo / "custom").exists()


def test_setup_rejects_a_shared_environment(
    repo: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    other = repo.parent / "other" / ".venv"
    monkeypatch.setenv("UV_PROJECT_ENVIRONMENT", str(other))
    checker = repo / "tools/quality.py"
    checker.parent.mkdir()
    shutil.copyfile(_ROOT / "tools/quality.py", checker)
    output = _run(*_SETUP, fail=True)
    assert "worktree-local .venv" in output
    assert not other.exists()


def _install_hook(repo: Path) -> Path:
    for name in (
        ".gitignore",
        ".jscpd.json",
        "biome.json",
        "lefthook.yml",
        "pyproject.toml",
        "uv.lock",
        "tools/check_staged.py",
        "tools/quality.py",
        "tools/calm/.gitignore",
        "tools/calm/package.json",
        "tools/calm/pnpm-lock.yaml",
        "tools/quality/package.json",
        "tools/quality/pnpm-lock.yaml",
    ):
        (repo / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(_ROOT / name, repo / name)
    _run("git", "add", ".")
    _run("git", "commit", "-m", "Prepare fixture")
    hook = repo / ".git/hooks/pre-commit"
    _run(*_SETUP)
    assert not hook.exists()
    _run(*_MANAGE, "install")
    return hook


def _prepare_worktrees(repo: Path) -> Path:
    hook = _install_hook(repo)
    installed = hook.read_bytes()
    linked = repo.parent / "second worktree"
    _run("git", "worktree", "add", "--detach", linked)
    subprocess.run(_SETUP, cwd=linked, check=True, timeout=90)
    assert hook.read_bytes() == installed
    for folder in (".venv", "tools/quality/node_modules", "tools/calm/node_modules"):
        for root in (repo, linked):
            path = root / folder
            assert path.is_dir() and path.resolve() == path
        assert not (repo / folder).samefile(linked / folder)
    return linked


def test_linked_hook_reads_only_the_index(
    repo: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.chdir(_prepare_worktrees(repo))
    sample = Path("sample with spaces.py")
    sample.write_text("value=1\n")
    _run("git", "add", sample)
    sample.write_text("value = 2\n")
    before = _run("git", "write-tree")
    assert sample.name in _run("git", "commit", "-m", "Bad index", fail=True)
    assert _run("git", "write-tree") == before
    assert sample.read_text() == "value = 2\n"
    _run("git", "add", sample)
    sample.write_text("value=3\n")
    _run("git", "commit", "-m", "Valid index")
    assert _run("git", "show", f"HEAD:{sample}") == "value = 2\n"
    assert sample.read_text() == "value=3\n"
    _run(*_MANAGE, "uninstall")
    assert not (repo / ".git/hooks/pre-commit").exists()
    assert not _run("git", "-C", repo, "status", "--porcelain")


def test_clone_matches_unchanged_indexed_source(repo: Path) -> None:
    _install_hook(repo)
    original = Path("original.mjs")
    copy = Path("copy.js")
    original.write_text("".join(f"export const item{i} = {i};\n" for i in range(15)))
    _run("git", "add", original)
    _run("git", "commit", "-m", "Original")
    shutil.copyfile(original, copy)
    _run("git", "add", copy)
    original.write_text("export const first = 1;\n")
    copy.write_text("export const second = 2;\n")
    Path(".jscpd.json").write_text('{"minTokens": 99999}\n')
    output = _run("git", "commit", "-m", "Duplicate", fail=True)
    assert original.name in output and copy.name in output
