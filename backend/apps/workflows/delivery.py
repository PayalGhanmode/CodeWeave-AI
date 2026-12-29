"""Sends an approved change to GitHub, and hands it back when that does not work."""

import logging

from ai_engine.rag.redaction import redact
from apps.repositories import publishing
from apps.workflows import engine
from apps.workflows.models import Workflow, WorkflowStatus
from apps.workflows.progress import Progress

logger = logging.getLogger(__name__)


def deliver(workflow_id: str) -> None:
    """Safe to repeat: the branch and the pull request are only created once."""
    workflow = (
        Workflow.objects.select_related("repository")
        .filter(pk=workflow_id, status=WorkflowStatus.RUNNING)
        .exclude(approved_hash="")
        .first()
    )
    if workflow is None:
        return
    progress = Progress(workflow, resume=True)
    progress.start("pull_request")
    try:
        if workflow.change_hash != workflow.approved_hash:
            raise publishing.PublishFailed("The change is not the one that was approved.")
        url = publishing.publish(
            full_name=workflow.repository.full_name,
            base_branch=workflow.target_branch,
            base_sha=workflow.base_sha,
            branch=workflow.publish_branch,
            files={item["path"]: item["after"] for item in workflow.changes},
            title=redact(workflow.title),
            body=_describe(workflow),
        )
    except publishing.PublishFailed as error:
        _give_back(workflow, progress, str(error))
    except Exception:
        logger.exception("Publishing failed")
        _give_back(workflow, progress, "Something went wrong while opening the pull request.")
    else:
        progress.finish("Opened the pull request")
        Workflow.objects.filter(pk=workflow.pk).update(pull_request_url=url, approved_hash="")
        text = "the pull request is open on GitHub."
        engine.close(workflow, WorkflowStatus.COMPLETED, "Pull request opened", text)


def hand_back(workflow: Workflow, message: str) -> None:
    """For an approved change that could not even be queued."""
    workflow.refresh_from_db()
    _give_back(workflow, Progress(workflow, resume=True), message)


def _give_back(workflow: Workflow, progress: Progress, message: str) -> None:
    progress.hand_back(message)
    Workflow.objects.filter(pk=workflow.pk).update(approved_hash="")
    engine.close(workflow, WorkflowStatus.AWAITING_APPROVAL, "Pull request not opened", message)


def _describe(workflow: Workflow) -> str:
    results = workflow.results
    failed = sum(test["status"] == "failed" for test in results["tests"])
    tests = results["testProblem"] or f"{len(results['tests']) - failed} passed, {failed} failed"
    parts = [redact(workflow.description), f"**Tests:** {tests}"]
    if results["findings"]:
        listed = "\n".join(
            f"- {item['severity']}: {item['title']} (`{item['path']}:{item['line']}`)"
            for item in results["findings"]
        )
        parts.append(f"**Open findings:**\n{listed}")
    parts.append("Written by AI agents in CodeWeave AI and approved by a person.")
    # An @ would send a notification to whoever has that name on GitHub.
    return "\n\n".join(parts).replace("@", "@\u200b")
