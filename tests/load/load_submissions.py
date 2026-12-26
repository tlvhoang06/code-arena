#!/usr/bin/env python3
"""Concurrent submissions: is p95 under 2 seconds?

For each concurrency level, that many users submit a correct A + B solution at the same instant (threads
released by a barrier). Two latencies are measured for every submission:

- accept:  client time of POST /api/submissions until its 202 (store + enqueue; what the user waits on);
- verdict: server time from submitted_at to judged_at (queue wait + compile + run on go-judge), i.e. how long
           until the result is known.

The p95 of both is compared with the 2 s target, and every submission must still end ACCEPTED (no
SYSTEM_ERROR under load). Against an already running backend:

    python3 tests/load/load_submissions.py --base-url http://localhost:8080 --levels 10,25,50
"""
import argparse
import sys
import time

import common

TARGET_SECONDS = 2.0
SOLUTIONS = {
    "PYTHON3": (common.ROOT / "tests/load/solutions/sum_ac.py"),
    "CPP17": (common.ROOT / "tests/load/solutions/sum_ac.cpp"),
}


def one_submission(api, problem_id, language, source):
    started = time.perf_counter()
    accepted = api.submit(problem_id, language, source)
    accept_seconds = time.perf_counter() - started
    detail = api.wait_judged(accepted["id"], timeout=300, interval=0.1)
    verdict_seconds = (common.parse_time(detail["judgedAt"])
                       - common.parse_time(detail["submittedAt"])).total_seconds()
    return accept_seconds, verdict_seconds, detail["verdict"]


def run_level(users, problem_id, languages, concurrency, report):
    sources = {language: SOLUTIONS[language].read_text() for language in languages}
    tasks = []
    for index in range(concurrency):
        api = users[index % len(users)]
        language = languages[index % len(languages)]
        tasks.append(lambda api=api, language=language: one_submission(api, problem_id, language,
                                                                       sources[language]))
    wall = time.perf_counter()
    results = common.run_concurrently(tasks)
    wall = time.perf_counter() - wall

    errors = [r for r in results if isinstance(r, Exception)]
    done = [r for r in results if not isinstance(r, Exception)]
    accept = [r[0] for r in done]
    verdict = [r[1] for r in done]
    wrong = [r[2] for r in done if r[2] != "ACCEPTED"]

    p95_accept = common.percentile(accept, 95)
    p95_verdict = common.percentile(verdict, 95)
    report.note(
        f"{concurrency:>3} concurrent | accept p50 {common.percentile(accept, 50):.3f}s "
        f"p95 {p95_accept:.3f}s max {max(accept, default=float('nan')):.3f}s | verdict p50 "
        f"{common.percentile(verdict, 50):.3f}s p95 {p95_verdict:.3f}s max "
        f"{max(verdict, default=float('nan')):.3f}s | all judged in {wall:.1f}s"
    )
    report.check(f"{concurrency} concurrent: every submission accepted and judged",
                 not errors and not wrong and len(done) == concurrency,
                 f"{len(errors)} errors, verdicts other than ACCEPTED: {wrong[:5]}" if errors or wrong
                 else f"{len(done)}/{concurrency} ACCEPTED")
    if errors:
        report.note(f"    first error: {errors[0]}")
    report.check(f"{concurrency} concurrent: p95 accept (POST -> 202) < {TARGET_SECONDS:.0f}s",
                 p95_accept < TARGET_SECONDS, f"p95 = {p95_accept:.3f}s")
    report.check(f"{concurrency} concurrent: p95 verdict (submitted -> judged) < {TARGET_SECONDS:.0f}s",
                 p95_verdict < TARGET_SECONDS, f"p95 = {p95_verdict:.3f}s")


def run(base_url, levels=(10, 25, 50), languages=("PYTHON3",)):
    report = common.Report("Nộp bài đồng thời: p95 < 2s")
    anonymous = common.Api(base_url)
    print(f"Registering {max(levels)} users...")
    users = [common.new_user(anonymous)[0] for _ in range(max(levels))]
    problem_id = users[0].problem_id("sum-two-numbers")
    report.note(f"Bài: sum-two-numbers (4 test), ngôn ngữ: {', '.join(languages)}")
    # One untimed submission first, so JIT warm-up and go-judge's first compile are not measured.
    one_submission(users[0], problem_id, languages[0], SOLUTIONS[languages[0]].read_text())
    for level in levels:
        run_level(users, problem_id, list(languages), level, report)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base-url", default="http://localhost:8080")
    parser.add_argument("--levels", default="10,25,50", help="comma-separated concurrency levels")
    parser.add_argument("--languages", default="PYTHON3", help="PYTHON3, CPP17 or both, comma-separated")
    args = parser.parse_args()
    report = run(args.base_url, tuple(int(x) for x in args.levels.split(",")),
                 tuple(args.languages.split(",")))
    return 1 if report.failed else 0


if __name__ == "__main__":
    sys.exit(main())
