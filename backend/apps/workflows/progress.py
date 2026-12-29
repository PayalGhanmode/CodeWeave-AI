"""Saves what the agents do, in the form the screens read. Times are in milliseconds."""

import time

from django.utils import timezone

from apps.agent_settings.models import AgentKey
from apps.workflows.models import Workflow, WorkflowStatus

STAGE_KEYS = [*AgentKey.values, "approval", "pull_request"]
REWORK_KEYS = [AgentKey.DEVELOPMENT, AgentKey.TESTING, AgentKey.REVIEW, AgentKey.SECURITY]


class RunStopped(Exception):
    """Someone cancelled the task."""


class Progress:
    def __init__(self, workflow: Workflow, *, resume: bool = False):
        self._workflow = workflow
        self._events: list[dict] = list(workflow.events) if resume else []
        self._stages = {key: _new_stage(key) for key in STAGE_KEYS}
        if resume:
            self._stages |= {stage["key"]: stage for stage in workflow.stages}
        self._current: dict | None = None
        self._started = 0.0

    def start(self, key: str) -> None:
        self._begin(key)
        self._event("Started", "info")

    def wait_for_decision(self) -> None:
        self._begin("approval")
        self._event("Waiting for your decision", "waiting")

    def decide(self, status: str, text: str) -> None:
        self._current = self._stages["approval"]
        self._current.update(status=status, progress=1)
        self._event(text, "success" if status == "completed" else "error")

    def hand_back(self, text: str) -> None:
        """Publishing did not work, so the change waits for a decision again."""
        self._stages["pull_request"] = _new_stage("pull_request")
        self._begin("approval")
        self._event(text, "error")

    def log(self, text: str) -> None:
        if self._current:
            self._current["log"].append({"at": _now(), "text": text[:600]})
            self._current["progress"] = 0.5
        self._save()

    def finish(self, text: str, tokens: int = 0) -> None:
        self._end("completed", tokens)
        self._event(text, "success")

    def fail(self, text: str, tokens: int = 0) -> None:
        if self._current:
            self._end("failed", tokens)
        self._event(text, "error")

    def new_round(self, number: int) -> None:
        """Keeps the finished round as history and clears the stages that run again."""
        for key in REWORK_KEYS:
            old = self._stages[key]
            fresh = {**_new_stage(key), "round": number, "runs": old["runs"]}
            if old["status"] != "waiting":
                texts = [event["text"] for event in self._events if event["stage"] == key]
                run = {
                    "round": old["round"],
                    "status": old["status"],
                    "durationMs": old["elapsedMs"],
                    "tokens": old["tokens"],
                    "summary": texts[-1] if texts else "",
                }
                fresh["runs"] = [*old["runs"], run]
            self._stages[key] = fresh

    def _begin(self, key: str) -> None:
        self._current = self._stages[key]
        self._current["status"] = "running"
        self._started = time.monotonic()

    def _end(self, status: str, tokens: int) -> None:
        elapsed = int((time.monotonic() - self._started) * 1000)
        self._current.update(status=status, tokens=tokens, elapsedMs=elapsed)
        if status == "completed":
            self._current["progress"] = 1

    def _event(self, text: str, tone: str) -> None:
        stage = self._current["key"] if self._current else "supervisor"
        entry = {"id": len(self._events) + 1, "at": _now(), "stage": stage, "tone": tone}
        self._events.append({**entry, "text": text[:600]})
        self._save()

    def _save(self) -> None:
        running = Workflow.objects.filter(pk=self._workflow.pk, status=WorkflowStatus.RUNNING)
        saved = running.update(
            stages=list(self._stages.values()), events=self._events, updated_at=timezone.now()
        )
        if not saved:
            raise RunStopped


def _new_stage(key: str) -> dict:
    empty = {"round": 1, "elapsedMs": 0, "progress": 0, "tokens": 0, "log": [], "runs": []}
    return {"key": key, "status": "waiting", **empty}


def _now() -> int:
    return int(time.time() * 1000)
