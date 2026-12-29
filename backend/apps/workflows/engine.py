"""Runs the agents for one task, and saves what they do as it happens.

This first version ends with a proposed change. Nothing is tested or sent to GitHub yet.
"""

import time

from django.conf import settings
from django.utils import timezone

from ai_engine.agents import changes, steps
from ai_engine.agents.contracts import RepositoryReport
from ai_engine.llm.gemini import Gemini
from ai_engine.rag import files
from ai_engine.rag.redaction import redact
from apps.agent_settings.models import AgentKey, AgentSetting, ModelSettings
from apps.notifications import services as notifications
from apps.repositories import code_search, indexing
from apps.repositories.models import Repository
from apps.workflows.models import Workflow, WorkflowStatus

STAGE_KEYS = [*AgentKey.values, "approval", "pull_request"]
MAX_CODE_LENGTH = 120_000
MAX_EXCERPTS = 10
BUILD_ATTEMPTS = 3


class RunFailed(Exception):
    """The message is shown to people."""


class RunStopped(Exception):
    """Someone cancelled the task."""


class Progress:
    """Saves each step in the form the screens read. Times are in milliseconds."""

    def __init__(self, workflow: Workflow):
        self._workflow = workflow
        self._events: list[dict] = []
        self._stages = {key: _new_stage(key) for key in STAGE_KEYS}
        self._current: dict | None = None
        self._started = 0.0

    def start(self, key: str) -> None:
        self._current = self._stages[key]
        self._current["status"] = "running"
        self._started = time.monotonic()
        self._event("Started", "info")

    def log(self, text: str) -> None:
        if self._current:
            self._current["log"].append({"at": _now(), "text": text[:600]})
            self._current["progress"] = 0.5
        self._save()

    def finish(self, text: str, tokens: int) -> None:
        self._end("completed", tokens)
        self._event(text, "success")

    def fail(self, text: str, tokens: int) -> None:
        if self._current:
            self._end("failed", tokens)
        self._event(text, "error")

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


