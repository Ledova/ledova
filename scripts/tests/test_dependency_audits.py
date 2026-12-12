import contextlib
import copy
import importlib.util
import io
import json
import subprocess
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / "audit-dependencies.py"
SPEC = importlib.util.spec_from_file_location("dependency_audits", SCRIPT)
AUDIT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(AUDIT)


class DependencyAuditTest(unittest.TestCase):
    def test_only_recorded_exceptions_survive_new_findings_and_failed_tools(self):
        npm = {
            "auditReportVersion": 2,
            "metadata": {
                "dependencies": {"total": 2},
                "vulnerabilities": {
                    "info": 0,
                    "low": 2,
                    "moderate": 0,
                    "high": 0,
                    "critical": 0,
                    "total": 2,
                },
            },
            "vulnerabilities": {
                "uuid": {
                    "name": "uuid",
                    "severity": "low",
                    "via": [
                        {
                            "name": "uuid",
                            "severity": "low",
                            "url": "https://github.com/advisories/GHSA-w5hq-g745-h8pq",
                        }
                    ],
                },
                "xcode": {
                    "name": "xcode",
                    "severity": "low",
                    "via": ["uuid"],
                },
            },
        }
        pip = {
            "dependencies": [{"name": "django", "version": "6.1", "vulns": []}],
            "fixes": [],
        }

        for report, validator, status in (
            (npm, AUDIT.npm_findings, 1),
            (pip, AUDIT.pip_findings, 0),
        ):
            with self.subTest(report=report):
                result = subprocess.CompletedProcess([], status, json.dumps(report), "")
                with patch.object(AUDIT.subprocess, "run", return_value=result):
                    AUDIT.audit(
                        ["synthetic-auditor"], SCRIPT.parent, validator, "synthetic"
                    )
                for exit_code, output in (
                    (2, json.dumps(report)),
                    (1 - status, json.dumps(report)),
                    (1, ""),
                    (0, "{}"),
                    (0, "not json"),
                ):
                    with self.subTest(exit_code=exit_code, output=output):
                        result = subprocess.CompletedProcess(
                            [], exit_code, output, "synthetic failure"
                        )
                        with patch.object(AUDIT.subprocess, "run", return_value=result):
                            with self.assertRaises(
                                (AUDIT.AuditFailure, KeyError, ValueError)
                            ):
                                AUDIT.audit(
                                    ["synthetic-auditor"],
                                    SCRIPT.parent,
                                    validator,
                                    "synthetic",
                                )
        clean = copy.deepcopy(npm)
        clean["metadata"]["vulnerabilities"].update(low=0, total=0)
        clean["vulnerabilities"].clear()

        def run_node(*reports):
            results = [
                subprocess.CompletedProcess(
                    [], int(bool(report["vulnerabilities"])), json.dumps(report), ""
                )
                for report in reports
            ]
            with (
                patch.object(AUDIT.subprocess, "run", side_effect=results) as run,
                contextlib.redirect_stdout(io.StringIO()) as output,
                contextlib.redirect_stderr(io.StringIO()),
            ):
                status = AUDIT.main(["node"])
            return status, output.getvalue(), run.call_args_list

        status, output, calls = run_node(clean, clean, clean, npm)
        self.assertEqual(status, 0)
        self.assertIn("mobile development only: 1", output)
        self.assertIn("uuid GHSA-w5hq-g745-h8pq", output)
        self.assertEqual(
            [(call.kwargs["cwd"], call.args[0][2]) for call in calls],
            [
                (AUDIT.ROOT, "--include=dev"),
                (AUDIT.ROOT / "site", "--include=dev"),
                (AUDIT.ROOT / "mobile", "--omit=dev"),
                (AUDIT.ROOT / "mobile", "--include=dev"),
            ],
        )
        for reports in ((npm,), (clean, npm), (clean, clean, npm)):
            self.assertEqual(run_node(*reports)[0], 1)
        accepted = {("uuid", "GHSA-w5hq-g745-h8pq")}
        with patch.object(AUDIT, "MOBILE_ACCEPTED", accepted):
            status, output, _ = run_node(clean, clean, npm, npm)
            self.assertEqual(status, 0)
            self.assertIn("mobile development only: 0", output)
            self.assertEqual(output.count("uuid GHSA-w5hq-g745-h8pq"), 1)
            self.assertEqual(run_node(clean, clean, npm, clean)[0], 1)
        for package, identifier, severity in (
            ("uuid", "GHSA-cfgh-jmpq-rvwx", "low"),
            ("different-package", "GHSA-w5hq-g745-h8pq", "low"),
            ("uuid", "GHSA-w5hq-g745-h8pq", "critical"),
        ):
            changed = copy.deepcopy(npm)
            changed["vulnerabilities"]["uuid"]["via"][0].update(
                name=package,
                severity=severity,
                url=f"https://github.com/advisories/{identifier}",
            )
            if package != "uuid":
                renamed = changed["vulnerabilities"].pop("uuid")
                renamed["name"] = package
                changed["vulnerabilities"][package] = renamed
                changed["vulnerabilities"]["xcode"]["via"] = [package]
            with self.subTest(
                package=package, identifier=identifier, severity=severity
            ):
                with patch.object(AUDIT, "MOBILE_ACCEPTED", accepted):
                    self.assertEqual(run_node(clean, clean, changed)[0], 1)
                if severity == "critical":
                    self.assertEqual(run_node(clean, clean, clean, changed)[0], 1)
        for package, identifier in (
            ("pytest", "PYSEC-2026-1845"),
            ("different-package", "PYSEC-2026-new"),
        ):
            changed = copy.deepcopy(pip)
            changed["dependencies"][0]["name"] = package
            changed["dependencies"][0]["vulns"] = [{"id": identifier}]
            with self.subTest(package=package, identifier=identifier):
                with self.assertRaises(AUDIT.AuditFailure):
                    AUDIT.pip_findings(changed)
        with (
            patch.object(AUDIT.subprocess, "run", side_effect=OSError),
            contextlib.redirect_stderr(io.StringIO()),
        ):
            self.assertEqual(AUDIT.main(["node"]), 1)


if __name__ == "__main__":
    unittest.main()
