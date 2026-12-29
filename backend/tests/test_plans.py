"""From a project description to tasks that run one after the other."""

import io
import zipfile

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from ai_engine.agents.contracts import ProjectPlan
from apps.notifications.models import Notification
from apps.plans import documents, services, tasks
from apps.plans.models import Plan, PlanTask
from apps.repositories import publishing
from apps.repositories.models import Repository
from apps.workflows.models import Workflow
from tests import test_agents
from tests.test_workspace import make_repository

model, code, container = test_agents.model, test_agents.code, test_agents.container

pytestmark = pytest.mark.django_db
TEXT = "An online shop where people sign up, log in and order products."
ANSWER = {
    "summary": "A small shop.",
    "tasks": [
        {"title": "Set up Django", "description": "Create the Django project.", "source": ""},
        {"title": "Sign up", "description": "People create an account.", "source": "sign up"},
    ],
}


def word_file(xml_extra=""):
    space = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
    xml = f"{xml_extra}<w:document {space}><w:body><w:p><w:r><w:t>Orders </w:t></w:r>"
    xml += "<w:r><w:t>page</w:t></w:r></w:p></w:body></w:document>"
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w") as archive:
        archive.writestr("word/document.xml", xml)
    return data.getvalue()


def upload(name, data):
    return SimpleUploadedFile(name, data)


@pytest.fixture
def pulls(monkeypatch, settings):
    """The state of the last pull request, as GitHub would report it."""
    settings.GITHUB_PUBLISH_TOKEN, settings.DEBUG = "test-token", True
    state = {"now": "open"}
    monkeypatch.setattr(publishing, "publish", lambda **values: "https://github.com/a/b/pull/7")
    monkeypatch.setattr(publishing, "pull_request_state", lambda name, url: state["now"])
    return state


@pytest.fixture
def project(team, client_for, model, code, container, django_capture_on_commit_callbacks):
    model.answers[ProjectPlan] = [ANSWER]
    organization_id = team["owner"].organization_id
    repository = make_repository(organization_id)
    base = f"/api/v1/organizations/{organization_id}/plans/"
    client = client_for(team["member"].user)

    class Project:
        def __init__(self):
            self.base, self.client, self.repository = base, client, repository

        def create(self, **values):
            body = {
                "repository_id": str(repository.pk),
                "name": "Shop",
                "description": TEXT,
                "allows_external_models": "true",
                **values,
            }
            with django_capture_on_commit_callbacks(execute=True):
                answer = client.post(base, body, "multipart")
            return answer

        def ready(self):
            answer = self.create()
            assert answer.status_code == 201
            self.url = f"{base}{answer.data['id']}/"
            return self.get()

        def get(self):
            return client.get(self.url).data

        def post(self, action, by=None):
            with django_capture_on_commit_callbacks(execute=True):
                return (by or client).post(f"{self.url}{action}/")

        def advance(self):
            with django_capture_on_commit_callbacks(execute=True):
                tasks.advance_plans()
            return self.get()

    return Project()


def finish_current_task():
    """What approving does, without going through GitHub."""
    workflow = Workflow.objects.order_by("-number").first()
    Workflow.objects.filter(pk=workflow.pk).update(
        status="completed", pull_request_url="https://github.com/a/b/pull/7"
    )


def test_a_project_becomes_a_list_of_tasks_and_nothing_starts(project, model):
    data = project.ready()
    assert data["status"] == "ready"
    assert [task["title"] for task in data["tasks"]] == ["Set up Django", "Sign up"]
    assert data["tasks"][1]["source"] == "sign up"
    assert not Workflow.objects.exists()
    assert TEXT in model.texts()
    assert "math.py" in model.texts()


def test_documents_are_read_and_their_secrets_removed(project, model):
    files = [
        upload("orders.docx", word_file()),
        upload("notes.md", b"password = 'hunter2-hunter2'\nPeople pay by card."),
    ]
    data = project.create(description="", files=files).data
    assert data["documents"] == ["orders.docx", "notes.md"]
    assert "Orders page" in model.texts()
    assert "People pay by card" in model.texts()
    assert "hunter2" not in model.texts()
    assert "hunter2" not in str(Plan.objects.get().documents)


