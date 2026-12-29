"""The agent run, with a scripted model. The model exists in tests only."""

import json
import subprocess
import sys

import pytest

from ai_engine.agents import changes
from ai_engine.agents.contracts import ChangeSet, Plan, RepositoryReport, Review, Specification
from ai_engine.llm import gemini
from apps.notifications.models import Notification
from apps.repositories import github, indexing
from apps.repositories.models import Repository
from apps.workflows import sandbox
from apps.workflows.models import Workflow, WorkflowStatus
from tests.test_code_index import make_archive
from tests.test_workspace import make_repository, task

MATH = "def divide(a, b):\n    return a / b\n"
FIXED = "    if b == 0:\n        raise ValueError('b must not be zero')\n    return a / b\n"

ANSWERS = {
    Specification: {
        "summary": "Division by zero gives a clear error.",
        "acceptance_criteria": ["divide(1, 0) raises ValueError"],
        "assumptions": [],
    },
    RepositoryReport: {
        "summary": "divide has no check.",
        "files": [
            {"path": "math.py", "reason": "Holds divide"},
            {"path": "invented.py", "reason": "Does not exist"},
        ],
    },
    Plan: {"steps": [{"title": "Check b", "detail": "Raise ValueError"}]},
    ChangeSet: {
        "summary": "Refuses zero.",
        "edits": [{"path": "math.py", "find": "    return a / b\n", "replace": FIXED}],
        "new_files": [],
    },
    Review: {"findings": []},
}

PASSED = {"name": "test_divide", "file": "test_math.py", "status": "passed", "durationMs": 4}
FAILED = {**PASSED, "status": "failed", "message": "assert 1 == 2"}


def report(*tests, **values):
    code = 1 if FAILED in tests else 0
    defaults = {"exit_code": code, "output": "", "coverage": 90, "findings": []}
    return sandbox.SandboxReport.model_validate({**defaults, "tests": tests, **values})


@pytest.fixture
def container(monkeypatch):
    """Stands in for the test container. Each run takes the next report."""
    reports, projects = [report(PASSED)], []

    def fake(files, scan):
        projects.append((files, scan))
        return reports.pop(0) if len(reports) > 1 else reports[0]

    monkeypatch.setattr(sandbox, "run", fake)
    fake.reports, fake.projects = reports, projects
    return fake


class FakeGemini:
    """Stands in for the network connection, so the real client code runs."""

    def __init__(self):
        self.answers = {key: [value] for key, value in ANSWERS.items()}
        self.errors = {}
        self.sent = []

    def __call__(self, host, timeout):
        return self

    def request(self, method, target, body, headers):
        self.model = target.split("/")[-1].split(":")[0]
        self.body = json.loads(body)
        self.sent.append((self.model, self.body))

    def getresponse(self):
        self.status, self.reply = 200, None
        if errors := self.errors.get(self.model):
            self.status, self.reply = errors.pop(0) if len(errors) > 1 else errors[0]
        if self.status == 0:
            raise TimeoutError
        if self.status == 200:
            schema = self.body["generationConfig"]["responseJsonSchema"]["title"]
            queue = next(value for key, value in self.answers.items() if key.__name__ == schema)
            answer = queue.pop(0) if len(queue) > 1 else queue[0]
            text = answer if isinstance(answer, str) else json.dumps(answer)
            self.reply = {
                "candidates": [{"content": {"parts": [{"text": text}]}}],
                "usageMetadata": {"totalTokenCount": 100},
            }
        return self

    def read(self):
        return json.dumps(self.reply).encode()

    def close(self):
        pass

    def texts(self):
        return json.dumps([body for _, body in self.sent])


@pytest.fixture
def model(monkeypatch, settings):
    settings.GEMINI_API_KEY = "test-key"
    fake = FakeGemini()
    monkeypatch.setattr(gemini, "HTTPSConnection", fake)
    monkeypatch.setattr(gemini.time, "sleep", lambda seconds: None)
    return fake


@pytest.fixture
def code(monkeypatch):
    contents = {"math.py": MATH}
    monkeypatch.setattr(github, "get_head_sha", lambda name, branch: "abc123")
    monkeypatch.setattr(
        github, "download_archive", lambda name, sha, target: target.write(make_archive(contents))
    )
    return contents


