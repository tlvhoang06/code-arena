#!/usr/bin/env python3
"""Runs the whole submission integration test on a developer machine.

Needs the postgres and go-judge containers of docker-compose.yml to be running:

    docker compose up -d
    python3 tests/integration/submission/run_local.py

It builds the backend, starts it on port 18080 against a temporary database, runs the
verdict cases, restarts it with an unreachable go-judge for the System Error cases, and
drops the temporary database again. The development database is not touched.
"""
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.dont_write_bytecode = True
import submission_flow_test as flow  # noqa: E402

ROOT = Path(__file__).resolve().parents[3]
BACKEND = ROOT / "backend"
PORT = int(os.environ.get("IT_SERVER_PORT", "18080"))
BASE_URL = f"http://localhost:{PORT}"
GO_JUDGE_URL = os.environ.get("GO_JUDGE_URL", "http://localhost:5050")
UNREACHABLE_GO_JUDGE_URL = "http://127.0.0.1:1"
POSTGRES_CONTAINER = "codearena-postgres"
POSTGRES_USER = os.environ.get("POSTGRES_USER", "codearena")
DATABASE = f"codearena_it_{os.getpid()}"


def reachable(url):
    try:
        with urllib.request.urlopen(url, timeout=3):
            return True
    except (urllib.error.URLError, OSError):
        return False


def psql(statement):
    subprocess.run(
        ["docker", "exec", POSTGRES_CONTAINER, "psql", "-U", POSTGRES_USER, "-d", "postgres",
         "-v", "ON_ERROR_STOP=1", "-q", "-c", statement],
        check=True,
    )


def build_backend():
    print("Building the backend...")
    wrapper = ["cmd", "/c", "mvnw.cmd"] if os.name == "nt" else ["sh", "mvnw"]
    subprocess.run(wrapper + ["-q", "-B", "-DskipTests", "package"], cwd=BACKEND, check=True)
    jars = sorted((BACKEND / "target").glob("codearena-backend-*.jar"))
    if not jars:
        raise SystemExit("No backend jar in backend/target")
    return jars[-1]


class Backend:
    """The backend process, started for the duration of a `with` block."""

    def __init__(self, jar, go_judge_url):
        self.jar = jar
        self.environment = dict(
            os.environ,
            SERVER_PORT=str(PORT),
            POSTGRES_DB=DATABASE,
            GO_JUDGE_URL=go_judge_url,
        )
        self.log = tempfile.NamedTemporaryFile(prefix="codearena-it-", suffix=".log", delete=False)
        self.process = None

    def __enter__(self):
        self.process = subprocess.Popen(
            ["java", "-jar", str(self.jar)], cwd=BACKEND, env=self.environment,
            stdout=self.log, stderr=subprocess.STDOUT,
        )
        deadline = time.monotonic() + 90
        while time.monotonic() < deadline:
            if self.process.poll() is not None:
                break
            if reachable(f"{BASE_URL}/api/health"):
                return self
            time.sleep(1)
        self.__exit__(None, None, None)
        tail = Path(self.log.name).read_text(errors="replace").splitlines()[-25:]
        raise SystemExit("The backend did not start:\n" + "\n".join(tail))

    def __exit__(self, *error):
        if self.process and self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=30)
            except subprocess.TimeoutExpired:
                self.process.kill()
        print(f"(backend log: {self.log.name})")


def main():
    if not reachable(f"{GO_JUDGE_URL}/version"):
        raise SystemExit(f"go-judge is not reachable at {GO_JUDGE_URL}. Run: docker compose up -d")
    if reachable(f"{BASE_URL}/api/health"):
        raise SystemExit(f"Port {PORT} is already in use; set IT_SERVER_PORT")
    jar = build_backend()
    psql(f"CREATE DATABASE {DATABASE}")
    try:
        print(f"\n== Real go-judge at {GO_JUDGE_URL}")
        with Backend(jar, GO_JUDGE_URL):
            results = flow.run(BASE_URL)
        print("\n== Unreachable go-judge (System Error)")
        with Backend(jar, UNREACHABLE_GO_JUDGE_URL):
            results += flow.run(BASE_URL, system_error=True)
    finally:
        psql(f"DROP DATABASE IF EXISTS {DATABASE} WITH (FORCE)")
    failed = sum(1 for result in results if result[4])
    print(f"\n{len(results) - failed}/{len(results)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
