#!/usr/bin/env python3
"""TC-06: the go-judge service goes away while users submit (PA01 §TC-06, FR-17, NFR-07).

Expected (PA01): the request is cut after 15 s, the user gets "System Error: Judge Service Unavailable",
the server does not crash. Two outages are played against the real go-judge container:

1. stopped  (docker stop):  connections are refused; the backend retries 3 times and gives up quickly;
2. hung     (docker pause): connections open but nothing answers; the 15 s timeout must cut the call.

For each: the submission ends SYSTEM_ERROR with "Judge service is unavailable" within the limit, POST still
answers 202 at once, the rest of the API keeps answering fast while the judge is down, and after the judge
comes back a new submission is ACCEPTED again. The container is always restored, even if a check fails.

This script stops and pauses the container named GO_JUDGE_CONTAINER (default codearena-go-judge):

    python3 tests/load/tc06_judge_outage.py --base-url http://localhost:8080
"""
import argparse
import os
import sys
import time

import common

SOURCE = (common.ROOT / "tests/load/solutions/sum_ac.py").read_text()
TIMEOUT_SECONDS = 15
STOPPED_LIMIT_SECONDS = 5      # 3 retries with 0.2 s, 0.4 s, 0.6 s pauses on refused connections
HUNG_LIMIT_SECONDS = TIMEOUT_SECONDS + 5
RESPONSIVE_LIMIT_SECONDS = 1.0


def judge_url():
    return os.environ.get("GO_JUDGE_URL", "http://localhost:5050")


def wait_judge(up, timeout=60):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if common.reachable(f"{judge_url()}/version", timeout=2) == up:
            return True
        time.sleep(0.5)
    return False


def restore():
    common.docker("unpause", common.GO_JUDGE_CONTAINER, check=False)
    common.docker("start", common.GO_JUDGE_CONTAINER, check=False)
    return wait_judge(True)


def api_still_responsive(api):
    """Slowest of a few ordinary calls made while the judge is down."""
    slowest = 0.0
    for path in ("/api/health", "/api/problems?page=0&size=5", "/api/submissions/me?page=0&size=5"):
        started = time.perf_counter()
        api.call("GET", path, timeout=10)
        slowest = max(slowest, time.perf_counter() - started)
    return slowest


def outage(api, problem_id, report, name, break_judge, limit):
    break_judge()
    if not wait_judge(False, timeout=15):
        report.check(f"{name}: go-judge is really unreachable", False, "still answers /version")
        return
    started = time.perf_counter()
    accepted = api.submit(problem_id, "PYTHON3", SOURCE)
    accept_seconds = time.perf_counter() - started
    report.check(f"{name}: POST /api/submissions still answers 202 at once", accept_seconds < 2,
                 f"{accept_seconds:.3f}s, status {accepted['status']}")

    slowest = api_still_responsive(api)
    report.check(f"{name}: the rest of the API keeps answering", slowest < RESPONSIVE_LIMIT_SECONDS,
                 f"slowest call {slowest:.3f}s")

    detail = api.wait_judged(accepted["id"], timeout=limit + 30)
    took = (common.parse_time(detail["judgedAt"]) - common.parse_time(detail["submittedAt"])).total_seconds()
    report.check(f"{name}: submission ends SYSTEM_ERROR", detail["status"] == "SYSTEM_ERROR"
                 and detail["verdict"] == "SYSTEM_ERROR", f"status {detail['status']}, verdict {detail['verdict']}")
    report.check(f"{name}: message is 'Judge service is unavailable'",
                 detail["errorMessage"] == "Judge service is unavailable", repr(detail["errorMessage"]))
    report.check(f"{name}: cut within {limit}s", took <= limit, f"{took:.1f}s after submit")
    report.check(f"{name}: server still alive", common.reachable(api.base_url + "/api/health"))


def recovered(api, problem_id, report, name):
    detail = api.wait_judged(api.submit(problem_id, "PYTHON3", SOURCE)["id"])
    report.check(f"{name}: after go-judge is back, a new submission is ACCEPTED",
                 detail["verdict"] == "ACCEPTED", detail["verdict"])


def run(base_url):
    report = common.Report("TC-06: ngắt kết nối go-judge")
    api, _, _ = common.new_user(common.Api(base_url))
    problem_id = api.problem_id("sum-two-numbers")
    container = common.GO_JUDGE_CONTAINER
    try:
        outage(api, problem_id, report, "stopped",
               lambda: common.docker("stop", "-t", "5", container), STOPPED_LIMIT_SECONDS)
        report.check("stopped: go-judge restarted", restore())
        recovered(api, problem_id, report, "stopped")

        outage(api, problem_id, report, "hung",
               lambda: common.docker("pause", container), HUNG_LIMIT_SECONDS)
        report.check("hung: go-judge resumed", restore())
        recovered(api, problem_id, report, "hung")
    finally:
        restore()
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base-url", default="http://localhost:8080")
    return 1 if run(parser.parse_args().base_url).failed else 0


if __name__ == "__main__":
    sys.exit(main())
