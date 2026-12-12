#!/usr/bin/env python3
"""Fail when an API error response would carry an exception's own text.

The rule and its scope are stated in docs/engineering/gates.md under "The error body
gate". This script is the mechanical half of that rule; keep the two in step.

The subclass set is collected from the source rather than listed here, following
`APIException` through subclassing, so a new exception module is covered without
an edit.
"""

from __future__ import annotations

import argparse
import ast
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"

SERVES_EXCEPTION_TEXT = "serves-exception-text"
SERVES_EXCEPTION_TEXT_TO_A_FIELD = "serves-exception-text-to-a-field"

RULES = {
    SERVES_EXCEPTION_TEXT: (
        "builds an API error body from a caught exception's text, so the response carries whatever "
        "the underlying library chose to say. Raise the exception bare - it has a default_detail - "
        "and log the diagnostic instead."
    ),
    SERVES_EXCEPTION_TEXT_TO_A_FIELD: (
        "hands a caught exception's text to a model method that writes a field a client-facing "
        "serializer exposes, so the response carries it in a 200 body rather than an error one. "
        "Pass a fixed note and keep the diagnostic in the log and on the operator-facing record."
    ),
}


def api_exception_names() -> set[str]:
    found: set[str] = set()
    edges: list[tuple[str, str]] = []

    for path in sorted(BACKEND.rglob("*.py")):
        if "migrations" in path.parts:
            continue
        try:
            tree = ast.parse(path.read_text())
        except SyntaxError:
            continue
        for node in ast.walk(tree):
            if not isinstance(node, ast.ClassDef):
                continue
            for base in node.bases:
                rendered = ast.unparse(base)
                if rendered.split(".")[-1] == "APIException":
                    found.add(node.name)
                else:
                    edges.append((node.name, rendered.split(".")[-1]))

    widened = True
    while widened:
        widened = False
        for child, base in edges:
            if base in found and child not in found:
                found.add(child)
                widened = True
    return found


def helpers_that_build_an_exception(subclasses: set[str]) -> dict[str, list[tuple[list[str], set[str]]]]:
    """Functions that construct an APIException subclass, and which parameters reach it.

    One entry per name, each a list of variants, because two functions can share a
    name with different signatures. A call is a finding when the caught value lands
    on a tainting parameter of any variant.
    """
    helpers: dict[str, list[tuple[list[str], set[str]]]] = {}
    for path in sorted(BACKEND.rglob("*.py")):
        parts = path.relative_to(BACKEND).parts
        if "migrations" in parts or "tests" in parts:
            continue
        try:
            tree = ast.parse(path.read_text())
        except SyntaxError:
            continue
        for node in ast.walk(tree):
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            ordered = [argument.arg for argument in node.args.args]
            if ordered and ordered[0] in {"self", "cls"}:
                ordered = ordered[1:]
            ordered += [argument.arg for argument in node.args.kwonlyargs]
            if not ordered:
                continue
            tainting: set[str] = set()
            for call in ast.walk(node):
                if not (isinstance(call, ast.Call) and isinstance(call.func, ast.Name)):
                    continue
                if call.func.id not in subclasses:
                    continue
                for argument in list(call.args) + [k.value for k in call.keywords]:
                    tainting.update(parameter for parameter in ordered if _derives_from(argument, parameter, set()))
            if tainting:
                helpers.setdefault(node.name, []).append((ordered, tainting))
    return helpers


def _lands_on_a_tainting_parameter(statement: ast.Call, variants, caught: str, tainted: set[str]) -> bool:
    for ordered, tainting in variants:
        for index, argument in enumerate(statement.args):
            if index >= len(ordered) or ordered[index] not in tainting:
                continue
            if _derives_from(argument, caught, tainted):
                return True
        for keyword in statement.keywords:
            if keyword.arg not in tainting:
                continue
            if _derives_from(keyword.value, caught, tainted):
                return True
    return False


def fields_each_model_exposes() -> dict[str, set[str]]:
    exposed: dict[str, set[str]] = {}
    for path in sorted(BACKEND.rglob("serializers/*.py")):
        try:
            tree = ast.parse(path.read_text())
        except SyntaxError:
            continue
        for outer in ast.walk(tree):
            if not isinstance(outer, ast.ClassDef):
                continue
            for meta in outer.body:
                if not (isinstance(meta, ast.ClassDef) and meta.name == "Meta"):
                    continue
                model = None
                named: set[str] = set()
                for statement in meta.body:
                    if not isinstance(statement, ast.Assign):
                        continue
                    targets = {t.id for t in statement.targets if isinstance(t, ast.Name)}
                    if "model" in targets:
                        model = ast.unparse(statement.value).split(".")[-1]
                    if "fields" in targets:
                        named |= {
                            element.value
                            for element in ast.walk(statement.value)
                            if isinstance(element, ast.Constant) and isinstance(element.value, str)
                        }
                if model:
                    exposed.setdefault(model, set()).update(named)
    return exposed