@pytest.mark.parametrize(
    ("name", "data", "text"),
    [
        ("a.exe", b"x", "is not a PDF"),
        ("a.pdf", b"not a pdf", "could not be read as a PDF"),
        ("a.docx", b"not a zip", "could not be read as a Word file"),
        ("a.docx", word_file("<!DOCTYPE a>"), "could not be read safely"),
        ("a.txt", b"\xff\xfe\x00", "UTF-8"),
        ("a.txt", b"  ", "has no text"),
        ("a.txt", b"x" * (documents.MAX_FILE_BYTES + 1), "larger than 5 MB"),
        ("a.txt", b"x" * (documents.MAX_TEXT_LENGTH + 1), "too much text"),
    ],
)
def test_files_that_cannot_be_used_are_explained(project, model, name, data, text):
    answer = project.create(files=[upload(name, data)])
    assert answer.status_code == 400
    assert text in answer.data["error"]["fields"]["files"][0]
    assert model.sent == []


def test_the_text_of_a_pdf_is_read():
    page = b"BT /F1 12 Tf 10 50 Td (Customers can cancel an order) Tj ET"
    objects = [
        b"<</Type/Catalog/Pages 2 0 R>>",
        b"<</Type/Pages/Kids[3 0 R]/Count 1>>",
        b"<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 99]/Contents 4 0 R"
        b"/Resources<</Font<</F1 5 0 R>>>>>>",
        b"<</Length %d>>stream\n%b\nendstream" % (len(page), page),
        b"<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>",
    ]
    data = b"%PDF-1.4\n"
    offsets = []
    for number, content in enumerate(objects, 1):
        offsets.append(len(data))
        data += b"%d 0 obj%b\nendobj\n" % (number, content)
    start = len(data)
    data += b"xref\n0 6\n0000000000 65535 f \n"
    data += b"".join(b"%010d 00000 n \n" % offset for offset in offsets)
    data += b"trailer<</Size 6/Root 1 0 R>>\nstartxref\n%d\n%%%%EOF" % start
    [result] = documents.read([upload("brief.pdf", data)])
    assert result["text"] == "Customers can cancel an order"


def test_a_pdf_without_text_is_refused(project):
    from pypdf import PdfWriter

    data = io.BytesIO()
    writer = PdfWriter()
    writer.add_blank_page(100, 100)
    writer.write(data)
    answer = project.create(files=[upload("scan.pdf", data.getvalue())])
    assert "Scanned pages" in answer.data["error"]["fields"]["files"][0]


def test_nothing_is_sent_without_permission(project, model):
    assert project.create(allows_external_models="false").status_code == 400
    assert project.create(description="Too short").status_code == 400
    Repository.objects.update(allows_external_models=False)
    assert project.create().status_code == 409
    assert model.sent == []


def test_a_failed_plan_can_be_written_again(project, model):
    model.answers[ProjectPlan] = ["nonsense"]
    data = project.ready()
    assert data["status"] == "failed"
    assert data["error"]
    model.answers[ProjectPlan] = [ANSWER]
    assert project.post("write").status_code == 200
    assert project.get()["status"] == "ready"


def test_tasks_can_be_changed_until_the_plan_starts(project, pulls):
    project.ready()
    body = {"tasks": [{"title": "Log in", "description": "People log in with a password."}]}
    answer = project.client.patch(f"{project.url}tasks/", body, "json")
    assert [task["title"] for task in answer.data["tasks"]] == ["Log in"]
    short = {"tasks": [{"title": "Log in", "description": "Short"}]}
    assert project.client.patch(f"{project.url}tasks/", short, "json").status_code == 400
    assert project.post("start").status_code == 200
    assert project.client.patch(f"{project.url}tasks/", body, "json").status_code == 409


