import subprocess
import unittest
from pathlib import Path

import yaml

WORKFLOWS = Path(__file__).resolve().parents[2] / ".github/workflows"
WORKFLOW = WORKFLOWS / "ci.yml"
JOBS = yaml.safe_load(WORKFLOW.read_text())["jobs"]


def triggers(name):
    document = yaml.safe_load((WORKFLOWS / name).read_text())
    return document.get("on", document.get(True))


class CIWorkflowTest(unittest.TestCase):
    def test_jobs_stay_on_the_supported_hosted_release(self):
        for job in ("checks", "backend"):
            self.assertEqual(JOBS[job]["runs-on"], "ubuntu-24.04")

    def test_required_checks_run_for_merge_queue_groups(self):
        for name in ("ci.yml", "pr-metadata.yml"):
            with self.subTest(workflow=name):
                self.assertIn("merge_group", triggers(name))

    def test_missing_skipped_or_failed_jobs_cannot_pass_the_verdict(self):
        verdict = JOBS["backend-suite"]
        self.assertEqual(verdict["if"], "always()")
        self.assertCountEqual(verdict["needs"], ["checks", "backend"])
        (step,) = verdict["steps"]
        self.assertEqual(
            step["env"], {"CHECKS": "${{ needs.checks.result }}", "BACKEND": "${{ needs.backend.result }}"}
        )

        def passes(checks, backend):
            result = subprocess.run(["bash", "-ec", step["run"]], env={"CHECKS": checks, "BACKEND": backend})
            return result.returncode == 0

        self.assertTrue(passes("success", "success"))
        for checks, backend in (
            ("", "success"),
            ("success", "skipped"),
            ("failure", "success"),
            ("success", "cancelled"),
        ):
            with self.subTest(checks=checks, backend=backend):
                self.assertFalse(passes(checks, backend))
