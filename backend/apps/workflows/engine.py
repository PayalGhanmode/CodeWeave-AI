"""Runs the agents for one task, up to the point where a person has to decide.

Nothing is sent to GitHub here. That only happens after an approval, in delivery.py.
"""

from difflib import unified_diff

from django.conf import settings
from django.utils import timezone

from ai_engine.agents import changes, steps
from ai_engine.agents.contracts import Plan, RepositoryReport, Review, Specification
from ai_engine.llm.gemini import Gemini
from ai_engine.rag import files
from ai_engine.rag.redaction import redact
from apps.agent_settings.models import AgentKey, AgentSetting, ModelSettings
from apps.notifications import services as notifications
from apps.repositories import code_search, indexing
from apps.repositories.models import Repository
from apps.workflows import sandbox
from apps.workflows.models import Workflow, WorkflowStatus
from apps.workflows.progress import Progress, RunStopped

MAX_CODE_LENGTH = 120_000
MAX_EXCERPTS = 10
BUILD_ATTEMPTS = 3
MAX_ROUNDS = 3
MAX_PROBLEM_LENGTH = 6000
BANDIT_SEVERITY = {"HIGH": "critical", "MEDIUM": "major"}


class RunFailed(Exception):
    """The message is shown to people."""


class Run:
    def __init__(self, workflow: Workflow):
        self._workflow = workflow
        self._repository = workflow.repository
        self._task = redact(f"{workflow.title}\n\n{workflow.description}")
        if workflow.feedback:
            wishes = "\n".join(f"- {redact(item)}" for item in workflow.feedback)
            self._task += f"\n\nAfter reading an earlier version, people asked for:\n{wishes}"
        saved = ModelSettings.objects.filter(organization_id=workflow.organization_id).first()
        self._models = saved or ModelSettings()
        own_models = AgentSetting.objects.filter(organization_id=workflow.organization_id)
        self._own_models = dict(own_models.exclude(model="").values_list("key", "model"))
        self._is_off = set(own_models.filter(is_enabled=False).values_list("key", flat=True))
        self._llm = Gemini(settings.GEMINI_API_KEY, self._check_allowed)
        self._tokens_before = 0
        self.progress = Progress(workflow)
        # The files agents may edit, as they were and as they are now.
        self._original: dict[str, str] = {}
        self._current: dict[str, str] = {}
        self._paths: set[str] = set()
        # The whole repository, for the tests.
        self._project: dict[str, str] = {}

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

    def execute(self) -> None:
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
        self._load(code, paths)
        self._finish(
            f"Read {len(code)} of {len(paths)} files closely" if paths else "Repository is empty"
        )

        ask = self._start(AgentKey.PLANNING)
        plan = steps.plan(ask, self._task, specification, report.summary, self._shown())
        for number, step in enumerate(plan.steps, 1):
            self.progress.log(f"{number}. {step.title}: {step.detail}")
        self._finish(f"Planned {len(plan.steps)} steps")

        self._build_until_good(specification, plan)
        if AgentKey.DOCUMENTATION not in self._is_off:
            self._document()
        self.progress.wait_for_decision()

    def _load(self, code: dict[str, str], paths: list[str]) -> None:
        """Goes on from the earlier change, unless the code on GitHub is different now."""
        sha = self._repository.indexed_sha
        self._paths = set(paths)
        self._original, self._current = dict(code), dict(code)
        self._project = indexing.read_files(self._repository) if paths else {}
        if self._workflow.base_sha == sha:
            for item in self._workflow.changes:
                if item["path"] in self._paths:
                    self._original[item["path"]] = item["before"]
                self._current[item["path"]] = item["after"]
        Workflow.objects.filter(pk=self._workflow.pk).update(base_sha=sha, changes=[], results={})

    def _build_until_good(self, specification: Specification, plan: Plan) -> None:
        """Problems go back to the Developer. After the last round, a person sees what is left."""
        problem = ""
        for number in range(1, MAX_ROUNDS + 1):
            is_last = number == MAX_ROUNDS
            if number > 1:
                self.progress.new_round(number)
            changed = self._build(specification, plan, problem)
            report, problem = self._test(changed)
            if problem and not is_last:
                continue
            findings = self._inspect(specification, changed, report)
            self._save_results(report, problem, findings)
            serious = [item for item in findings if item["severity"] != "minor"]
            if is_last or not serious:
                return
            problem = "\n".join(
                f"{item['path']}:{item['line']} {item['title']}. {item['detail']} "
                f"{item['suggestion']}"
                for item in serious
            )

    def _build(
        self, specification: Specification, plan: Plan, problem: str
    ) -> list[changes.FileChange]:
        ask = self._start(AgentKey.DEVELOPMENT)
        for _ in range(BUILD_ATTEMPTS):
            proposal = steps.build(ask, self._task, specification, plan, self._shown(), problem)
            try:
                changed = self._apply(proposal)
            except changes.ChangeRejected as error:
                problem = f"{problem}\nYour last change was refused: {error}".strip()
                self.progress.log(f"Refused a change: {error}")
                continue
            self.progress.log(proposal.summary)
            self._save_changes(changed, proposal.summary)
            self._finish(f"Proposed changes to {len(changed)} files")
            return changed
        raise RunFailed("The Developer agent could not write a change that fits your code.")

    def _apply(self, proposal) -> list[changes.FileChange]:
        new = changes.apply(proposal, self._current, self._paths | set(self._current))
        current = {**self._current, **{item.path: item.after for item in new}}
        changed = changes.compare(self._original, current)
        self._current = current
        return changed

    def _test(self, changed: list[changes.FileChange]) -> tuple[sandbox.SandboxReport, str]:
        """Returns the results, and what the Developer has to fix."""
        self._start(AgentKey.TESTING)
        project = {**self._project, **{item.path: item.after for item in changed}}
        if not any(path.endswith(".py") for path in project):
            report = sandbox.SandboxReport(
                exit_code=5, output="", coverage=0, tests=[], findings=[]
            )
            self._save_results(report, "", [])
            self._finish("There is no Python code, so nothing was tested")
            return report, ""

        self.progress.log("Running the tests in a container without internet")
        scan = [
            item.path
            for item in changed
            if item.path.endswith(".py") and "test" not in item.path.lower()
        ]
        report = sandbox.run(project, scan)
        problem = _test_problem(report)
        self._save_results(report, problem, [])
        for test in report.failed[:10]:
            self.progress.log(f"Failed: {test.name}")
        if problem:
            summary = f"{len(report.failed)} of {len(report.tests)} tests failed"
            self.progress.fail(summary if report.failed else problem.partition("\n")[0])
        else:
            self._finish(f"All {len(report.tests)} tests passed")
        return report, redact(problem)[:MAX_PROBLEM_LENGTH]

    def _inspect(
        self,
        specification: Specification,
        changed: list[changes.FileChange],
        report: sandbox.SandboxReport,
    ) -> list[dict]:
        text = self._change_text(changed)
        lengths = {item.path: len(item.after.splitlines()) for item in changed}

        ask = self._start(AgentKey.REVIEW)
        findings = _to_findings(
            "review", steps.review(ask, self._task, specification, text), lengths
        )
        self._finish(f"Reported {len(findings)} findings")

        ask = self._start(AgentKey.SECURITY)
        scanned = [
            {
                "source": "security",
                "severity": BANDIT_SEVERITY.get(item.severity, "minor"),
                "title": f"Scanner rule {item.rule}",
                "detail": item.text,
                "suggestion": "Check whether this is a real risk here.",
                "path": item.path,
                "line": min(max(item.line, 1), lengths[item.path] or 1),
            }
            for item in report.findings
            if item.path in lengths
        ]
        self.progress.log(f"The Bandit scanner reported {len(scanned)} findings")
        found = _to_findings(
            "security", steps.secure(ask, self._task, specification, text), lengths
        )
        self._finish(f"Reported {len(scanned) + len(found)} findings")
        return [
            {"id": str(number), **item}
            for number, item in enumerate([*findings, *scanned, *found], 1)
        ]

    def _document(self) -> None:
        ask = self._start(AgentKey.DOCUMENTATION)
        readme = self._project.get("README.md")
        if readme and "README.md" not in self._current and redact(readme) == readme:
            self._original["README.md"] = self._current["README.md"] = readme
        documents = {
            path: text for path, text in self._current.items() if path.lower().endswith(".md")
        }
        changed = changes.compare(self._original, self._current)
        proposal = steps.document(ask, self._task, self._change_text(changed), _listing(documents))
        touched = [item.path for item in (*proposal.edits, *proposal.new_files)]
        if not touched:
            self._finish("No documentation was needed")
            return
        try:
            # Anything else would change code after its tests.
            if not all(path.lower().endswith(".md") for path in touched):
                raise changes.ChangeRejected("Only .md files may change here.")
            changed = self._apply(proposal)
        except changes.ChangeRejected as error:
            self.progress.log(f"Refused a change: {error}")
            self._finish("The documentation was left as it is")
            return
        self.progress.log(proposal.summary)
        self._save_changes(changed, proposal.summary, only=set(touched))
        self._finish("Updated the documentation")

    def _shown(self) -> str:
        return _listing(self._current) or "This repository has no files yet."

    def _change_text(self, changed: list[changes.FileChange]) -> str:
        parts = []
        for item in changed:
            if item.path in self._original:
                before, after = item.before.splitlines(), item.after.splitlines()
                lines = unified_diff(before, after, "before", "after", lineterm="", n=3)
                parts.append(f"--- What changed in {item.path}\n" + "\n".join(lines))
            numbered = "\n".join(
                f"{number}: {line}" for number, line in enumerate(item.after.splitlines(), 1)
            )
            parts.append(f"--- New version of {item.path}\n{numbered}")
        text = "\n\n".join(parts)
        if len(text) > MAX_CODE_LENGTH:
            self.progress.log("The change is long, so only its first part was read")
        return text[:MAX_CODE_LENGTH]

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

    def _save_changes(
        self, changed: list[changes.FileChange], summary: str, only: set[str] | None = None
    ) -> None:
        """`only` names the files the summary is about. Others keep the one they have."""
        rows = Workflow.objects.filter(pk=self._workflow.pk)
        known = {
            item["path"]: item["summary"] for item in rows.values_list("changes", flat=True)[0]
        }
        rows.update(
            changes=[
                {
                    "path": item.path,
                    "language": files.language_of(item.path),
                    "summary": summary
                    if only is None or item.path in only
                    else known.get(item.path, summary),
                    "before": item.before,
                    "after": item.after,
                }
                for item in changed
            ]
        )

    def _save_results(
        self, report: sandbox.SandboxReport, problem: str, findings: list[dict]
    ) -> None:
        untested = "" if report.tests and not report.is_broken else problem.partition("\n")[0]
        if not report.tests and not untested:
            untested = "Nothing was tested, because there is no Python code"
        Workflow.objects.filter(pk=self._workflow.pk).update(
            results={
                "score": _score(findings, is_tested=not problem and not untested),
                "coverage": report.coverage,
                "tests": [test.model_dump() for test in report.tests],
                "testProblem": untested,
                "findings": findings,
            }
        )