def test_the_next_task_waits_until_the_last_one_is_merged(project, pulls):
    project.ready()
    data = project.post("start").data
    assert data["status"] == "active"
    assert Workflow.objects.count() == 1
    assert project.advance()["tasks"][1]["status"] == "waiting"

    finish_current_task()
    assert project.advance()["tasks"][0]["status"] == "started"
    assert Workflow.objects.count() == 1

    pulls["now"] = "merged"
    data = project.advance()
    assert [task["status"] for task in data["tasks"]] == ["done", "started"]
    assert Workflow.objects.order_by("-number").first().title == "Sign up"

    finish_current_task()
    assert project.advance()["status"] == "completed"
    assert Notification.objects.filter(title="Plan completed").count() == 1


def test_a_closed_pull_request_stops_the_plan_until_someone_decides(project, pulls):
    project.ready()
    project.post("start")
    assert project.post("retry").status_code == 409
    finish_current_task()
    pulls["now"] = "closed"
    project.advance()
    data = project.advance()
    assert data["tasks"][0]["is_stuck"]
    assert Notification.objects.filter(title="Plan is waiting").count() == 1
    assert project.post("retry").status_code == 200
    assert Workflow.objects.count() == 2
    assert not project.get()["tasks"][0]["is_stuck"]


@pytest.mark.parametrize("how", ["failed", "cancelled", "rejected", "deleted"])
def test_a_task_that_ends_early_can_be_skipped(project, pulls, how):
    project.ready()
    project.post("start")
    if how == "deleted":
        Workflow.objects.all().delete()
    else:
        Workflow.objects.update(status=how)
    assert project.advance()["tasks"][0]["is_stuck"]
    assert project.post("skip").status_code == 200
    assert [task["status"] for task in project.get()["tasks"]] == ["skipped", "started"]


def test_a_problem_is_shown_and_goes_away(project, pulls, monkeypatch):
    project.ready()
    project.post("start")
    finish_current_task()
    pulls["now"] = "merged"
    Repository.objects.update(allows_external_models=False)
    assert "could not start" in project.advance()["error"]
    Repository.objects.update(allows_external_models=True)
    data = project.advance()
    assert (data["error"], data["tasks"][1]["status"]) == ("", "started")


def test_a_plan_needs_a_key_and_a_free_repository(project, pulls, settings):
    project.ready()
    settings.GITHUB_PUBLISH_TOKEN = ""
    assert project.post("start").status_code == 409
    settings.GITHUB_PUBLISH_TOKEN = "key"
    assert project.post("start").status_code == 200
    assert project.post("start").status_code == 409
    project.ready()
    assert "Another plan" in project.post("start").data["error"]["message"]


def test_who_may_change_a_plan(project, pulls, team, client_for, make_user):
    project.ready()
    viewer, outsider = client_for(team["viewer"].user), client_for(make_user("outsider"))
    assert viewer.get(project.url).status_code == 200
    assert outsider.get(project.url).status_code == 404
    for action in ("write", "start", "retry", "skip"):
        assert project.post(action, viewer).status_code == 403
        assert project.post(action, outsider).status_code == 404
    Plan.objects.update(created_by=team["owner"].user)
    assert project.post("start").status_code == 403
    assert project.client.delete(project.url).status_code == 403
    assert project.post("start", client_for(team["admin"].user)).status_code == 200


def test_deleting_a_plan_keeps_its_tasks(project, pulls):
    project.ready()
    project.post("start")
    assert project.client.delete(project.url).status_code == 204
    assert not PlanTask.objects.exists()
    assert Workflow.objects.count() == 1
    services.advance(Workflow.objects.get().pk)


def test_the_state_of_a_pull_request_comes_from_github(monkeypatch, settings):
    settings.GITHUB_PUBLISH_TOKEN, settings.DEBUG = "test-token", True
    reply = {"merged": False, "state": "open"}
    asked = []

    def call(self, method, path, body):
        asked.append((method, self._base + path))
        return 200, reply

    monkeypatch.setattr(publishing._Api, "_call", call)
    url = "https://github.com/acme/shop/pull/12"
    assert publishing.pull_request_state("acme/shop", url) == "open"
    assert asked == [("GET", "/repos/acme/shop/pulls/12")]
    reply["state"] = "closed"
    assert publishing.pull_request_state("acme/shop", url) == "closed"
    reply["merged"] = True
    assert publishing.pull_request_state("acme/shop", url) == "merged"
