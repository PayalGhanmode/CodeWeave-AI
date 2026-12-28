from io import StringIO

import pytest
from django.core.management import call_command

from apps.audit_logs import services as audit


def test_live(client):
    response = client.get("/health/live/")
    assert response.json() == {"status": "ok"}
    assert response["X-Request-ID"]


def test_ready_checks_database(client, db):
    assert client.get("/health/ready/").json() == {"status": "ok"}


def test_ready_reports_failure_without_details(client, db, monkeypatch):
    def broken(connection):
        raise RuntimeError("secret connection string")

    monkeypatch.setattr("core.health.MigrationExecutor", broken)
    response = client.get("/health/ready/")
    assert response.status_code == 503
    assert response.json() == {"status": "unavailable"}


def test_unsafe_request_id_is_replaced(client):
    supplied = "bad id with spaces"
    assert client.get("/health/live/", HTTP_X_REQUEST_ID=supplied)["X-Request-ID"] != supplied


def test_unknown_url_uses_error_shape(client):
    response = client.get("/api/v1/nope/")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_audit_entries_are_append_only(db):
    entry = audit.record("test.action")
    entry.action = "changed"
    with pytest.raises(TypeError):
        entry.save()
    with pytest.raises(TypeError):
        entry.delete()


def test_migrations_match_models(db):
    call_command("makemigrations", check=True, dry_run=True, stdout=StringIO())


def test_openapi_schema_has_no_warnings():
    call_command("spectacular", validate=True, fail_on_warn=True, stdout=StringIO())
