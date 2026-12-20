#!/usr/bin/env python3
"""Runs every check of tests/load/ on a developer machine and writes the evidence to results/.

Needs the postgres and go-judge containers of docker-compose.yml:

    docker compose up -d
    python3 tests/load/run_all.py                       # all four suites
    python3 tests/load/run_all.py --only load,sandbox   # some of them

It builds the backend, starts it on port 18081 against a temporary database (the development database is
not touched), runs the suites, then drops the database. TC-06 stops and pauses the go-judge container and
always starts it again; it runs last for that reason.

Suites: sandbox, contest, load, tc06.
"""
import argparse
import os
import platform
import sys
from datetime import datetime
from pathlib import Path

sys.dont_write_bytecode = True
import common  # noqa: E402
import contest_scoreboard_test  # noqa: E402
import load_submissions  # noqa: E402
import sandbox_test  # noqa: E402
import tc06_judge_outage  # noqa: E402

PORT = int(os.environ.get("LOAD_SERVER_PORT", "18081"))
GO_JUDGE_URL = os.environ.get("GO_JUDGE_URL", "http://localhost:5050")
RESULTS = Path(__file__).resolve().parent / "results"
SUITES = {
    "sandbox": lambda url, args: sandbox_test.run(url),
    "contest": lambda url, args: contest_scoreboard_test.run(url),
    "load": lambda url, args: load_submissions.run(url, args.levels, args.languages),
    "tc06": lambda url, args: tc06_judge_outage.run(url),
}


def write_results(reports, started, suffix):
    RESULTS.mkdir(exist_ok=True)
    path = RESULTS / f"{started:%Y-%m-%d}-{platform.system().lower()}{suffix}.md"
    checks = sum(len(r.checks) for r in reports)
    failed = sum(r.failed for r in reports)
    header = [
        f"# tests/load — {started:%Y-%m-%d %H:%M}",
        "",
        f"- Máy: {platform.system()} {platform.release()}, Python {platform.python_version()}",
        f"- go-judge: {GO_JUDGE_URL} (container `{common.GO_JUDGE_CONTAINER}`), "
        f"backend jar chạy cổng {PORT} trên database tạm",
        f"- Tổng: **{checks - failed}/{checks}** kiểm tra đạt",
        "",
    ]
    path.write_text("\n".join(header) + "\n" + "\n".join(r.markdown() for r in reports))
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", default=",".join(SUITES), help="comma-separated suites")
    parser.add_argument("--levels", default="10,25,50", help="concurrency levels of the load suite")
    parser.add_argument("--languages", default="PYTHON3", help="languages of the load suite")
    args = parser.parse_args()
    args.levels = tuple(int(x) for x in args.levels.split(","))
    args.languages = tuple(args.languages.split(","))
    chosen = [name for name in SUITES if name in args.only.split(",")]

    if not common.reachable(f"{GO_JUDGE_URL}/version"):
        raise SystemExit(f"go-judge is not reachable at {GO_JUDGE_URL}. Run: docker compose up -d")
    if common.reachable(f"http://localhost:{PORT}/api/health"):
        raise SystemExit(f"Port {PORT} is already in use; set LOAD_SERVER_PORT")
    started = datetime.now()
    jar = common.build_backend()
    database = f"codearena_load_{os.getpid()}"
    common.psql(f"CREATE DATABASE {database}")
    reports = []
    try:
        with common.Backend(jar, PORT, database, GO_JUDGE_URL) as backend:
            for name in chosen:
                try:
                    reports.append(SUITES[name](backend.base_url, args))
                except Exception as error:  # noqa: BLE001 — one broken suite must not hide the others
                    report = common.Report(f"{name} (aborted)")
                    report.check(f"{name} ran to the end", False, f"{type(error).__name__}: {error}")
                    reports.append(report)
    finally:
        common.psql(f"DROP DATABASE IF EXISTS {database} WITH (FORCE)")
    # A partial run (--only, other languages) gets its own file instead of overwriting the full one.
    suffix = "" if chosen == list(SUITES) and args.languages == ("PYTHON3",) else \
        "-" + "-".join(chosen + [lang.lower() for lang in args.languages if "load" in chosen])
    path = write_results(reports, started, suffix)
    failed = sum(r.failed for r in reports)
    total = sum(len(r.checks) for r in reports)
    print(f"\n{total - failed}/{total} checks passed — written to {path.relative_to(common.ROOT)}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
