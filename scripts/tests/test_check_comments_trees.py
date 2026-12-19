#!/usr/bin/env python3

from __future__ import annotations

import unittest
from pathlib import Path

from gate_loader import load_gate

ROOT = Path(__file__).resolve().parent.parent.parent
gate = load_gate("check-comments.py")


class EverySourceFileIsReachedByATree(unittest.TestCase):

    def test_native_templates_and_tests_are_scanned_and_do_not_treat_urls_as_comments(self):
        scanned = {
            path.resolve()
            for tree, extensions, recurse in gate.TREES
            for path in gate.files_in(tree, extensions, recurse)
        }
        for relative in (
            "mobile/plugins/native/LedovaHTTPRequestHandler.m",
            "mobile/native-tests/ios/LedovaNetworkTests.m",
        ):
            self.assertIn(ROOT / relative, scanned)
        scanner = gate.FINDERS[".m"]
        self.assertEqual(
            scanner(
                '#import <React/RCTHTTPRequestHandler.h>\n#if DEBUG\nNSString *url = @"http://localhost/";\n#endif\n'
            ),
            [],
        )
        self.assertEqual(scanner('NSString *url = @"https://localhost/"; // forbidden\n'), [(1, "// forbidden", False)])


if __name__ == "__main__":
    unittest.main()