@pytest.fixture
def run(team, client_for, model, code, container, django_capture_on_commit_callbacks):
    """Creates a task, lets the agents work on it and returns what the task page gets."""
    organization_id = team["owner"].organization_id
    base = f"/api/v1/organizations/{organization_id}/workflows/"
    client = client_for(team["member"].user)

    def act(**values):
        repository = Repository.objects.first() or make_repository(organization_id)
        with django_capture_on_commit_callbacks(execute=True):
            created = client.post(base, task(repository, **values), "json")
        return client.get(f"{base}{created.data['id']}/").data

    act.base, act.client = base, client
    return act


def stage(data, key):
    return next(item for item in data["stages"] if item["key"] == key)


pytestmark = pytest.mark.django_db


def test_agents_turn_a_task_into_a_tested_change_that_waits_for_a_person(run, model, container):
    data = run()
    assert data["status"] == WorkflowStatus.AWAITING_APPROVAL
    assert data["finished_at"] is None
    states = [item["status"] for item in data["stages"]]
    assert states == ["completed"] * 8 + ["running", "waiting"]
    assert data["results"]["score"] == 100
    assert data["results"]["tests"][0]["status"] == "passed"
    [(project, scan)] = container.projects
    assert project["math.py"] == "def divide(a, b):\n" + FIXED
    assert scan == ["math.py"]
    assert stage(data, "planning")["tokens"] == 100
    [change] = data["changes"]
    assert (change["path"], change["before"]) == ("math.py", MATH)
    assert change["after"] == "def divide(a, b):\n" + FIXED
    assert "invented.py" not in json.dumps(stage(data, "repository"))
    note = Notification.objects.get(title="Your approval needed")
    assert note.link == f"/app/approvals/{data['id']}"
    listed = run.client.get(run.base).data["results"][0]
    assert "changes" not in listed


def test_an_empty_repository_gets_new_files(run, model, monkeypatch):
    def empty(name, branch):
        raise github.EmptyRepository

    monkeypatch.setattr(github, "get_head_sha", empty)
    new = [{"path": "calculator.py", "content": MATH}]
    model.answers[ChangeSet] = [{"summary": "Adds it.", "edits": [], "new_files": new}]
    data = run()
    assert data["status"] == WorkflowStatus.AWAITING_APPROVAL
    assert data["changes"][0]["before"] == ""
    # Without code there is nothing to explore, so that agent asks no model.
    assert len(model.sent) == 6


def test_a_change_that_does_not_fit_is_sent_back_with_the_reason(run, model):
    wrong = {"path": "math.py", "find": "return a // b", "replace": "return 0"}
    bad = {"summary": "Wrong.", "edits": [wrong], "new_files": []}
    model.answers[ChangeSet] = [bad, ANSWERS[ChangeSet]]
    assert run()["status"] == WorkflowStatus.AWAITING_APPROVAL
    assert "occurs 0 times" in model.texts()


def test_a_change_that_never_fits_fails_and_can_be_tried_again(
    run, model, django_capture_on_commit_callbacks
):
    model.answers[ChangeSet] = [{"summary": "Nothing.", "edits": [], "new_files": []}]
    data = run()
    assert data["status"] == WorkflowStatus.FAILED
    assert stage(data, "development")["status"] == "failed"
    assert data["changes"] == []
    model.answers[ChangeSet] = [ANSWERS[ChangeSet]]
    url = f"{run.base}{data['id']}/"
    with django_capture_on_commit_callbacks(execute=True):
        assert run.client.post(f"{url}start/").status_code == 202
    assert run.client.get(url).data["status"] == WorkflowStatus.AWAITING_APPROVAL
    assert run.client.post(f"{url}start/").status_code == 409


def test_viewers_and_outsiders_cannot_start_a_task(run, team, client_for, make_user):
    url = f"{run.base}{run()['id']}/start/"
    assert client_for(team["viewer"].user).post(url).status_code == 403
    assert client_for(make_user("outsider")).post(url).status_code == 404


def test_nothing_is_sent_once_permission_is_taken_away(run, model, monkeypatch):
    real = indexing.index

    def index_then_block(repository):
        real(repository)
        Repository.objects.update(allows_external_models=False)

    monkeypatch.setattr(indexing, "index", index_then_block)
    data = run()
    assert data["status"] == WorkflowStatus.FAILED
    assert "no longer allowed" in data["events"][-1]["text"]
    assert len(model.sent) == 1
    assert "return a / b" not in model.texts()


