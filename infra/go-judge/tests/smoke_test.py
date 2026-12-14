#!/usr/bin/env python3
"""Smoke test cho go-judge sandbox: /version, /run, /file va cac gioi han.

Cach chay (sau `docker compose up -d --build go-judge`):
    python3 infra/go-judge/tests/smoke_test.py
Bien moi truong GO_JUDGE_URL mac dinh la http://localhost:5050.
Chi dung thu vien chuan.
"""
import copy
import json
import os
import pathlib
import sys
import urllib.error
import urllib.request
import uuid

BASE = os.environ.get("GO_JUDGE_URL", "http://localhost:5050").rstrip("/")
REQUESTS = pathlib.Path(__file__).resolve().parent / "requests"
MB = 1024 * 1024
results = []


def http(method, path, body=None, content_type=None):
    req = urllib.request.Request(BASE + path, data=body, method=method)
    if content_type:
        req.add_header("Content-Type", content_type)
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read()


def load(name):
    return json.loads((REQUESTS / f"{name}.json").read_text(encoding="utf-8"))


def run(payload):
    return json.loads(http("POST", "/run", json.dumps(payload).encode(), "application/json"))[0]


def python(code, **overrides):
    """Chay mot doan Python trong sandbox voi gioi han mac dinh."""
    payload = load("python-run")
    cmd = payload["cmd"][0]
    cmd["copyIn"] = {"main.py": {"content": code}}
    cmd["files"][0] = {"content": ""}
    cmd.update(overrides)
    return run(payload)


def out(r):
    return r.get("files", {}).get("stdout", "")


def brief(r):
    keep = {k: r.get(k) for k in ("status", "exitStatus", "error", "memory", "time", "fileError")}
    keep["stdout"] = out(r)[:200]
    keep["stderr"] = r.get("files", {}).get("stderr", "")[:800]
    return json.dumps(keep, ensure_ascii=False)


def expect(r, status=None, stdout=None):
    if status is not None:
        assert r["status"] == status, brief(r)
    if stdout is not None:
        assert out(r).strip() == stdout, brief(r)


def test(name):
    def wrap(fn):
        try:
            note = fn() or ""
            results.append(True)
            print(f"PASS  {name}  {note}")
        except Exception as e:  # moi loi deu tinh la test fail, chay tiep test sau
            results.append(False)
            print(f"FAIL  {name}\n      {type(e).__name__}: {e}")
        return fn
    return wrap


def compile_and_run(lang, artifact):
    compiled = run(load(f"{lang}-compile"))
    expect(compiled, "Accepted")
    file_id = compiled["fileIds"][artifact]
    try:
        payload = load(f"{lang}-run")
        payload["cmd"][0]["copyIn"][artifact]["fileId"] = file_id
        r = run(payload)
        expect(r, "Accepted", "4000000000")
        return f"time={r['time'] // 10**6}ms memory={r['memory'] // MB}MB"
    finally:
        http("DELETE", f"/file/{file_id}")


try:
    VERSION = json.loads(http("GET", "/version"))
except (urllib.error.URLError, OSError, ValueError) as e:
    sys.exit(f"Khong goi duoc {BASE}/version: {e}\n"
             "Da chay `docker compose up -d --build go-judge` chua?")
print(f"go-judge {VERSION.get('buildVersion', VERSION)} tai {BASE}\n")


@test("F1a /run Python")
def _():
    expect(run(load("python-run")), "Accepted", "8")


@test("F1b /run C++17: bien dich mot lan, chay bang fileId")
def _():
    return compile_and_run("cpp", "main")


@test("F1c /run Java 17: bien dich mot lan, chay bang fileId")
def _():
    return compile_and_run("java", "Main.jar")


