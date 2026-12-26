"""Install or remove the optional Arch4Agents pre-commit hook."""

import argparse
from pathlib import Path
import subprocess

# Git shares this hook with linked worktrees, including older branches.
_HOOK = b"""#!/bin/sh
# Arch4Agents pre-commit
test -f tools/check_staged.py || exit 0
if test -x .venv/bin/lefthook; then
    bin=.venv/bin
elif test -x .venv/Scripts/lefthook.exe; then
    bin=.venv/Scripts
else
    echo "Run python3 tools/quality.py setup in this worktree first." >&2
    exit 1
fi
export PATH="$PWD/$bin:$PATH"
exec lefthook run pre-commit --no-auto-install --no-stage-fixed
"""


def main() -> None:
    """Manage only this project's exact hook at the default Git path."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("install", "uninstall"))
    action = parser.parse_args().action
    configured = subprocess.run(
        ["git", "config", "--get", "core.hooksPath"],
        stdout=subprocess.DEVNULL,
        timeout=10,
    )
    if configured.returncode != 1:
        parser.error("Cannot manage hooks with a custom or unreadable core.hooksPath")

    path = subprocess.check_output(
        ["git", "rev-parse", "--git-path", "hooks/pre-commit"], text=True, timeout=10
    )
    hook = Path(path.rstrip("\n"))
    if hook.is_symlink() or hook.parent.is_symlink():
        parser.error("Refusing to follow a symlink in the hook path")
    if hook.exists():
        if not hook.is_file() or hook.read_bytes() != _HOOK:
            parser.error(f"Existing hook left intact at {hook}")
        if action == "uninstall":
            hook.unlink()
        else:
            hook.chmod(hook.stat().st_mode | 0o100)
    elif action == "install":
        hook.parent.mkdir(parents=True, exist_ok=True)
        with hook.open("xb") as stream:
            stream.write(_HOOK)
        hook.chmod(0o755)


if __name__ == "__main__":
    main()
