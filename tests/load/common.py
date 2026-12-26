"""Shared helpers of the tests in tests/load/: HTTP client, users, polling, statistics, the backend process.

Standard library only, like tests/integration/submission/.
"""
import json
import math
import os
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BACKEND = ROOT / "backend"
POSTGRES_CONTAINER = os.environ.get("POSTGRES_CONTAINER", "codearena-postgres")
GO_JUDGE_CONTAINER = os.environ.get("GO_JUDGE_CONTAINER", "codearena-go-judge")
POSTGRES_USER = os.environ.get("POSTGRES_USER", "codearena")
# Every seeded demo account (R__01_seed_demo_users.sql) uses this password.
SEED_PASSWORD = "CodeArena123"
TEST_PASSWORD = "Password123"
FINAL_STATUSES = ("COMPLETED", "SYSTEM_ERROR")


class HttpError(Exception):
    def __init__(self, method, path, status, body):
        super().__init__(f"{method} {path} -> HTTP {status}: {body[:300]}")
        self.status = status
        self.body = body


class Api:
    """JSON client for one signed-in user. Safe to share between threads (no mutable state after login)."""

    def __init__(self, base_url, token=None):
        self.base_url = base_url.rstrip("/")
        self.token = token

    def call(self, method, path, body=None, timeout=60):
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
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.status, json.loads(response.read() or b"null")
        except urllib.error.HTTPError as error:
            raise HttpError(method, path, error.code, error.read().decode(errors="replace")) from None

    def status_of(self, method, path, body=None):
        """The HTTP status only, for calls that are expected to fail."""
        try:
            return self.call(method, path, body)[0]
        except HttpError as error:
            return error.status

    def login(self, username, password):
        _, body = self.call("POST", "/api/auth/login", {"username": username, "password": password})
        return Api(self.base_url, body["accessToken"]), body["user"]["id"]

    def problem_id(self, slug):
        _, page = self.call("GET", "/api/problems?page=0&size=100")
        for problem in page["content"]:
            if problem["slug"] == slug:
                return problem["id"]
        raise AssertionError(f"Seed problem '{slug}' is not in /api/problems")

    def submit(self, problem_id, language, source, contest_id=None):
        body = {"problemId": problem_id, "language": language, "sourceCode": source}
        if contest_id is not None:
            body["contestId"] = contest_id
        return self.call("POST", "/api/submissions", body)[1]

    def wait_judged(self, submission_id, timeout=120, interval=0.2):
        deadline = time.monotonic() + timeout
        while True:
            _, detail = self.call("GET", f"/api/submissions/{submission_id}")
            if detail["status"] in FINAL_STATUSES:
                return detail
            if time.monotonic() > deadline:
                raise AssertionError(f"Submission {submission_id} still {detail['status']} after {timeout}s")
            time.sleep(interval)


def unique(prefix):
    return f"{prefix}_{uuid.uuid4().hex[:8]}"


def new_user(anonymous):
    """Registers a fresh CODER and returns (Api signed in as them, user id, username)."""
    username = unique("lt")
    anonymous.call("POST", "/api/auth/register", {
        "username": username,
        "email": f"{username}@load.codearena.dev",
        "password": TEST_PASSWORD,
        "displayName": username,
    })
    api, user_id = anonymous.login(username, TEST_PASSWORD)
    return api, user_id, username


def parse_time(value):
    """ISO-8601 instant from the API ("2026-12-01T14:00:00.1234Z") → datetime with tz (any fraction length)."""
    value = value.replace("Z", "+00:00")
    if "." in value:
        head, rest = value.split(".", 1)
        offset = rest.lstrip("0123456789")  # only the digits right after the dot are the fraction
        fraction = rest[:len(rest) - len(offset)]
        value = f"{head}.{(fraction + '000000')[:6]}{offset}"
    return datetime.fromisoformat(value)


