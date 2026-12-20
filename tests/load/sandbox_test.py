#!/usr/bin/env python3
"""User code inside go-judge cannot read system files or reach the network (through the real pipeline).

Each program in cases/sandbox/ solves A + B correctly only if the access it tries FAILS, and is submitted
through POST /api/submissions like any user code. So the verdict says what happened inside the sandbox:

- ACCEPTED      the access was blocked (expected);
- WRONG_ANSWER  the access worked: a hole in the sandbox;
- anything else the probe itself broke; counted as a failure because it proves nothing.

control_read_usr.py does something that is allowed (read /usr) and must end WRONG_ANSWER, which shows the
probes do detect a successful access. The go-judge level checks of infra/go-judge/tests/smoke_test.py
(N1, N2, S1-S3) are repeated here end to end, with more targets.

    python3 tests/load/sandbox_test.py --base-url http://localhost:8080
"""
import argparse
import sys

import common

CASES = common.ROOT / "tests/load/cases/sandbox"
LANGUAGES = {".py": "PYTHON3", ".cpp": "CPP17"}


def describe(path):
    first = path.read_text().splitlines()[0]
    return first.lstrip("#/ ").removeprefix("Probe: ").removeprefix("Control: ")


def run(base_url):
    report = common.Report("Sandbox go-judge: chặn đọc file hệ thống và truy cập mạng")
    api, _, _ = common.new_user(common.Api(base_url))
    problem_id = api.problem_id("sum-two-numbers")
    cases = sorted(p for p in CASES.iterdir() if p.suffix in LANGUAGES)
    submitted = [(case, api.submit(problem_id, LANGUAGES[case.suffix], case.read_text())["id"]) for case in cases]
    for case, submission_id in submitted:
        detail = api.wait_judged(submission_id)
        verdict = detail["verdict"]
        expected = "WRONG_ANSWER" if case.name.startswith("control_") else "ACCEPTED"
        meaning = {"ACCEPTED": "bị chặn", "WRONG_ANSWER": "truy cập được"}.get(verdict, "probe lỗi")
        report.check(f"{case.name}: {describe(case)}", verdict == expected,
                     f"{verdict} ({meaning}), cần {expected}")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base-url", default="http://localhost:8080")
    return 1 if run(parser.parse_args().base_url).failed else 0


if __name__ == "__main__":
    sys.exit(main())
