"""Exercise the standalone reader with isolated, disposable model files."""

import json
from pathlib import Path
import shutil
import subprocess
import sys

import pytest

from examples.multibroker import read_case


@pytest.fixture
def model(tmp_path):
    directory = tmp_path / "example checkout"
    directory.mkdir()
    for name in ("read_case.py", "architecture.json"):
        shutil.copyfile(Path(read_case.__file__).with_name(name), directory / name)
    # A caller may have an unrelated model in the current directory.
    (tmp_path / "architecture.json").write_text("{}", encoding="utf-8")
    return directory / "architecture.json"


def _run(model, *args, error=None):
    before = model.read_bytes()
    result = subprocess.run(
        [sys.executable, "-I", "-S", str(model.with_name("read_case.py")), *args],
        cwd=model.parent.parent,
        capture_output=True,
        text=True,
        timeout=10,
    )
    assert model.read_bytes() == before
    if error is not None:
        assert result.returncode == 1
        assert result.stdout == ""
        assert error in result.stderr
        assert "Traceback" not in result.stderr
        return None
    assert result.returncode == 0, result.stderr
    assert result.stderr == ""
    return json.loads(result.stdout)


def test_inventory_and_literal_lookup_match_the_adjacent_model(model):
    data = json.loads(model.read_bytes())
    config = data["controls"]["ORDER-01"]["requirements"][0]["config"]
    assert _run(model) == [{"rule": "ORDER-01", "cases": list(config["cases"])}]
    assert _run(model, "ORDER-01/rejected") == {
        "id": "ORDER-01/rejected",
        "case": config["cases"]["rejected"],
        **{key: config[key] for key in ("owners", "source", "scope", "review-policy")},
    }


@pytest.mark.parametrize(
    ("case_id", "error"),
    [
        ("ORDER-01/prolonged-outage", "Open question"),
        ("ORDER-01/missing", "Unknown case"),
        ("ORDER-01/.*", "Unknown case"),
        ("ORDER-01/timeout/then", "Expected a rule ID"),
    ],
)
def test_non_cases_never_return_results(model, case_id, error):
    _run(model, case_id, error=error)


def test_duplicate_outcome_is_rejected_before_json_can_discard_it(model):
    raw = json.dumps(json.loads(model.read_bytes()))
    duplicate = raw.replace(
        '"max-new-orders":', '"max-new-orders": 1, "max-new-orders":', 1
    )
    model.write_text(duplicate, encoding="utf-8")
    _run(model, "ORDER-01/timeout", error="Ambiguous JSON key 'max-new-orders'")


def test_ambiguous_requirements_never_select_a_winner(model):
    data = json.loads(model.read_bytes())
    data["controls"]["ORDER-01"]["requirements"] *= 2
    model.write_text(json.dumps(data), encoding="utf-8")
    _run(model, "ORDER-01/timeout", error="Ambiguous requirements")


def test_a_case_cannot_be_both_open_and_agreed():
    with pytest.raises(ValueError, match="both agreed and open"):
        read_case._inline_rules(read_case._load_model(), "ORDER-01/timeout")