def iso(moment):
    """datetime → the ISO-8601 UTC form the API accepts."""
    return moment.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def poll(fetch, done, timeout=30, interval=0.25):
    """Calls fetch() until done(value) or the timeout; returns the last value, for the caller to check."""
    deadline = time.monotonic() + timeout
    while True:
        value = fetch()
        if done(value) or time.monotonic() > deadline:
            return value
        time.sleep(interval)


def percentile(values, p):
    """Nearest-rank percentile, the usual definition for latency SLOs."""
    if not values:
        return float("nan")
    ordered = sorted(values)
    rank = max(1, math.ceil(p / 100 * len(ordered)))
    return ordered[rank - 1]


def reachable(url, timeout=3):
    try:
        with urllib.request.urlopen(url, timeout=timeout):
            return True
    except (urllib.error.URLError, OSError):
        return False


class Report:
    """Collects PASS/FAIL lines and the free-text facts printed along the way."""

    def __init__(self, title):
        self.title = title
        self.checks = []
        self.notes = []
        print(f"\n== {title}")

    def check(self, name, ok, detail=""):
        self.checks.append((name, bool(ok), detail))
        print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""))
        return ok

    def note(self, text):
        self.notes.append(text)
        print(text)

    @property
    def failed(self):
        return sum(1 for _, ok, _ in self.checks if not ok)

    def markdown(self):
        lines = [f"## {self.title}", ""]
        lines += [f"    {note}" for note in self.notes]
        if self.notes:
            lines.append("")
        lines += ["| Kết quả | Kiểm tra | Chi tiết |", "| :---: | :--- | :--- |"]
        lines += [f"| {'PASS' if ok else 'FAIL'} | {name} | {detail} |" for name, ok, detail in self.checks]
        return "\n".join(lines) + "\n"


def run_concurrently(tasks):
    """Runs the callables in `tasks` on one thread each, released together; returns results in order."""
    barrier = threading.Barrier(len(tasks))
    results = [None] * len(tasks)

    def worker(index, task):
        barrier.wait()
        try:
            results[index] = task()
        except Exception as error:  # noqa: BLE001 — reported by the caller
            results[index] = error

    threads = [threading.Thread(target=worker, args=(i, t)) for i, t in enumerate(tasks)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    return results


def docker(*args, check=True):
    return subprocess.run(["docker", *args], check=check, capture_output=True, text=True)


def psql(statement):
    docker("exec", POSTGRES_CONTAINER, "psql", "-U", POSTGRES_USER, "-d", "postgres",
           "-v", "ON_ERROR_STOP=1", "-q", "-c", statement)


def build_backend():
    print("Building the backend...")
    wrapper = ["cmd", "/c", "mvnw.cmd"] if os.name == "nt" else ["sh", "mvnw"]
    subprocess.run(wrapper + ["-q", "-B", "-DskipTests", "package"], cwd=BACKEND, check=True)
    jars = sorted((BACKEND / "target").glob("codearena-backend-*.jar"))
    if not jars:
        raise SystemExit("No backend jar in backend/target")
    return jars[-1]


class Backend:
    """The backend jar, started for the duration of a `with` block on its own port and database."""

    def __init__(self, jar, port, database, go_judge_url, extra_env=None):
        self.jar = jar
        self.port = port
        self.base_url = f"http://localhost:{port}"
        self.environment = dict(os.environ, SERVER_PORT=str(port), POSTGRES_DB=database,
                                GO_JUDGE_URL=go_judge_url, **(extra_env or {}))
        self.log = tempfile.NamedTemporaryFile(prefix="codearena-load-", suffix=".log", delete=False)
        self.process = None

    def __enter__(self):
        self.process = subprocess.Popen(["java", "-jar", str(self.jar)], cwd=BACKEND, env=self.environment,
                                        stdout=self.log, stderr=subprocess.STDOUT)
        deadline = time.monotonic() + 120
        while time.monotonic() < deadline:
            if self.process.poll() is not None:
                break
            if reachable(f"{self.base_url}/api/health"):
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
