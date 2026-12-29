"""From test results to the pull request. GitHub and the container exist in tests only as fakes."""

import json

import pytest

from ai_engine.agents.contracts import ChangeSet, Review
from apps.organizations.models import OrganizationMembership, Role
from apps.repositories import github, publishing
from apps.workflows import delivery, sandbox
from apps.workflows.models import Workflow, WorkflowStatus
from tests import test_agents
from tests.test_agents import ANSWERS, FAILED, FIXED, MATH, PASSED, report, stage

code, container, model, run = (
    test_agents.code,
    test_agents.container,
    test_agents.model,
    test_agents.run,
)

pytestmark = pytest.mark.django_db
SECOND = {
    "summary": "Better text.",
    "edits": [{"path": "math.py", "find": "must not be zero", "replace": "cannot be zero"}],
    "new_files": [],
}


def finding(severity, path="math.py"):
    texts = {"title": "Odd", "detail": "It breaks.", "suggestion": "Fix it."}
    return {"severity": severity, "path": path, "line": 99, **texts}


class FakeGitHub:
    def __init__(self):
        self.refs, self.pulls, self.blobs, self.calls = {}, [], {}, []
        self.fail = None

    def __call__(self, host, timeout):
        assert host == "api.github.com"
        return self

    def request(self, method, target, body, headers):
        path = "/" + target.split("/", 4)[4]
        data = json.loads(body) if body else None
        self.calls.append((method, path))
        self.status, self.reply = self.answer(method, path, data)

    def answer(self, method, path, data):
        if self.fail and path.startswith(self.fail[0]):
            return self.fail[1], {"message": "no"}
        if path.startswith("/git/ref/heads/"):
            sha = self.refs.get(path.removeprefix("/git/ref/heads/"))
            return (200, {"object": {"sha": sha}}) if sha else (404, {})
        if path == "/contents/README.md":
            self.refs["main"] = "first"
            return 201, {"commit": {"sha": "first"}}
        if (method, path) == ("POST", "/git/trees"):
            self.blobs = {item["path"]: item["content"] for item in data["tree"]}
            return 201, {"sha": "tree"}
        if path.startswith("/git/trees/"):
            return 200, {"tree": []}
        if (method, path) == ("POST", "/git/commits"):
            self.parents = data["parents"]
            return 201, {"sha": "new"}
        if path.startswith("/git/commits/"):
            return 200, {"tree": {"sha": "old"}, "message": publishing.FIRST_COMMIT}
        if path == "/git/refs":
            self.refs[data["ref"].removeprefix("refs/heads/")] = data["sha"]
            return 201, {}
        if method == "POST" and path == "/pulls":
            self.pulls.append({**data, "html_url": "https://github.com/acme/shop/pull/1"})
            return 201, self.pulls[-1]
        assert path.startswith("/pulls?")
        return 200, self.pulls

    def getresponse(self):
        return self

    def read(self, limit):
        return json.dumps(self.reply).encode()

    def close(self):
        pass


@pytest.fixture
def hub(monkeypatch, settings):
    settings.GITHUB_PUBLISH_TOKEN, settings.DEBUG = "test-token", True
    fake = FakeGitHub()
    monkeypatch.setattr(publishing, "HTTPSConnection", fake)
    return fake


@pytest.fixture
def decide(run, django_capture_on_commit_callbacks):
    def act(data, kind, comment="", client=None, **values):
        body = {"type": kind, "comment": comment, "change_hash": data["change_hash"], **values}
        url = f"{run.base}{data['id']}/"
        with django_capture_on_commit_callbacks(execute=True):
            answer = (client or run.client).post(f"{url}decision/", body, "json")
        return answer, run.client.get(url).data

    return act


def test_failing_tests_go_back_until_they_pass(run, model, container):
    container.reports[:] = [report(FAILED), report(PASSED)]
    model.answers[ChangeSet] = [ANSWERS[ChangeSet], SECOND]
    data = run()
    assert data["status"] == WorkflowStatus.AWAITING_APPROVAL
    assert "cannot be zero" in data["changes"][0]["after"]
    assert data["changes"][0]["before"] == MATH
    testing = stage(data, "testing")
    assert (testing["round"], testing["status"]) == (2, "completed")
    assert testing["runs"][0]["summary"] == "1 of 1 tests failed"
    assert "assert 1 == 2" in model.texts()


