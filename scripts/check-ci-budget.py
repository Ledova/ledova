#!/usr/bin/env python3
"""Run one CI step under a wall-clock budget and fail when it overruns.

The rule is stated in docs/engineering/gates.md under "The CI time budget gate":
the time a step takes is the limit on test growth, not a count of cases. This
script is the mechanical half of that rule; keep the two in step.

Usage: check-ci-budget.py --minutes N -- command [args...]
"""

from __future__ import annotations

import argparse
import os
import signal
import subprocess
import sys
import time

GRACE_SECONDS = 10


def parse(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--minutes", type=float, required=True, help="the step's budget in minutes")
    parser.add_argument("command", nargs=argparse.REMAINDER, help="the step's command, after --")
    arguments = parser.parse_args(argv)
    if arguments.command[:1] == ["--"]:
        arguments.command = arguments.command[1:]
    if not arguments.command:
        parser.error("give the step's command after --")
    if arguments.minutes <= 0:
        parser.error("--minutes must be positive")
    return arguments


def stop(process: subprocess.Popen) -> None:
    try:
        os.killpg(process.pid, signal.SIGTERM)
        process.wait(timeout=GRACE_SECONDS)
    except ProcessLookupError:
        return
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGKILL)
        process.wait()


def run(command: list[str], minutes: float) -> int:
    budget = minutes * 60
    started = time.monotonic()
    process = subprocess.Popen(command, start_new_session=True)
    try:
        returncode = process.wait(timeout=budget)
    except subprocess.TimeoutExpired:
        stop(process)
        print(
            f"::error::CI time budget exceeded: `{' '.join(command)}` was stopped after its "
            f"{minutes:g}-minute budget. Make the slow checks or tests faster, or remove "
            "low-value ones; see docs/engineering/gates.md#the-ci-time-budget-gate.",
            file=sys.stderr,
        )
        return 1
    except KeyboardInterrupt:
        stop(process)
        raise
    elapsed = time.monotonic() - started
    print(f"CI time budget: {elapsed / 60:.1f} of {minutes:g} minutes used by `{' '.join(command)}`.")
    return returncode


def main(argv: list[str] | None = None) -> int:
    arguments = parse(sys.argv[1:] if argv is None else argv)
    return run(arguments.command, arguments.minutes)


if __name__ == "__main__":
    sys.exit(main())
