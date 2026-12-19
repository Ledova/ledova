import sys
import time
import unittest

from gate_loader import load_gate

gate = load_gate("check-ci-budget.py")


class CIBudgetTest(unittest.TestCase):
    def test_step_within_budget_keeps_its_exit_code(self):
        self.assertEqual(gate.main(["--minutes", "1", "--", sys.executable, "-c", "pass"]), 0)
        self.assertEqual(gate.main(["--minutes", "1", "--", sys.executable, "-c", "raise SystemExit(3)"]), 3)

    def test_overrunning_step_is_stopped_and_fails(self):
        started = time.monotonic()
        code = gate.main(["--minutes", "0.01", "--", sys.executable, "-c", "import time; time.sleep(30)"])
        self.assertEqual(code, 1)
        self.assertLess(time.monotonic() - started, 10)