def test_after_three_rounds_a_person_sees_what_is_wrong(run, model, container):
    container.reports[:] = [report(FAILED)]
    third = {**SECOND, "edits": [{"path": "math.py", "find": "cannot", "replace": "may not"}]}
    model.answers[ChangeSet] = [ANSWERS[ChangeSet], SECOND, third]
    data = run()
    assert data["status"] == WorkflowStatus.AWAITING_APPROVAL
    assert len(container.projects) == 3
    assert stage(data, "testing")["status"] == "failed"
    assert data["results"]["score"] == 60


@pytest.mark.parametrize(
    ("result", "text"),
    [
        (report(exit_code=None), "too long"),
        (report(exit_code=2, output="No module named x"), "could not run"),
        (report(exit_code=5), "No tests were found"),
    ],
)
def test_tests_that_did_not_run_never_look_like_a_pass(run, model, container, result, text):
    container.reports[:] = [result]
    third = {**SECOND, "edits": [{"path": "math.py", "find": "cannot", "replace": "may not"}]}
    model.answers[ChangeSet] = [ANSWERS[ChangeSet], SECOND, third]
    data = run()
    assert text in data["results"]["testProblem"]
    assert stage(data, "testing")["status"] == "failed"


def test_serious_findings_go_back_and_small_ones_do_not(run, model, container):
    model.answers[ChangeSet] = [ANSWERS[ChangeSet], SECOND]
    invented = finding("critical", "invented.py")
    model.answers[Review] = [
        {"findings": [finding("major"), invented]},
        {"findings": []},
        {"findings": [finding("minor")]},
        {"findings": []},
    ]
    data = run()
    assert stage(data, "development")["round"] == 2
    [left] = data["results"]["findings"]
    assert (left["severity"], left["source"], left["line"]) == ("minor", "review", 4)
    assert data["results"]["score"] == 97


def test_the_scanner_adds_findings(run, model, container):
    item = {"rule": "B602", "severity": "LOW", "text": "shell", "path": "math.py", "line": 1}
    container.reports[:] = [report(PASSED, findings=[item])]
    assert run()["results"]["findings"][0]["source"] == "security"


def test_documentation_may_only_change_documents(run, model):
    notes = {"summary": "Notes.", "edits": [], "new_files": [{"path": "README.md", "content": "x"}]}
    model.answers[ChangeSet] = [ANSWERS[ChangeSet], notes]
    data = run()
    assert [item["path"] for item in data["changes"]] == ["math.py", "README.md"]
    assert data["changes"][0]["summary"] == "Refuses zero."


def test_an_approved_change_becomes_a_pull_request(run, decide, hub):
    data = run(description="Tell @someone when divide gets a zero.")
    assert hub.calls == []
    answer, after = decide(data, "approve")
    assert answer.status_code == 200
    assert after["status"] == WorkflowStatus.COMPLETED
    assert after["pull_request_url"].endswith("/pull/1")
    assert after["finished_at"]
    assert hub.blobs == {"math.py": "def divide(a, b):\n" + FIXED}
    assert hub.parents == ["abc123"]
    [pull] = hub.pulls
    assert (pull["head"], pull["base"]) == (data["publish_branch"], "main")
    assert "@someone" not in pull["body"]
    assert decide(data, "approve")[0].status_code == 409


def test_an_empty_repository_gets_its_first_commit(run, model, decide, hub, monkeypatch):
    def empty(name, branch):
        raise github.EmptyRepository

    monkeypatch.setattr(github, "get_head_sha", empty)
    new = [{"path": "calculator.py", "content": MATH}, {"path": "app/__init__.py", "content": ""}]
    model.answers[ChangeSet] = [{"summary": "Adds it.", "edits": [], "new_files": new}]
    _, after = decide(run(), "approve")
    assert after["status"] == WorkflowStatus.COMPLETED
    assert ("PUT", "/contents/README.md") in hub.calls
    assert hub.parents == ["first"]
    assert hub.blobs["app/__init__.py"] == ""


def test_an_approval_only_counts_for_the_change_that_was_read(run, decide, hub):
    data = run()
    assert decide(data, "approve", change_hash="0" * 64)[0].status_code == 409
    changed = [{**data["changes"][0], "after": "x = 1"}]
    Workflow.objects.update(
        changes=changed, approved_hash=data["change_hash"], status=WorkflowStatus.RUNNING
    )
    delivery.deliver(data["id"])
    assert hub.calls == []
    assert Workflow.objects.get().status == WorkflowStatus.AWAITING_APPROVAL


