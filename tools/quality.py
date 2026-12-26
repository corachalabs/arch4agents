"""Run the same development tasks in a checkout, in hooks and on CI."""

import argparse
import os
import subprocess
import sys
from pathlib import Path

_ROOT = Path(__file__).resolve().parents[1]
_BIN = _ROOT / ".venv" / ("Scripts" if os.name == "nt" else "bin")
_BIOME = _ROOT / "tools/quality/node_modules/@biomejs/biome/bin/biome"
_PACKAGES = ("tools/quality", "tools/calm")


def _run(*command):
    subprocess.run(command, check=True)


def _require_local_environment():
    # The hook runs lint from a temporary index snapshot, outside the project.
    target = _ROOT / os.environ.get("UV_PROJECT_ENVIRONMENT", ".venv")
    if target.resolve() != _ROOT / ".venv":
        sys.exit(
            "Use a worktree-local .venv. Check UV_PROJECT_ENVIRONMENT and symlinks."
        )
    for package in _PACKAGES:
        modules = _ROOT / package / "node_modules"
        if modules.resolve() != modules:
            sys.exit(f"Use a worktree-local installation in {package}.")


def _setup(offline):
    flags = ["--offline"] if offline else []
    _run("uv", "sync", "--locked", *flags)
    for directory in _PACKAGES:
        _run(
            "pnpm",
            "--dir",
            directory,
            "install",
            "--frozen-lockfile",
            "--ignore-scripts",
            *flags,
        )


def _lint_code():
    # Keep cwd at the index snapshot when invoked from the pre-commit hook.
    _run(_BIN / "ruff", "format", "--check", "--diff", ".")
    _run(_BIN / "ruff", "check", "--no-fix", ".")
    _run(
        "node", _BIOME, "check", "--error-on-warnings", "--no-errors-on-unmatched", "."
    )
    _run(_BIN / "jscpd", "--threshold", "0", ".")


def _main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "task", choices=["setup", "format", "lint-code", "lint", "test", "check"]
    )
    parser.add_argument(
        "--offline", action="store_true", help="Use warm caches for setup"
    )
    args = parser.parse_args()
    if args.offline and args.task != "setup":
        parser.error("--offline applies only to setup")
    _require_local_environment()
    if args.task == "lint-code":
        _lint_code()
        return

    os.chdir(_ROOT)
    if args.task == "setup":
        _setup(args.offline)
    elif args.task == "format":
        _run(_BIN / "ruff", "format", ".")
        _run("node", _BIOME, "format", "--write", ".")
    if args.task in {"lint", "check"}:
        _lint_code()
        _run(_BIN / "python", "tools/check_docs.py")
    if args.task in {"test", "check"}:
        _run("uv", "run", "--locked", "python", "-m", "pytest", "-q")
        _run("node", "--test", "tests/**/*.test.mjs")
    if args.task == "check":
        _run("pnpm", "--dir", "tools/calm", "test")


if __name__ == "__main__":
    try:
        _main()
    except subprocess.CalledProcessError as error:
        sys.exit(error.returncode)
    except FileNotFoundError as error:
        sys.exit(f"Missing {error.filename}. Check prerequisites and run setup.")
