#!/usr/bin/env python3
"""Contest scoreboard accuracy, end to end with the real judge (api-contract §8, §9.4; Task #25).

A short contest (A + B worth 100, Palindrome worth 200) is created through the API by organizer_1. Five
registered users play scripted sequences of correct, wrong and non-compiling solutions at the same time; a
sixth user is not registered. The expected scoreboard is then recomputed here, independently of the backend,
from each user's own submissions (verdict + submittedAt) with the ICPC rules of ContestScoreCalculator:

- a problem counts once, at its first ACCEPTED: + max_points, solved + 1;
- penalty = whole minutes from the start to that AC + 20 per earlier WA/TLE/MLE/RE/OLE on it;
- compilation errors cost nothing; only submissions made in [start_time, end_time) count;
- order: total_score desc, penalty asc, last accepted asc, user id asc.

GET /api/contests/{id}/leaderboard must match it row by row, before and after the end. Also checked:
no submission before the start or after the end (400), none without registration (403), a submission made
just before the end counts, the status goes UPCOMING → ACTIVE → CLOSED with the clock.

    python3 tests/load/contest_scoreboard_test.py --base-url http://localhost:8080

Takes about LEAD + DURATION seconds (default 15 + 75).
"""
import argparse
import sys
import time
from datetime import datetime, timedelta, timezone

import common

SOLUTIONS = common.ROOT / "tests/load/solutions"
PENALIZED = {"WRONG_ANSWER", "TIME_LIMIT_EXCEEDED", "MEMORY_LIMIT_EXCEEDED", "RUNTIME_ERROR",
             "OUTPUT_LIMIT_EXCEEDED"}
PENALTY_PER_REJECTION = 20
# The status sweep and the scoring run in the background: poll for their effect instead of guessing a delay.
SETTLE_TIMEOUT_SECONDS = 30

# Per user: the solutions they submit, one after the other, each judged before the next.
PLANS = {
    "wrong_then_both": [("A", "sum_wa"), ("A", "sum_ac"), ("B", "palindrome_ac")],
    "ce_is_free": [("B", "palindrome_ac"), ("A", "sum_ce"), ("A", "sum_ac")],
    "second_ac_ignored": [("A", "sum_ac"), ("A", "sum_ac"), ("B", "palindrome_wa"), ("B", "palindrome_wa")],
    "two_wrong_then_b": [("B", "palindrome_wa"), ("B", "palindrome_wa"), ("B", "palindrome_ac")],
    "never_solves": [("A", "sum_wa")],
}


def source(name):
    return (SOLUTIONS / f"{name}.py").read_text()