@pytest.mark.parametrize("problem", [("/git/ref/", 403), ("/pulls", 500)])
def test_a_failed_publish_can_be_approved_again(run, decide, hub, problem):
    data = run()
    hub.fail = problem
    _, after = decide(data, "approve")
    assert after["status"] == WorkflowStatus.AWAITING_APPROVAL
    assert after["events"][-1]["tone"] == "error"
    hub.fail = None
    assert decide(data, "approve")[1]["status"] == WorkflowStatus.COMPLETED
    assert len(hub.pulls) == 1
    # Nothing happens when the message arrives twice.
    delivery.deliver(data["id"])
    assert len(hub.pulls) == 1


def test_without_a_key_nothing_can_be_approved(run, decide, settings):
    settings.GITHUB_PUBLISH_TOKEN = ""
    answer, after = decide(run(), "approve")
    assert answer.status_code == 409
    assert after["status"] == WorkflowStatus.AWAITING_APPROVAL
    settings.GITHUB_PUBLISH_TOKEN, settings.DEBUG = "key", False
    assert not publishing.is_available()


def test_a_risky_change_needs_a_reason_and_an_admin(run, model, decide, hub, team, client_for):
    data = run()
    results = {**data["results"], "findings": [{**finding("major"), "source": "security"}]}
    Workflow.objects.update(results=results)
    assert decide(data, "approve")[0].status_code == 400
    results["findings"][0]["severity"] = "critical"
    Workflow.objects.update(results=results)
    assert decide(data, "approve", "Known and fine")[0].status_code == 403
    owner = OrganizationMembership.objects.get(role=Role.OWNER)
    answer, _ = decide(data, "approve", "Known and fine", client_for(owner.user))
    assert answer.status_code == 200


def test_asking_for_changes_goes_on_from_the_same_change(run, model, decide):
    data = run()
    assert decide(data, "request_changes")[0].status_code == 400
    model.answers[ChangeSet] = [SECOND]
    _, after = decide(data, "request_changes", "Use the word cannot")
    assert after["status"] == WorkflowStatus.AWAITING_APPROVAL
    assert "cannot be zero" in after["changes"][0]["after"]
    assert after["changes"][0]["before"] == MATH
    assert after["publish_branch"] != data["publish_branch"]
    assert "Use the word cannot" in model.texts()


def test_a_rejected_change_ends_the_task(run, decide, hub):
    _, after = decide(run(), "reject", "Not needed")
    assert after["status"] == WorkflowStatus.REJECTED
    assert after["finished_at"]
    assert stage(after, "approval")["status"] == "failed"
    assert hub.calls == []


def test_viewers_and_outsiders_cannot_decide_or_comment(run, decide, team, client_for, make_user):
    data = run()
    for user, status in ((team["viewer"].user, 403), (make_user("outsider"), 404)):
        assert decide(data, "approve", client=client_for(user))[0].status_code == status
        url = f"{run.base}{data['id']}/comments/"
        body = {"path": "math.py", "body": "Hm"}
        assert client_for(user).post(url, body, "json").status_code == status


def test_people_can_comment_on_changed_files(run):
    data = run()
    url = f"{run.base}{data['id']}/"
    answer = run.client.post(f"{url}comments/", {"path": "math.py", "body": "Nice"}, "json")
    assert answer.status_code == 204
    assert run.client.get(url).data["comments"][0]["body"] == "Nice"
    wrong = run.client.post(f"{url}comments/", {"path": "x.py", "body": "Nice"}, "json")
    assert wrong.status_code == 400


def test_answers_from_the_container_are_checked(monkeypatch):
    class Connection:
        status = 200

        def __init__(self, host, timeout):
            pass

        def connect(self):
            pass

        def request(self, *arguments):
            pass

        def getresponse(self):
            return self

        def read(self, limit):
            return b'{"exit_code": 0, "tests": "all good"}'

        def close(self):
            pass

    monkeypatch.setattr(sandbox, "HTTPConnection", Connection)
    with pytest.raises(sandbox.SandboxFailed):
        sandbox.run({"a.py": ""}, [])
