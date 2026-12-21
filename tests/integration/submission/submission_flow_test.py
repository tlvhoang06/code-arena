#!/usr/bin/env python3
"""Integration test: POST /api/submissions -> go-judge -> verdict, against a running backend.

Signs in, submits one solution per language and verdict to the seeded "A + B" problem,
waits for the judge and compares the verdict. Uses only the standard library.

    python3 tests/integration/submission/submission_flow_test.py --base-url http://localhost:8080

With --system-error the backend must have been started with an unreachable GO_JUDGE_URL;
every submission is then expected to end in SYSTEM_ERROR. run_local.py does both.
"""
import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

CASES_DIR = Path(__file__).resolve().parent / "cases"
PROBLEM_SLUG = "sum-two-numbers"
# Demo account of backend/src/main/resources/db/seed/R__01_seed_demo_users.sql.
USERNAME = "coder_a"
PASSWORD = "CodeArena123"

LANGUAGES = {"CPP17": ("cpp17", "cpp"), "JAVA17": ("java17", "java"), "PYTHON3": ("python3", "py")}
VERDICTS = {
    "ac": "ACCEPTED",
    "wa": "WRONG_ANSWER",
    "ce": "COMPILATION_ERROR",
    "tle": "TIME_LIMIT_EXCEEDED",
    "mle": "MEMORY_LIMIT_EXCEEDED",
}
JUDGE_TIMEOUT_SECONDS = 90


class Api:
    def __init__(self, base_url):
        self.base_url = base_url.rstrip("/")
        self.token = None

    def call(self, method, path, body=None):
        headers = {"Content-Type": "application/json"}
        if self.token:
            headers["Authorization"] = "Bearer " + self.token
        request = urllib.request.Request(
            self.base_url + path,
            data=None if body is None else json.dumps(body).encode(),
            headers=headers,
            method=method,
        )
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.status, json.loads(response.read() or b"null")
        except urllib.error.HTTPError as error:
            text = error.read().decode(errors="replace")
            raise AssertionError(f"{method} {path} -> HTTP {error.code}: {text[:300]}") from None

    def login(self):
        _, body = self.call("POST", "/api/auth/login", {"username": USERNAME, "password": PASSWORD})
        self.token = body["accessToken"]

    def problem_id(self):
        """The Practice list is where a user picks the problem, so look it up there."""
        _, page = self.call("GET", "/api/problems?page=0&size=100")
        for problem in page["content"]:
            if problem["slug"] == PROBLEM_SLUG:
                return problem["id"]
        raise AssertionError(f"Seed problem '{PROBLEM_SLUG}' is not in /api/problems")

    def submit(self, problem_id, language, source):
        status, body = self.call(
            "POST",
            "/api/submissions",
            {"problemId": problem_id, "language": language, "sourceCode": source},
        )
        check(status == 202, f"expected HTTP 202, got {status}")
        check(body["status"] == "QUEUED", f"expected status QUEUED, got {body['status']}")
        return body["id"]

    def wait_for_result(self, submission_id):
        deadline = time.monotonic() + JUDGE_TIMEOUT_SECONDS
        while time.monotonic() < deadline:
            _, body = self.call("GET", f"/api/submissions/{submission_id}")
            if body["verdict"] is not None:
                return body
            time.sleep(0.5)
        raise AssertionError(f"submission {submission_id} not judged after {JUDGE_TIMEOUT_SECONDS}s")


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def check_details(result, case):
    """Fields a user sees besides the verdict."""
    expected_status = "SYSTEM_ERROR" if case == "se" else "COMPLETED"
    check(result["status"] == expected_status, f"status {result['status']}, expected {expected_status}")
    passed, total = result["passedTestCases"], result["totalTestCases"]
    if case == "ac":
        check(total > 0 and passed == total, f"passed {passed}/{total}")
        check(result["executionTimeMs"] is not None, "executionTimeMs is empty")
        check(result["memoryUsedKb"] is not None, "memoryUsedKb is empty")
    else:
        check(passed == 0, f"passed {passed}/{total}, expected 0")
    if case == "ce":
        check(bool(result["compileOutput"]), "compileOutput is empty")


def build_cases(system_error):
    for language, (folder, extension) in LANGUAGES.items():
        if system_error:
            # A correct solution: it must still never be reported as accepted.
            yield language, "se", "SYSTEM_ERROR", CASES_DIR / folder / f"ac.{extension}"
        else:
            for case, verdict in VERDICTS.items():
                yield language, case, verdict, CASES_DIR / folder / f"{case}.{extension}"


def run(base_url, system_error=False):
    """Returns a list of (language, case, expected, actual, problem or None)."""
    api = Api(base_url)
    api.login()
    problem_id = api.problem_id()
    results, ids = [], []
    for language, case, expected, path in build_cases(system_error):
        actual, failure = "-", None
        try:
            submission_id = api.submit(problem_id, language, path.read_text(encoding="utf-8"))
            ids.append(submission_id)
            result = api.wait_for_result(submission_id)
            actual = result["verdict"]
            check(actual == expected, f"verdict {actual} ({result['errorMessage'] or 'no message'})")
            check_details(result, case)
        except AssertionError as error:
            failure = str(error)
        results.append((language, case, expected, actual, failure))
        label = "FAIL" if failure else "PASS"
        print(f"{label}  {language:8} {case.upper():4} -> {actual}" + (f"  | {failure}" if failure else ""))

    _, history = api.call("GET", "/api/submissions/me?page=0&size=100")
    listed = {row["id"] for row in history["content"]}
    missing = [submission_id for submission_id in ids if submission_id not in listed]
    failure = f"missing from history: {missing}" if missing else None
    results.append(("history", "me", "all listed", "all listed" if not missing else "missing", failure))
    print(("FAIL" if failure else "PASS") + "  GET /api/submissions/me lists the submissions")
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base-url", default="http://localhost:8080")
    parser.add_argument("--system-error", action="store_true",
                        help="the backend points at an unreachable go-judge")
    arguments = parser.parse_args()
    results = run(arguments.base_url, arguments.system_error)
    failed = sum(1 for result in results if result[4])
    print(f"\n{len(results) - failed}/{len(results)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