def expected_board(contest, problems, users, submissions):
    """The scoreboard as ContestScoreCalculator should compute it, from the submissions alone."""
    start = common.parse_time(contest["startTime"])
    end = common.parse_time(contest["endTime"])
    rows = []
    for user_id, username in users.items():
        attempts = sorted((s for s in submissions if s["userId"] == user_id and s["status"] == "COMPLETED"
                           and start <= common.parse_time(s["submittedAt"]) < end),
                          key=lambda s: (common.parse_time(s["submittedAt"]), s["id"]))
        solved, rejected, total, penalty, last = set(), {}, 0, 0, None
        for attempt in attempts:
            problem = attempt["problemId"]
            if problem not in problems or problem in solved:
                continue
            if attempt["verdict"] == "ACCEPTED":
                at = common.parse_time(attempt["submittedAt"])
                solved.add(problem)
                total += problems[problem]
                penalty += int((at - start).total_seconds() // 60) + PENALTY_PER_REJECTION * rejected.get(problem, 0)
                last = at if last is None or at > last else last
            elif attempt["verdict"] in PENALIZED:
                rejected[problem] = rejected.get(problem, 0) + 1
        rows.append({"userId": user_id, "username": username, "totalScore": total, "penaltyMinutes": penalty,
                     "solvedCount": len(solved), "lastAcceptedAt": last})
    far = datetime.max.replace(tzinfo=timezone.utc)
    rows.sort(key=lambda r: (-r["totalScore"], r["penaltyMinutes"], r["lastAcceptedAt"] or far, r["userId"]))
    for rank, row in enumerate(rows, 1):
        row["rank"] = rank
    return rows


def differences(expected, page):
    """What differs between the expected rows and a leaderboard page; empty when they match."""
    fields = ("rank", "userId", "totalScore", "penaltyMinutes", "solvedCount")
    mismatches = []
    if len(page["content"]) != len(expected):
        mismatches.append(f"expected {len(expected)} rows, got {len(page['content'])}")
    for want, got in zip(expected, page["content"]):
        for field in fields:
            if want[field] != got[field]:
                mismatches.append(f"rank {want['rank']} {field}: expected {want[field]}, got {got[field]}")
        want_last = want["lastAcceptedAt"]
        got_last = got["lastAcceptedAt"] and common.parse_time(got["lastAcceptedAt"])
        if want_last != got_last:
            mismatches.append(f"rank {want['rank']} lastAcceptedAt: expected {want_last}, got {got_last}")
    return mismatches


def compare(report, label, api, contest_id, expected):
    page = common.poll(lambda: api.call("GET", f"/api/contests/{contest_id}/leaderboard?page=0&size=100")[1],
                       lambda board: not differences(expected, board), SETTLE_TIMEOUT_SECONDS)
    mismatches = differences(expected, page)
    report.check(f"{label}: {len(expected)} participants on the board", page["totalElements"] == len(expected),
                 f"totalElements {page['totalElements']}")
    report.check(f"{label}: every row matches the independent recomputation", not mismatches,
                 "; ".join(mismatches[:4]) or "rank, score, penalty, solved, last AC")
    for row in expected:
        report.note(f"    #{row['rank']} {row['username']:<12} score {row['totalScore']:>3} "
                    f"penalty {row['penaltyMinutes']:>3} solved {row['solvedCount']}")


def wait_until(moment):
    delay = (moment - datetime.now(timezone.utc)).total_seconds()
    if delay > 0:
        time.sleep(delay)


def status_of(api, contest_id):
    return api.call("GET", f"/api/contests/{contest_id}")[1]["status"]


def wait_status(api, contest_id, wanted):
    """The contest status once it is `wanted`, or the last one seen when the timeout runs out."""
    return common.poll(lambda: status_of(api, contest_id), lambda status: status == wanted, SETTLE_TIMEOUT_SECONDS)


def run(base_url, lead=15, duration=75):
    report = common.Report("Độ chính xác bảng điểm Contest")
    anonymous = common.Api(base_url)
    organizer, _ = anonymous.login("organizer_1", common.SEED_PASSWORD)
    problem_a = organizer.problem_id("sum-two-numbers")
    problem_b = organizer.problem_id("palindrome-string")
    problems = {problem_a: 100, problem_b: 200}
    labels = {"A": problem_a, "B": problem_b}

    start = datetime.now(timezone.utc) + timedelta(seconds=lead)
    end = start + timedelta(seconds=duration)
    _, contest = organizer.call("POST", "/api/contests", {
        "slug": common.unique("lt-contest").replace("_", "-"),
        "title": "Load test contest",
        "startTime": common.iso(start),
        "endTime": common.iso(end),
        "problems": [
            {"problemId": problem_a, "label": "A", "orderIndex": 1, "maxPoints": 100},
            {"problemId": problem_b, "label": "B", "orderIndex": 2, "maxPoints": 200},
        ],
    })
    contest_id = contest["id"]
    report.note(f"Contest {contest_id}: {contest['startTime']} → {contest['endTime']}")

    players = {}
    for plan in PLANS:
        api, user_id, username = common.new_user(anonymous)
        api.call("POST", f"/api/contests/{contest_id}/register")
        players[plan] = (api, user_id, username)
    outsider, _, _ = common.new_user(anonymous)
    first = players["wrong_then_both"][0]

    report.check("before the start: status UPCOMING", status_of(first, contest_id) == "UPCOMING")
    report.check("before the start: problems hidden from participants",
                 first.call("GET", f"/api/contests/{contest_id}")[1]["problems"] == [])
    report.check("before the start: submitting is refused with 400",
                 first.status_of("POST", "/api/submissions", {"problemId": problem_a, "language": "PYTHON3",
                                                              "sourceCode": source("sum_ac"),
                                                              "contestId": contest_id}) == 400)

    wait_until(start)
    status = wait_status(first, contest_id, "ACTIVE")
    report.check("after the start: status ACTIVE", status == "ACTIVE", status)
    report.check("unregistered user: refused with 403",
                 outsider.status_of("POST", "/api/submissions", {"problemId": problem_a, "language": "PYTHON3",
                                                                 "sourceCode": source("sum_ac"),
                                                                 "contestId": contest_id}) == 403)

    def play(plan):
        api = players[plan][0]
        details = []
        for label, solution in PLANS[plan]:
            submitted = api.submit(labels[label], "PYTHON3", source(solution), contest_id)
            details.append(api.wait_judged(submitted["id"]))
        return details

    results = common.run_concurrently([lambda plan=plan: play(plan) for plan in PLANS])
    errors = [r for r in results if isinstance(r, Exception)]
    report.check("all scripted submissions judged", not errors, str(errors[0]) if errors else
                 f"{sum(len(r) for r in results)} submissions, 5 users at once")
    submissions = [detail for result in results if not isinstance(result, Exception) for detail in result]
    users = {user_id: username for _, user_id, username in players.values()}

    compare(report, "during the contest", first, contest_id, expected_board(contest, problems, users, submissions))

    # Made just before the end: must count, even if judged after it.
    late_api = players["never_solves"][0]
    wait_until(end - timedelta(seconds=2))
    late = late_api.submit(problem_a, "PYTHON3", source("sum_ac"), contest_id)
    submissions.append(late_api.wait_judged(late["id"]))
    wait_until(end)
    status = wait_status(first, contest_id, "CLOSED")
    report.check("after the end: status CLOSED", status == "CLOSED", status)
    report.check("after the end: submitting is refused with 400",
                 first.status_of("POST", "/api/submissions", {"problemId": problem_b, "language": "PYTHON3",
                                                              "sourceCode": source("palindrome_ac"),
                                                              "contestId": contest_id}) == 400)
    compare(report, "after the end (last-second AC counted)", first, contest_id,
            expected_board(contest, problems, users, submissions))
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base-url", default="http://localhost:8080")
    parser.add_argument("--lead", type=int, default=15, help="seconds until the contest starts")
    parser.add_argument("--duration", type=int, default=75, help="contest length in seconds")
    args = parser.parse_args()
    return 1 if run(args.base_url, args.lead, args.duration).failed else 0


if __name__ == "__main__":
    sys.exit(main())