def _listing(contents: dict[str, str]) -> str:
    return "\n\n".join(f"--- {path}\n{text}" for path, text in contents.items())


def _test_problem(report: sandbox.SandboxReport) -> str:
    """The first line is also shown to people."""
    if report.exit_code is None:
        return "The tests took too long and were stopped"
    if report.failed:
        details = "\n\n".join(f"{test.name}:\n{test.message}" for test in report.failed[:10])
        return f"{len(report.failed)} tests failed\n{details}"
    if report.is_broken:
        return f"The tests could not run\n{report.output}"
    if not report.tests:
        return "No tests were found\nAdd pytest tests for this change."
    return ""


def _score(findings: list[dict], *, is_tested: bool) -> int:
    """100 is a tested change without findings."""
    cost = {"critical": 25, "major": 10, "minor": 3}
    lost = sum(cost[item["severity"]] for item in findings) + (0 if is_tested else 40)
    return max(0, 100 - lost)


def _to_findings(source: str, review: Review, lengths: dict[str, int]) -> list[dict]:
    """Drops findings about files that are not part of the change."""
    return [
        {**item.model_dump(), "source": source, "line": min(item.line, lengths[item.path] or 1)}
        for item in review.findings
        if item.path in lengths
    ]


def claim(workflow_id: str) -> Workflow | None:
    """Only one worker can win this update, so a repeated message does nothing."""
    waiting = Workflow.objects.filter(pk=workflow_id, status=WorkflowStatus.QUEUED)
    if not waiting.update(status=WorkflowStatus.RUNNING, updated_at=timezone.now()):
        return None
    return Workflow.objects.select_related("repository").get(pk=workflow_id)


def close(workflow: Workflow, status: WorkflowStatus, title: str, text: str) -> None:
    running = Workflow.objects.filter(pk=workflow.pk, status=WorkflowStatus.RUNNING)
    now = timezone.now()
    is_waiting = status == WorkflowStatus.AWAITING_APPROVAL
    page = "approvals" if is_waiting else "workflows"
    if running.update(status=status, finished_at=None if is_waiting else now, updated_at=now):
        notifications.notify(
            [workflow.created_by_id],
            workflow.organization_id,
            title=title,
            text=f"“{workflow.title}”: {text}",
            link=f"/app/{page}/{workflow.pk}",
        )