def test_cancelling_stops_the_agents(run, model, monkeypatch):
    real = indexing.index

    def index_then_cancel(repository):
        real(repository)
        Workflow.objects.update(status=WorkflowStatus.CANCELLED)

    monkeypatch.setattr(indexing, "index", index_then_cancel)
    data = run()
    assert data["status"] == WorkflowStatus.CANCELLED
    assert len(model.sent) == 1


def test_secrets_are_never_sent(run, model, code):
    code["math.py"] = 'API_KEY = "abcd1234efgh"\n' + MATH
    data = run(description="Use password = 'correct-horse' for divide in math.py.")
    assert "abcd1234efgh" not in model.texts()
    assert "correct-horse" not in model.texts()
    # The Developer never saw the file, so its edit is refused.
    assert data["status"] == WorkflowStatus.FAILED
    assert "may hold a secret" in json.dumps(stage(data, "repository"))


@pytest.mark.parametrize("problem", [(0, {}), (429, {"error": {}}), (503, {"error": {}})])
def test_the_backup_model_takes_over(run, model, problem):
    model.errors["gemini-3.8-flash"] = [problem]
    assert run()["status"] == WorkflowStatus.AWAITING_APPROVAL
    used = [name for name, _ in model.sent]
    assert used[-3:] == ["gemini-3.5-flash-lite"] * 3
    assert used.count("gemini-3.8-flash") == (1 if problem[0] == 0 else gemini.MAX_ATTEMPTS)


def test_a_short_limit_is_waited_out(run, model):
    model.errors["gemini-3.8-flash"] = [(429, {"error": {}}), (200, None)]
    assert run()["status"] == WorkflowStatus.AWAITING_APPROVAL
    assert {name for name, _ in model.sent} == {"gemini-3.8-flash"}


def test_problems_with_the_key_or_quota_are_explained(run, model, settings):
    model.errors["gemini-3.8-flash"] = [(403, {"error": {}})]
    assert "refused the Gemini key" in run()["events"][-1]["text"]
    model.errors = {
        name: [(429, {"error": {}})] for name in ("gemini-3.8-flash", "gemini-3.5-flash-lite")
    }
    assert "free limit" in run()["events"][-1]["text"]
    settings.GEMINI_API_KEY = ""
    assert "no Gemini key" in run()["events"][-1]["text"]


def test_a_badly_formed_answer_gets_one_repair(run, model):
    model.answers[Plan] = ['{"steps": []}', ANSWERS[Plan]]
    assert run()["status"] == WorkflowStatus.AWAITING_APPROVAL
    assert "This answer is not valid" in model.texts()


def test_the_token_budget_is_a_hard_limit(run, team, client_for, model):
    from apps.agent_settings.models import ModelSettings

    ModelSettings.objects.create(organization=team["owner"].organization, token_budget=150)
    data = run()
    assert data["status"] == WorkflowStatus.FAILED
    assert "token budget" in data["events"][-1]["text"]
    assert len(model.sent) == 2


@pytest.mark.parametrize(
    "path",
    [
        "../x.py",
        "/etc/x.py",
        "a//b.py",
        ".env",
        ".git/config.py",
        ".github/workflows/ci.yml",
        "a.exe",
    ],
)
def test_new_files_stay_in_allowed_places(path):
    change = ChangeSet(summary="x", edits=[], new_files=[{"path": path, "content": "x = 1\n"}])
    with pytest.raises(changes.ChangeRejected):
        changes.apply(change, {}, set())


@pytest.mark.parametrize("content", ["def broken(:\n", 'TOKEN = "ghp_' + "a" * 36 + '"\n'])
def test_broken_python_and_secrets_are_refused(content):
    change = ChangeSet(summary="x", edits=[], new_files=[{"path": "a.py", "content": content}])
    with pytest.raises(changes.ChangeRejected):
        changes.apply(change, {}, set())


def test_files_that_were_not_shown_cannot_be_changed():
    edit = {"path": "other.py", "find": "a", "replace": "b"}
    hidden = ChangeSet(summary="x", edits=[edit], new_files=[])
    replaced = ChangeSet(summary="x", edits=[], new_files=[{"path": "other.py", "content": "x"}])
    for change in (hidden, replaced):
        with pytest.raises(changes.ChangeRejected):
            changes.apply(change, {}, {"other.py"})


def test_the_agents_never_import_django():
    script = "import sys, ai_engine.agents.steps, ai_engine.agents.changes, ai_engine.llm.gemini; "
    script += "sys.exit('django' in sys.modules)"
    assert subprocess.run([sys.executable, "-c", script], check=False).returncode == 0  # noqa: S603
