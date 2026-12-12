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

        def npm_validator(report):
            return AUDIT.npm_findings(report, {("uuid", "GHSA-w5hq-g745-h8pq")})

        for report, validator, status in (
            (npm, npm_validator, 1),
            (pip, AUDIT.pip_findings, 0),
        ):
            with self.subTest(report=report):
                result = subprocess.CompletedProcess([], status, json.dumps(report), "")
                with patch.object(
                    AUDIT.subprocess, "run", return_value=result
                ), contextlib.redirect_stdout(io.StringIO()):
                    AUDIT.audit(
                        ["synthetic-auditor"], SCRIPT.parent, validator, "synthetic"
                    )
                for exit_code, output in (
                    (2, json.dumps(report)),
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
                with self.assertRaises(AUDIT.AuditFailure):
                    npm_validator(changed)
        for accepted in (set(), AUDIT.MOBILE_ACCEPTED):
            with self.assertRaises(AUDIT.AuditFailure):
                AUDIT.npm_findings(npm, accepted)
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
        with patch.object(
            AUDIT.subprocess, "run", side_effect=OSError
        ), contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(AUDIT.main(["node"]), 1)


if __name__ == "__main__":
    unittest.main()
