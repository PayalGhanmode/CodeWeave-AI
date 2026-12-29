"""Tests one project and then exits. Docker starts a clean container for the next one."""

import json
import os
import re
import signal
import subprocess
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from xml.etree import ElementTree

WORK = Path("/work")
PROJECT = WORK / "project"
MAX_BODY_BYTES = 40 * 1024 * 1024
TEST_SECONDS = 150
SCAN_SECONDS = 40
MAX_TESTS = 500
OUTPUT_LENGTH = 6000


def write_files(files: dict[str, str]) -> None:
    root = PROJECT.resolve()
    for name, text in files.items():
        path = (root / name).resolve()
        if not path.is_relative_to(root) or path == root:
            raise ValueError("A path leaves the project.")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8", newline="")


def run(command: list[str], seconds: int) -> tuple[int | None, str]:
    """Returns no exit code when the time is up."""
    folders = [str(PROJECT), str(PROJECT / "src")]
    environment = {
        "PATH": os.environ["PATH"],
        "HOME": str(WORK),
        "PYTHONPATH": os.pathsep.join(folders),
        "PYTHONDONTWRITEBYTECODE": "1",
    }
    log = WORK / "output.txt"
    with log.open("wb") as output:
        process = subprocess.Popen(
            [sys.executable, "-m", *command],
            cwd=PROJECT,
            env=environment,
            stdin=subprocess.DEVNULL,
            stdout=output,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
        try:
            code = process.wait(seconds)
        except subprocess.TimeoutExpired:
            code = None
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        process.wait()
    with log.open("rb") as output:
        output.seek(max(0, log.stat().st_size - OUTPUT_LENGTH * 4))
        return code, output.read().decode(errors="replace")[-OUTPUT_LENGTH:]


def django_options() -> list[str]:
    manage = PROJECT / "manage.py"
    if not manage.is_file():
        return []
    found = re.search(r"DJANGO_SETTINGS_MODULE[\"'],\s*[\"']([\w.]+)", manage.read_text())
    return [f"--ds={found[1]}"] if found else []


def run_tests() -> dict:
    report, coverage = WORK / "report.xml", WORK / "coverage.json"
    command = ["pytest", "-q", "--tb=short", "-p", "no:cacheprovider", "-o", "addopts="]
    command += ["-o", "junit_family=xunit1", f"--junitxml={report}"]
    command += ["--cov=.", f"--cov-report=json:{coverage}", *django_options()]
    code, output = run(command, TEST_SECONDS)
    percent = 0
    if coverage.is_file():
        percent = round(json.loads(coverage.read_text())["totals"]["percent_covered"])
    tests = read_report(report) if report.is_file() else []
    return {"exit_code": code, "output": output, "coverage": percent, "tests": tests}


def read_report(report: Path) -> list[dict]:
    tests = []
    for case in list(ElementTree.parse(report).iter("testcase"))[:MAX_TESTS]:
        if case.find("skipped") is not None:
            continue
        problem = case.find("failure")
        if problem is None:
            problem = case.find("error")
        test = {
            "name": case.get("name", "")[:300],
            "file": (case.get("file") or case.get("classname") or case.get("name") or "")[:300],
            "status": "passed" if problem is None else "failed",
            "durationMs": round(float(case.get("time") or 0) * 1000),
        }
        if problem is not None:
            test["message"] = (problem.text or problem.get("message") or "")[-1500:].strip()
        tests.append(test)
    return tests


def scan(paths: list[str]) -> list[dict]:
    """Looks for risky Python code. B101 is skipped, because tests use assert."""
    targets = [f"./{path}" for path in paths if (PROJECT / path).is_file()]
    if not targets:
        return []
    result = WORK / "scan.json"
    run(["bandit", "-q", "-f", "json", "-s", "B101", "-o", str(result), *targets], SCAN_SECONDS)
    if not result.is_file():
        return []
    return [
        {
            "rule": item["test_id"],
            "severity": item["issue_severity"],
            "text": item["issue_text"][:500],
            "path": os.path.normpath(item["filename"]),
            "line": item["line_number"],
        }
        for item in json.loads(result.read_text())["results"][:50]
    ]


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        self.server.is_used = True
        # Refuses the next project at once, so that it waits for a clean container.
        self.server.socket.close()
        try:
            size = int(self.headers["Content-Length"])
            if size > MAX_BODY_BYTES:
                raise ValueError("The project is too large.")
            job = json.loads(self.rfile.read(size))
            PROJECT.mkdir()
            write_files(job["files"])
            # Scanned first, because tests could change the files.
            findings = scan(job["scan"])
            answer = {**run_tests(), "findings": findings}
            self.reply(200, answer)
        except Exception as error:
            self.reply(500, {"error": f"{type(error).__name__}: {error}"[:500]})

    def reply(self, status: int, body: dict) -> None:
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    server = HTTPServer(("0.0.0.0", 8080), Handler)
    server.is_used = False
    while not server.is_used:
        server.handle_request()
