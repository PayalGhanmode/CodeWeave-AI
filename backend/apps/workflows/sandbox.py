"""Sends a project to the isolated container and reads the results.

The answer comes from a place where untrusted code ran, so it is checked like any other input.
"""

import json
import time
from http.client import HTTPConnection, HTTPException
from typing import Literal

from django.conf import settings
from pydantic import BaseModel, Field, ValidationError

MAX_PROJECT_BYTES = 20 * 1024 * 1024
MAX_ANSWER_BYTES = 4 * 1024 * 1024
RUN_SECONDS = 240
START_SECONDS = 45


class SandboxFailed(Exception):
    """The message is shown to people."""


class TestCase(BaseModel):
    __test__ = False

    name: str = Field(max_length=300)
    file: str = Field(max_length=300)
    status: Literal["passed", "failed"]
    durationMs: int = Field(ge=0)
    message: str = Field(default="", max_length=2000)


class ScanFinding(BaseModel):
    rule: str = Field(max_length=20)
    severity: Literal["LOW", "MEDIUM", "HIGH", "UNDEFINED"]
    text: str = Field(max_length=500)
    path: str = Field(max_length=1000)
    line: int = Field(ge=0)


class SandboxReport(BaseModel):
    # None means that the time was up.
    exit_code: int | None
    output: str = Field(max_length=10_000)
    coverage: int = Field(ge=0, le=100)
    tests: list[TestCase] = Field(max_length=500)
    findings: list[ScanFinding] = Field(max_length=50)

    @property
    def failed(self) -> list[TestCase]:
        return [test for test in self.tests if test.status == "failed"]

    @property
    def is_broken(self) -> bool:
        """The tests could not run at all. Exit code 5 only means that there are none."""
        return self.exit_code is None or (self.exit_code not in {0, 5} and not self.failed)


def run(files: dict[str, str], scan: list[str]) -> SandboxReport:
    body = json.dumps({"files": files, "scan": scan}).encode()
    if len(body) > MAX_PROJECT_BYTES:
        raise SandboxFailed("This repository is too large to test here.")
    deadline = time.monotonic() + START_SECONDS
    while True:
        connection = HTTPConnection(settings.SANDBOX_HOST, timeout=RUN_SECONDS)
        try:
            # The container restarts after each run, so it may need a moment.
            connection.connect()
        except OSError as error:
            connection.close()
            if time.monotonic() > deadline:
                raise SandboxFailed("The test container is not running.") from error
            time.sleep(1)
            continue
        return _send(connection, body)


def _send(connection: HTTPConnection, body: bytes) -> SandboxReport:
    try:
        connection.request("POST", "/run", body, {"Content-Type": "application/json"})
        response = connection.getresponse()
        data = response.read(MAX_ANSWER_BYTES + 1)
        if response.status != 200 or len(data) > MAX_ANSWER_BYTES:
            raise SandboxFailed("The test container could not run this project.")
        return SandboxReport.model_validate_json(data)
    except (OSError, HTTPException, ValidationError) as error:
        raise SandboxFailed("The test container stopped while it ran the tests.") from error
    finally:
        connection.close()