@test("F2  /file: upload, list, tai, dung trong /run, xoa")
def _():
    source = b'print("hello from /file")\n'
    boundary = uuid.uuid4().hex
    body = (f"--{boundary}\r\n"
            'Content-Disposition: form-data; name="file"; filename="hello.py"\r\n'
            "Content-Type: text/plain\r\n\r\n").encode() + source + f"\r\n--{boundary}--\r\n".encode()
    file_id = json.loads(http("POST", "/file", body, f"multipart/form-data; boundary={boundary}"))
    try:
        assert file_id in json.loads(http("GET", "/file")), "file khong co trong GET /file"
        assert http("GET", f"/file/{file_id}") == source, "noi dung tai ve khac noi dung upload"
        expect(python("", copyIn={"main.py": {"fileId": file_id}}), "Accepted", "hello from /file")
    finally:
        http("DELETE", f"/file/{file_id}")
    assert file_id not in json.loads(http("GET", "/file")), "file van con sau khi DELETE"


@test("E1  loi bien dich C++")
def _():
    payload = copy.deepcopy(load("cpp-compile"))
    payload["cmd"][0]["copyIn"]["main.cpp"]["content"] = "int main(){ return 0 }\n"
    payload["cmd"][0].pop("copyOutCached")
    r = run(payload)
    expect(r, "Nonzero Exit Status")
    assert "error" in r["files"]["stderr"], brief(r)


@test("E2  loi runtime")
def _():
    expect(python("raise SystemExit(3)\n"), "Nonzero Exit Status")


@test("L1  qua thoi gian")
def _():
    expect(python("while True:\n    pass\n"), "Time Limit Exceeded")


@test("L2  dung 150MB (duoi gioi han 256MB) van chay duoc")
def _():
    expect(python("b = b'x' * (150 * 1024 * 1024)\nprint(len(b))\n"), "Accepted")


@test("L3  dung 400MB (qua gioi han 256MB) bi chan")
def _():
    expect(python("b = b'x' * (400 * 1024 * 1024)\nprint(len(b))\n"), "Memory Limit Exceeded")


@test("L4  qua output")
def _():
    r = python("while True:\n    print('x' * 1000)\n")
    assert r["status"] != "Accepted", brief(r)
    assert len(out(r)) <= 65537, f"stdout dai {len(out(r))} byte"
    return f"status={r['status']}"


@test("L5  fork bomb bi chan, server van song")
def _():
    r = python("import os\nwhile True:\n    os.fork()\n")
    assert r["status"] != "Accepted", brief(r)
    expect(run(load("python-run")), "Accepted", "8")
    return f"status={r['status']}"


@test("N1  sandbox khong co mang (chi co loopback, khong ra internet)")
def _():
    expect(python(
        "import socket\n"
        "names = [n for _, n in socket.if_nameindex()]\n"
        "assert set(names) <= {'lo'}, names\n"
        "try:\n"
        "    socket.create_connection(('1.1.1.1', 53), 2)\n"
        "    print('OPEN')\n"
        "except OSError:\n"
        "    print('BLOCKED')\n"), "Accepted", "BLOCKED")


@test("N2  sandbox khong toi duoc postgres va API go-judge")
def _():
    expect(python(
        "import socket\n"
        "for target in (('postgres', 5432), ('127.0.0.1', 5050)):\n"
        "    try:\n"
        "        socket.create_connection(target, 2)\n"
        "        print('OPEN', target)\n"
        "    except OSError:\n"
        "        print('BLOCKED')\n"), "Accepted", "BLOCKED\nBLOCKED")


@test("S1  code nguoi dung khong chay bang root")
def _():
    r = python("import os\nprint(os.getuid(), os.getgid())\n")
    expect(r, "Accepted")
    uid, gid = map(int, out(r).split())
    assert uid != 0 and gid != 0, brief(r)
    return f"uid={uid} gid={gid}"


@test("S2  khong ghi duoc vao /usr")
def _():
    expect(python(
        "try:\n"
        "    open('/usr/codearena-probe', 'w')\n"
        "    print('WRITABLE')\n"
        "except OSError:\n"
        "    print('DENIED')\n"), "Accepted", "DENIED")


@test("S3  khong doc duoc /etc/shadow")
def _():
    expect(python(
        "try:\n"
        "    open('/etc/shadow').read()\n"
        "    print('READABLE')\n"
        "except OSError:\n"
        "    print('DENIED')\n"), "Accepted", "DENIED")


print(f"\n{sum(results)}/{len(results)} test dat")
sys.exit(0 if all(results) else 1)
