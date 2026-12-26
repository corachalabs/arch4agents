"""List inline rules or read one agreed case from the adjacent CALM model."""

import json
import sys
from pathlib import Path


def _unique_object(pairs):
    """Reject duplicate keys before the JSON decoder can discard a definition."""
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Ambiguous JSON key {key!r}")
        result[key] = value
    return result


def _load_model():
    path = Path(__file__).with_name("architecture.json")
    return json.loads(
        path.read_text(encoding="utf-8"), object_pairs_hook=_unique_object
    )


def _inline_rules(model, question):
    controls = model["controls"]
    if not isinstance(controls, dict) or not controls:
        raise ValueError("No rules in architecture.json")

    rules = {}
    for rule, control in controls.items():
        requirements = control["requirements"]
        if not isinstance(requirements, list) or not requirements:
            raise ValueError(f"Missing requirement for {rule}")
        if len(requirements) != 1:
            raise ValueError(f"Ambiguous requirements for {rule}")
        config = requirements[0]["config"]
        if config["control-id"] != rule:
            raise ValueError(f"Mismatched control ID for {rule}")
        if not isinstance(config["cases"], dict) or not config["cases"]:
            raise ValueError(f"No cases for {rule}")
        if any(f"{rule}/{key}" == question for key in config["cases"]):
            raise ValueError(f"Ambiguous ID {question!r} is both agreed and open")
        rules[rule] = config
    return rules


def _read_case(rules, case_id):
    rule, _, key = case_id.partition("/")
    if not rule or not key or "/" in key:
        raise ValueError("Expected a rule ID and case key such as ORDER-01/timeout")
    if rule not in rules or key not in rules[rule]["cases"]:
        raise ValueError(f"Unknown case {case_id!r}")

    config = rules[rule]
    case = config["cases"][key]
    return {
        "id": case_id,
        "owners": config["owners"],
        "source": config["source"],
        "scope": config["scope"],
        "review-policy": config["review-policy"],
        "case": {field: case[field] for field in ("given", "when", "then")},
    }


def _main(args: list[str]) -> None:
    if len(args) > 1:
        raise ValueError("Usage: python3 read_case.py [RULE-ID/case-key]")
    model = _load_model()
    if not isinstance(model, dict):
        raise TypeError("Expected a JSON object in architecture.json")
    metadata = model.get("metadata", {})
    question = metadata["open-question"]["id"] if "open-question" in metadata else None
    rules = _inline_rules(model, question)
    if args:
        if args[0] == question:
            raise ValueError(f"Open question {question!r} has no agreed result")
        result = _read_case(rules, args[0])
    else:
        result = [
            {"rule": rule, "cases": list(config["cases"])}
            for rule, config in rules.items()
        ]
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    try:
        _main(sys.argv[1:])
    except (OSError, ValueError) as error:
        sys.exit(str(error))
    except (KeyError, TypeError) as error:
        sys.exit(f"Invalid inline specification in architecture.json ({error})")
