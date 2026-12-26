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

DEFAULT_LEVELS = (10, 25, 50)
DEFAULT_LANGUAGES = ("PYTHON3",)


def parse_suites(text):
    """"load, sandbox" → the suites in running order; an unknown or missing name is an error, not a skip."""
    names = [name.strip() for name in text.split(",") if name.strip()]
    unknown = [name for name in names if name not in SUITES]
    if unknown or not names:
        raise argparse.ArgumentTypeError(
            f"unknown suite {', '.join(map(repr, unknown)) or repr(text)}; choose from {', '.join(SUITES)}")
    return [name for name in SUITES if name in names]


def parse_levels(text):
    try:
        levels = tuple(int(level) for level in text.split(","))
    except ValueError:
        levels = ()
    if not levels or min(levels) < 1:
        raise argparse.ArgumentTypeError(f"{text!r} is not a comma-separated list of positive numbers")
    return levels


def parse_languages(text):
    return tuple(name.strip().upper() for name in text.split(",") if name.strip()) or DEFAULT_LANGUAGES


def results_suffix(suites, levels, languages):
    """Empty for the full default run; otherwise names what was run, so it gets a file of its own."""
    full = suites == list(SUITES)
    if full and levels == DEFAULT_LEVELS and languages == DEFAULT_LANGUAGES:
        return ""
    parts = ["all"] if full else list(suites)
    if "load" in suites:
        parts += [language.lower() for language in languages]
        if levels != DEFAULT_LEVELS:
            parts += [str(level) for level in levels]
    return "-" + "-".join(parts)


def results_path(directory, started, suffix):
    """The full run replaces the one of the same day; a partial run never overwrites an earlier file."""
    name = f"{started:%Y-%m-%d}-{platform.system().lower()}{suffix}"
    path = directory / f"{name}.md"
    if suffix and path.exists():
        path = directory / f"{name}-{started:%H%M%S}.md"
    return path


def write_results(reports, started, suffix):
    RESULTS.mkdir(exist_ok=True)
    path = results_path(RESULTS, started, suffix)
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
    parser.add_argument("--only", type=parse_suites, default=",".join(SUITES), help="comma-separated suites")
    parser.add_argument("--levels", type=parse_levels, default=DEFAULT_LEVELS,
                        help="concurrency levels of the load suite")
    parser.add_argument("--languages", type=parse_languages, default=DEFAULT_LANGUAGES,
                        help="languages of the load suite")
    args = parser.parse_args()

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
            for name in args.only:
                try:
                    reports.append(SUITES[name](backend.base_url, args))
                except Exception as error:  # noqa: BLE001 — one broken suite must not hide the others
                    report = common.Report(f"{name} (aborted)")
                    report.check(f"{name} ran to the end", False, f"{type(error).__name__}: {error}")
                    reports.append(report)
    finally:
        common.psql(f"DROP DATABASE IF EXISTS {database} WITH (FORCE)")
    path = write_results(reports, started, results_suffix(args.only, args.levels, args.languages))
    failed = sum(r.failed for r in reports)
    total = sum(len(r.checks) for r in reports)
    print(f"\n{total - failed}/{total} checks passed — written to {path.relative_to(common.ROOT)}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