def note_methods_a_client_reads() -> set[str]:
    served = fields_each_model_exposes()
    models: dict[str, ast.ClassDef] = {}
    for path in sorted(BACKEND.rglob("models/*.py")):
        try:
            tree = ast.parse(path.read_text())
        except SyntaxError:
            continue
        models.update({node.name: node for node in ast.walk(tree) if isinstance(node, ast.ClassDef)})

    changed = True
    while changed:
        changed = False
        for name, model in models.items():
            for base in model.bases:
                parent = ast.unparse(base).split(".")[-1]
                added = served.get(name, set()) - served.get(parent, set())
                if parent in models and added:
                    served.setdefault(parent, set()).update(added)
                    changed = True

    methods: set[str] = set()
    candidates = []
    for name, model in models.items():
        fields = served.get(name, set())
        if not fields:
            continue
        for node in model.body:
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            tainted = {arg.arg for arg in [*node.args.posonlyargs, *node.args.args, *node.args.kwonlyargs]} - {"self", "cls"}
            if not tainted:
                continue
            assignments = [statement for statement in ast.walk(node) if isinstance(statement, ast.Assign)]
            changed = True
            while changed:
                before = set(tainted)
                for statement in assignments:
                    if _derives_from(statement.value, "", tainted):
                        tainted.update(target.id for target in statement.targets if isinstance(target, ast.Name))
                changed = tainted != before
            candidates.append((node, tainted))
            for statement in assignments:
                written = {
                    target.attr for target in statement.targets
                    if isinstance(target, ast.Attribute) and isinstance(target.value, ast.Name)
                    and target.value.id == "self"
                }
                if written & fields and _derives_from(statement.value, "", tainted):
                    methods.add(node.name)

    changed = True
    while changed:
        before = set(methods)
        for node, tainted in candidates:
            for call in ast.walk(node):
                if not isinstance(call, ast.Call) or not isinstance(call.func, ast.Attribute):
                    continue
                if not isinstance(call.func.value, ast.Name) or call.func.value.id not in {"self", "cls"}:
                    continue
                arguments = [*call.args, *(keyword.value for keyword in call.keywords)]
                if call.func.attr in methods and any(_derives_from(value, "", tainted) for value in arguments):
                    methods.add(node.name)
        changed = methods != before
    return methods


def _derives_from(node: ast.AST, caught: str, tainted: set[str]) -> bool:
    return any(isinstance(child, ast.Name) and (child.id == caught or child.id in tainted) for child in ast.walk(node))


def _tainted_locals(handler: ast.ExceptHandler, caught: str) -> set[str]:
    tainted: set[str] = set()
    for statement in ast.walk(handler):
        if not isinstance(statement, ast.Assign):
            continue
        if _derives_from(statement.value, caught, tainted):
            for target in statement.targets:
                if isinstance(target, ast.Name):
                    tainted.add(target.id)
    return tainted


def _handlers_in(scope: ast.AST) -> list[ast.ExceptHandler]:
    return [node for node in ast.walk(scope) if isinstance(node, ast.ExceptHandler) and node.name]


def _called_name(func: ast.AST) -> str:
    if isinstance(func, ast.Name):
        return func.id
    if isinstance(func, ast.Attribute):
        return func.attr
    return ""


def _call_findings(scope, caught, tainted, subclasses, notes, helpers, relative) -> list[str]:
    findings: list[str] = []
    for statement in ast.walk(scope):
        if not isinstance(statement, ast.Call):
            continue
        arguments = list(statement.args) + [k.value for k in statement.keywords]
        carries = any(_derives_from(argument, caught, tainted) for argument in arguments)
        called = _called_name(statement.func)
        if called in helpers and _lands_on_a_tainting_parameter(statement, helpers[called], caught, tainted):
            findings.append(f"{relative}:{statement.lineno} {called}({caught}): {SERVES_EXCEPTION_TEXT}")
            continue
        if not carries:
            continue
        if isinstance(statement.func, ast.Name) and statement.func.id in subclasses:
            findings.append(
                f"{relative}:{statement.lineno} {statement.func.id}({caught}): {SERVES_EXCEPTION_TEXT}"
            )
        elif isinstance(statement.func, ast.Attribute) and statement.func.attr in notes:
            receiver = f"{ast.unparse(statement.func.value)}.{statement.func.attr}"
            findings.append(f"{relative}:{statement.lineno} {receiver}({caught}): {SERVES_EXCEPTION_TEXT_TO_A_FIELD}")
    return findings


def findings_in(tree, subclasses, notes, helpers, relative) -> list[str]:
    findings: list[str] = []
    scopes = [tree] + [node for node in ast.walk(tree) if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))]
    for scope in scopes:
        for handler in _handlers_in(scope):
            caught = handler.name
            tainted = _tainted_locals(handler, caught)
            target = scope if tainted and scope is not tree else handler
            findings.extend(_call_findings(target, caught, tainted, subclasses, notes, helpers, relative))
    return list(dict.fromkeys(findings))


def scan() -> tuple[list[str], int]:
    subclasses = api_exception_names()
    notes = note_methods_a_client_reads()
    helpers = helpers_that_build_an_exception(subclasses)
    findings: list[str] = []
    checked = 0

    for path in sorted(BACKEND.rglob("*.py")):
        parts = path.relative_to(BACKEND).parts
        if "migrations" in parts or "tests" in parts:
            continue
        checked += 1
        try:
            tree = ast.parse(path.read_text())
        except SyntaxError:
            continue
        findings += findings_in(tree, subclasses, notes, helpers, path.relative_to(ROOT))

    return findings, checked


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--explain", action="store_true")
    if parser.parse_args().explain:
        for rule, explanation in RULES.items():
            print(f"{rule}: {explanation}")
        return 0

    findings, checked = scan()

    if findings:
        print(f"Caller-visible text built from an exception ({len(findings)}):\n", file=sys.stderr)
        for finding in findings:
            print(f"  {finding}", file=sys.stderr)
        for rule, explanation in RULES.items():
            if any(finding.endswith(rule) for finding in findings):
                print(f"\n  {rule}: {explanation}", file=sys.stderr)
        print(
            '\nThe rule and its scope are in docs/engineering/gates.md, "The error body gate".',
            file=sys.stderr,
        )
        return 1

    print(f"No API error body and no client-read field carries an exception's text, in {checked} files.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
