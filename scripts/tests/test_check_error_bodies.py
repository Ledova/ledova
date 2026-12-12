#!/usr/bin/env python3

from __future__ import annotations

import ast
import importlib.util
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent.parent / "check-error-bodies.py"
_spec = importlib.util.spec_from_file_location("check_error_bodies", SCRIPT)
gate = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gate)


def findings(source: str):
    return gate.findings_in(ast.parse(source), {"RegisterChangeConflict"}, set(), {}, Path("service.py"))


class AnExceptionsTextReachingTheBody(unittest.TestCase):

    def test_another_call_does_not_hide_exception_text_beside_it(self):
        source = (
            "try:\n    x()\nexcept Exception as e:\n"
            "    raise RegisterChangeConflict(f\"{message()}: {e}\")\n"
        )

        self.assertEqual(len(findings(source)), 1)


class WhatIsNotAFinding(unittest.TestCase):

    def test_a_fixed_message(self):
        self.assertEqual(
            findings(
                'try:\n    x()\nexcept Exception as e:\n    raise RegisterChangeConflict("It failed.") from e\n'
            ),
            [],
        )


if __name__ == "__main__":
    unittest.main()