class Run:
    def __init__(self, workflow: Workflow):
        self._workflow = workflow
        self._repository = workflow.repository
        self._task = redact(f"{workflow.title}\n\n{workflow.description}")
        saved = ModelSettings.objects.filter(organization_id=workflow.organization_id).first()
        self._models = saved or ModelSettings()
        own_models = AgentSetting.objects.filter(organization_id=workflow.organization_id)
        self._own_models = dict(own_models.exclude(model="").values_list("key", "model"))
        self._llm = Gemini(settings.GEMINI_API_KEY, self._check_allowed)
        self._tokens_before = 0
        self.progress = Progress(workflow)

    def _check_allowed(self) -> None:
        """Runs before every request, so that taking permission away works at once."""
        if not Workflow.objects.filter(
            pk=self._workflow.pk, status=WorkflowStatus.RUNNING
        ).exists():
            raise RunStopped
        if not Repository.objects.filter(
            pk=self._repository.pk, allows_external_models=True
        ).exists():
            raise RunFailed("AI models are no longer allowed to read this repository.")
        if self._llm.tokens >= self._models.token_budget:
            raise RunFailed("This task used its whole token budget. An admin can raise it.")

    def _start(self, key: str) -> steps.Ask:
        """Returns the function this agent uses to ask its model."""
        self.progress.start(key)
        self._tokens_before = self._llm.tokens
        first = self._own_models.get(key) or self._models.primary_model
        models = [model for model in (first, self._models.fallback_model) if model]
        return lambda instructions, text, answer: self._llm.ask(models, instructions, text, answer)

    def _finish(self, text: str) -> None:
        self.progress.finish(text, self.stage_tokens)

    @property
    def stage_tokens(self) -> int:
        return self._llm.tokens - self._tokens_before

    def execute(self) -> list[changes.FileChange]:
        if not settings.GEMINI_API_KEY:
            raise RunFailed("The server has no Gemini key. Add GEMINI_API_KEY to .env.")
        if self._workflow.target_branch != self._repository.default_branch:
            raise RunFailed(
                f"Agents can only work on {self._repository.default_branch} for now. "
                "Create the task again for that branch."
            )

        ask = self._start(AgentKey.REQUIREMENTS)
        specification = steps.specify(ask, self._task)
        self.progress.log(specification.summary)
        for item in specification.acceptance_criteria:
            self.progress.log(f"Done when: {item}")
        for item in specification.assumptions:
            self.progress.log(f"Assumed: {item}")
        self._finish("Wrote the specification")

        ask = self._start(AgentKey.REPOSITORY)
        report, code, paths = self._explore(ask, specification)
        self._finish(
            f"Read {len(code)} of {len(paths)} files closely" if paths else "Repository is empty"
        )

        shown = "\n\n".join(f"--- {path}\n{text}" for path, text in code.items())
        shown = shown or "This repository has no files yet."
        ask = self._start(AgentKey.PLANNING)
        plan = steps.plan(ask, self._task, specification, report.summary, shown)
        for number, step in enumerate(plan.steps, 1):
            self.progress.log(f"{number}. {step.title}: {step.detail}")
        self._finish(f"Planned {len(plan.steps)} steps")

        ask = self._start(AgentKey.DEVELOPMENT)
        problem = ""
        for _ in range(BUILD_ATTEMPTS):
            proposal = steps.build(ask, self._task, specification, plan, shown, problem)
            try:
                result = changes.apply(proposal, code, set(paths))
            except changes.ChangeRejected as error:
                problem = str(error)
                self.progress.log(f"Refused a change: {problem}")
                continue
            self.progress.log(proposal.summary)
            self._save_changes(result, proposal.summary)
            self._finish(f"Proposed changes to {len(result)} files")
            return result
        raise RunFailed("The Developer agent could not write a change that fits your code.")

    def _explore(self, ask, specification) -> tuple[RepositoryReport, dict[str, str], list[str]]:
        self.progress.log("Reading the newest code from GitHub")
        indexing.index(self._repository)
        self._repository.refresh_from_db()
        paths = list(self._repository.files.order_by("path").values_list("path", flat=True))
        if not paths:
            self.progress.log("There is no code yet, so the change starts from nothing")
            return RepositoryReport(summary="The repository is empty.", files=[]), {}, []

        question = " ".join([self._task, *specification.acceptance_criteria])
        matches = code_search.search(self._repository, question)["results"][:MAX_EXCERPTS]
        excerpts = "\n\n".join(
            f"--- {item['path']}:{item['start_line']}-{item['end_line']}\n{item['content']}"
            for item in matches
        )
        report = steps.explore(ask, self._task, specification, paths, excerpts)
        self.progress.log(report.summary)
        known = set(paths)
        chosen = {item.path: item.reason for item in report.files if item.path in known}
        code: dict[str, str] = {}
        length = 0
        contents = indexing.read_files(self._repository, set(chosen)) if chosen else {}
        for path, reason in chosen.items():
            text = contents.get(path)
            if text is None:
                continue
            if redact(text) != text:
                self.progress.log(f"{path} may hold a secret, so agents do not open it")
                continue
            length += len(text)
            if length > MAX_CODE_LENGTH:
                self.progress.log("The other files are too long to read in one task")
                break
            code[path] = text
            self.progress.log(f"{path}: {reason}")
        return report, code, paths

    def _save_changes(self, result: list[changes.FileChange], summary: str) -> None:
        Workflow.objects.filter(pk=self._workflow.pk).update(
            changes=[
                {
                    "path": item.path,
                    "language": files.language_of(item.path),
                    "summary": summary,
                    "before": item.before,
                    "after": item.after,
                }
                for item in result
            ]
        )


def claim(workflow_id: str) -> Workflow | None:
    """Only one worker can win this update, so a repeated message does nothing."""
    waiting = Workflow.objects.filter(pk=workflow_id, status=WorkflowStatus.QUEUED)
    if not waiting.update(status=WorkflowStatus.RUNNING, updated_at=timezone.now()):
        return None
    return Workflow.objects.select_related("repository").get(pk=workflow_id)


def close(workflow: Workflow, status: WorkflowStatus, title: str, text: str) -> None:
    running = Workflow.objects.filter(pk=workflow.pk, status=WorkflowStatus.RUNNING)
    now = timezone.now()
    if running.update(status=status, finished_at=now, updated_at=now):
        notifications.notify(
            [workflow.created_by_id],
            workflow.organization_id,
            title=title,
            text=f"“{workflow.title}”: {text}",
            link=f"/app/workflows/{workflow.pk}",
        )
