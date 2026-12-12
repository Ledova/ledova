import argparse
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEVERITIES = {"info", "low", "moderate", "high", "critical"}
MOBILE_ACCEPTED = {
    ("glob", "GHSA-c6wh-w8c3-cv3g"),
    ("image-size", "GHSA-5p2g-fcmc-qvqq"),
    ("image-size", "GHSA-w3rx-r6r6-pgpr"),
    ("minimatch", "GHSA-c859-jr93-m5j4"),
    ("minimatch", "GHSA-g3hv-75wg-m249"),
    ("postcss", "GHSA-6g55-p6wh-862q"),
    ("postcss", "GHSA-fxqj-rqcc-2cmp"),
    ("postcss", "GHSA-qx2v-qp2m-jg93"),
    ("postcss", "GHSA-r28c-9q8g-f849"),
    ("tar", "GHSA-25mm-r35j-6hgm"),
    ("tar", "GHSA-343g-5v7x-x325"),
    ("tar", "GHSA-3wwj-8j6r-q339"),
    ("tar", "GHSA-4pf9-5fpx-xmr6"),
    ("tar", "GHSA-5qxq-cgm8-6j7r"),
    ("tar", "GHSA-6wwr-g865-f46r"),
    ("tar", "GHSA-72fp-85cc-g945"),
    ("tar", "GHSA-7c32-79xj-j3jp"),
    ("tar", "GHSA-9239-v992-p74f"),
    ("tar", "GHSA-98v3-7xjr-fg83"),
    ("tar", "GHSA-9hmx-4f52-v64x"),
    ("tar", "GHSA-ffhw-4r4q-5cwv"),
    ("tar", "GHSA-gvrf-jx37-rjv5"),
    ("tar", "GHSA-hqgx-p3r3-2cfg"),
    ("tar", "GHSA-jmj2-9c5q-vw73"),
    ("tar", "GHSA-mhqm-9wj8-w7r4"),
    ("tar", "GHSA-mpg7-vg3p-wc3m"),
    ("tar", "GHSA-p96f-8xj2-g85p"),
    ("tar", "GHSA-qv2w-fc3h-pm27"),
    ("tar", "GHSA-rgjp-p5j7-w36x"),
    ("tar", "GHSA-wpwg-r92p-fjjh"),
    ("tar", "GHSA-xm6h-2993-3ch9"),
}
BACKEND_ACCEPTED: set[tuple[str, str]] = set()


class AuditFailure(RuntimeError):
    pass


def require(condition, message="Malformed or incomplete dependency audit report"):
    if not condition:
        raise AuditFailure(message)


def npm_findings(report):
    require(report["auditReportVersion"] == 2 and "error" not in report)
    vulnerabilities = report["vulnerabilities"]
    counts = report["metadata"]["vulnerabilities"]
    total = report["metadata"]["dependencies"]["total"]
    require(type(total) is int and total > 0)
    require(isinstance(vulnerabilities, dict) and isinstance(counts, dict))
    require(
        all(
            type(counts[level]) is int and counts[level] >= 0
            for level in SEVERITIES | {"total"}
        )
    )
    require(counts["critical"] == 0, "Critical npm advisory refused")
    findings = set()
    references = {}
    direct = set()
    for name, item in vulnerabilities.items():
        require(re.fullmatch(r"\S+", name))
        require(item["name"] == name and item["severity"] in SEVERITIES)
        require(
            item["severity"] != "critical", f"Critical npm advisory refused: {name}"
        )
        require(isinstance(item["via"], list) and item["via"])
        references[name] = set()
        for advisory in item["via"]:
            if isinstance(advisory, str):
                require(advisory in vulnerabilities)
                references[name].add(advisory)
                continue
            require(isinstance(advisory, dict) and advisory["name"] == name)
            require(advisory["severity"] in SEVERITIES)
            require(
                advisory["severity"] != "critical",
                f"Critical npm advisory refused: {name}",
            )
            match = re.fullmatch(
                r"https://github.com/advisories/(GHSA-[23456789cfghjmpqrvwx]{4}(?:-[23456789cfghjmpqrvwx]{4}){2})",
                advisory["url"],
            )
            require(match is not None)
            findings.add((name, match[1]))
            direct.add(name)
    actual = Counter(item["severity"] for item in vulnerabilities.values())
    require(all(counts[level] == actual[level] for level in SEVERITIES))
    require(counts["total"] == len(vulnerabilities))
    resolved = set(direct)
    while True:
        added = {
            name for name, targets in references.items() if targets & resolved
        } - resolved
        if not added:
            break
        resolved.update(added)
    require(resolved == set(vulnerabilities))
    return findings


def pip_findings(report):
    require("error" not in report)
    dependencies = report["dependencies"]
    require(isinstance(dependencies, list) and dependencies)
    findings = set()
    for dependency in dependencies:
        require(isinstance(dependency["name"], str) and dependency["name"])
        require(isinstance(dependency["version"], str) and dependency["version"])
        require(
            "skip_reason" not in dependency and isinstance(dependency["vulns"], list)
        )
        for advisory in dependency["vulns"]:
            finding = (dependency["name"], advisory["id"])
            require(
                finding in BACKEND_ACCEPTED,
                f"Unaccepted Python advisory: {finding[0]} {finding[1]}",
            )
            findings.add(finding)
    return findings


def audit(arguments, cwd, validator, name):
    result = subprocess.run(
        arguments, cwd=cwd, capture_output=True, text=True, timeout=300
    )
    require(
        result.returncode in (0, 1),
        f"Dependency audit tool failed: {name} (exit {result.returncode})",
    )
    findings = validator(json.loads(result.stdout))
    require(
        result.returncode == bool(findings),
        f"Dependency audit status disagrees with its report: {name}",
    )
    return findings


def report(name, findings):
    print(f"Dependency audit {name}: {len(findings)}", flush=True)
    for package, identifier in sorted(findings):
        print(f"  {package} {identifier}", flush=True)


def audit_node(npm):
    def scan(name, scope):
        return audit(
            [npm, "audit", scope, "--audit-level=info", "--json"],
            ROOT if name == "root" else ROOT / name,
            npm_findings,
            name,
        )

    def check(name, findings, accepted):
        unexpected = findings - accepted
        if unexpected:
            report(f"{name} unaccepted", unexpected)
            raise AuditFailure(f"Unaccepted npm advisory in {name}")
        report(name, findings)

    for name in ("root", "site"):
        check(name, scan(name, "--include=dev"), set())
    production = scan("mobile", "--omit=dev")
    check("mobile production", production, MOBILE_ACCEPTED)
    full = scan("mobile", "--include=dev")
    require(production <= full, "Mobile dependency audit reports disagree")
    report("mobile development only", full - production)


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Refuse dependency advisories outside fixed accepted exceptions"
    )
    parser.add_argument("kind", choices=("node", "backend"))
    parser.add_argument("--npm", default="npm")
    args = parser.parse_args(argv)
    try:
        if args.kind == "node":
            audit_node(args.npm)
        else:
            findings = audit(
                [
                    sys.executable,
                    "-m",
                    "pip_audit",
                    "--strict",
                    "-r",
                    str(ROOT / "backend/requirements.txt"),
                    "--format=json",
                    "--progress-spinner=off",
                ],
                ROOT,
                pip_findings,
                "backend",
            )
            report("backend", findings)
        return 0
    except AuditFailure as error:
        print(str(error), file=sys.stderr)
    except (OSError, subprocess.SubprocessError):
        print("Dependency audit tool could not complete", file=sys.stderr)
    except (KeyError, TypeError, ValueError):
        print("Malformed or missing dependency audit output", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
