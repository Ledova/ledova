#!/usr/bin/env python3
"""Fail when a view returns a serializer the generated schema does not know about.

The rule and its scope are stated in docs/engineering/gates.md under "The schema
response gate". This script is the mechanical half of that rule; keep the two in
step.

drf-spectacular infers an operation's response from `get_serializer_class()`. A
view that builds its own `Response` with a different serializer is documented as
returning the wrong shape, and every consumer that trusts the schema inherits the
error - including the API type drift gate, which cannot tell a schema defect from
a type defect and would record the former as the latter.

So: a view method that returns `Response(XSerializer(...).data)`, or a dict whose
values include one, must carry an `@extend_schema` naming the shape it actually
returns. Naming it is enough; the gate does not verify that the declaration is
accurate, because that is not decidable from syntax. What it decides is that
somebody stated something, which is the difference between a wrong answer and no
answer.

The rule is deliberately narrow. `Response(serializer.data)` where `serializer`
came from `self.get_serializer(...)` is exactly what the generator already
infers, so it is not a finding. Neither is a bare `Response(some_dict)` - that
shape says nothing about a serializer and is covered by the second rule below.

Second rule: an action that declares no serializer the generator can find must
say so. `@extend_schema(responses=...)` states the shape; `@extend_schema(exclude=True)`
states that the endpoint is deliberately absent. Either is an answer; silence is
what leaves a hole in the schema shaped exactly like an endpoint that does not
exist.
"""

from __future__ import annotations

import argparse
import ast
import re
import sys
from pathlib import Path
from typing import NamedTuple

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"

# ast.AsyncFunctionDef is not a subclass of ast.FunctionDef, so walking only the
# latter makes every async view method invisible to every rule below.
DEFINITIONS = (ast.FunctionDef, ast.AsyncFunctionDef)

HAND_BUILT = "hand-built-response"
UNDECLARED = "undeclared-action"
INERT = "inert-declaration"

RULES = {
    HAND_BUILT: (
        "returns a serializer the generator does not infer, so the schema documents the wrong "
        "shape. Add @extend_schema(responses=...) naming what it returns."
    ),
    UNDECLARED: (
        "is an action the generator cannot find a serializer for, so it is missing from the "
        "schema entirely. Add @extend_schema(responses=...), or exclude=True if it is "
        "deliberately absent."
    ),
    INERT: (
        "carries @extend_schema below @action, where it has no effect. Decorators apply "
        "bottom-up and drf-spectacular reads the outermost, so @extend_schema must sit "
        "above @action."
    ),
}


class Summary(NamedTuple):
    declared: bool
    inert: bool
    action: bool
    serializers: frozenset[str]
    builds_dict: bool
    helpers: frozenset[str]


def _decorator_flags(node: ast.AST) -> tuple[bool, bool, bool]:
    names = [
        ast.unparse(decorator.func if isinstance(decorator, ast.Call) else decorator)
        for decorator in node.decorator_list
    ]
    schema = next((i for i, name in enumerate(names) if "extend_schema" in name), None)
    action = next((i for i, name in enumerate(names) if name.endswith("action")), None)
    declared = any(
        isinstance(decorator, ast.Call)
        and "extend_schema" in ast.unparse(decorator.func)
        and any(keyword.arg in ("responses", "exclude") for keyword in decorator.keywords)
        for decorator in node.decorator_list
    )
    return declared, schema is not None and action is not None and action < schema, action is not None


def declares_schema(node: ast.AST) -> bool:
    """An @extend_schema that names neither responses nor exclude says nothing about the body."""
    return _decorator_flags(node)[0]


def _body_summary(node: ast.AST) -> tuple[frozenset[str], bool, frozenset[str]]:
    nodes = list(ast.walk(node))
    held: dict[str, str] = {}
    for statement in nodes:
        if not isinstance(statement, ast.Assign) or not isinstance(statement.value, ast.Call):
            continue
        called = statement.value.func
        if not isinstance(called, ast.Name) or not called.id.endswith("Serializer"):
            continue
        for target in statement.targets:
            if isinstance(target, ast.Name):
                held[target.id] = called.id
    serializers: set[str] = set()
    helpers: set[str] = set()
    builds_dict = False
    for statement in nodes:
        if not isinstance(statement, ast.Call):
            continue
        if isinstance(statement.func, ast.Name) and statement.func.id == "Response":
            if (
                not builds_dict
                and statement.args
                and _successful(statement)
                and isinstance(statement.args[0], ast.Dict)
                and statement.args[0].keys
            ):
                builds_dict = True
            for inner in ast.walk(statement):
                if isinstance(inner, ast.Call) and isinstance(inner.func, ast.Name):
                    if inner.func.id.endswith("Serializer"):
                        serializers.add(inner.func.id)
                elif isinstance(inner, ast.Attribute) and isinstance(inner.value, ast.Name):
                    serializer = held.get(inner.value.id)
                    if serializer and inner.attr == "data":
                        serializers.add(serializer)
        elif (
            isinstance(statement.func, ast.Attribute)
            and isinstance(statement.func.value, ast.Name)
            and statement.func.value.id == "self"
            and statement.func.attr.startswith("_")
        ):
            helpers.add(statement.func.attr)
    return frozenset(serializers), builds_dict, frozenset(helpers)


def serializers_returned(node: ast.AST) -> set[str]:
    """Serializer classes a Response(...) in this method renders.

    Both spellings count: instantiated inside the call, and instantiated into a
    local first. The second is not a rarer shape - CompanyViewSet.create uses it -
    and a gate that only sees the first reports the tidier code and misses the
    other.
    """
    return set(_body_summary(node)[0])


def _successful(call: ast.Call) -> bool:
    """A Response(...) with no status, or a 2xx one. Error paths are not the contract."""
    for keyword in call.keywords:
        if keyword.arg != "status":
            continue
        source = ast.unparse(keyword.value)
        named = re.search(r"HTTP_(\d)", source)
        if named:
            return named.group(1) == "2"
        if source.isdigit():
            return source.startswith("2")
        # A status the gate cannot read is not evidence the path is an error path,
        # so it counts as the contract and is reported rather than skipped.
        return True
    return True


def summarize(node: ast.AST) -> Summary:
    declared, inert, action = _decorator_flags(node)
    serializers, builds_dict, helpers = _body_summary(node)
    return Summary(declared, inert, action, serializers, builds_dict, helpers)


def scan() -> tuple[list[str], int]:
    findings: list[str] = []
    checked = 0

    for path in sorted(BACKEND.rglob("*.py")):
        parts = path.relative_to(BACKEND).parts
        if "views" not in parts and path.name != "views.py":
            continue
        if "tests" in parts or "migrations" in parts:
            continue

        checked += 1
        tree = ast.parse(path.read_text())
        relative = path.relative_to(ROOT)

        methods = [n for n in ast.walk(tree) if isinstance(n, DEFINITIONS)]
        by_name = {n.name: n for n in methods}
        summaries = {n: summarize(n) for n in methods}

        for node in methods:
            summary = summaries[node]
            if summary.inert:
                findings.append(f"{relative}:{node.lineno} {node.name}: {INERT}")
                continue
            if node.name.startswith("_"):
                # A private helper serves no route. What it returns is attributed
                # to the routable methods that call it, which are what the schema
                # documents.
                continue
            if summary.declared:
                continue
            returned = set(summary.serializers)
            for helper in summary.helpers:
                target = by_name.get(helper)
                if target is not None:
                    returned |= summaries[target].serializers
            if returned:
                findings.append(
                    f"{relative}:{node.lineno} {node.name} returns "
                    f"{', '.join(sorted(returned))}: {HAND_BUILT}"
                )
                continue

            builds = summary.builds_dict or any(
                summaries[by_name[helper]].builds_dict for helper in summary.helpers if helper in by_name
            )
            if builds and summary.action:
                findings.append(
                    f"{relative}:{node.lineno} {node.name} returns a literal body: {UNDECLARED}"
                )

    return findings, checked


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--explain", action="store_true")
    arguments = parser.parse_args()

    if arguments.explain:
        for rule, explanation in RULES.items():
            print(f"{rule}: {explanation}")
        return 0

    findings, checked = scan()

    if findings:
        print(f"Views whose response the schema does not know ({len(findings)}):\n", file=sys.stderr)
        for finding in findings:
            print(f"  {finding}", file=sys.stderr)
        print("", file=sys.stderr)
        for rule in sorted({finding.rsplit(": ", 1)[1] for finding in findings}):
            print(f"  {rule}: {RULES[rule]}", file=sys.stderr)
        print(
            '\nThe rule and its scope are in docs/engineering/gates.md, "The schema response gate".',
            file=sys.stderr,
        )
        return 1

    print(f"Schema response declarations checked in {checked} files.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
