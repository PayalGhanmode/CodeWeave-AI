import logging

from celery import shared_task
from rest_framework.exceptions import APIException

from ai_engine.llm.gemini import ModelError
from apps.workflows import delivery, engine
from apps.workflows.models import WorkflowStatus
from apps.workflows.progress import RunStopped
from apps.workflows.sandbox import SandboxFailed

logger = logging.getLogger(__name__)


@shared_task(time_limit=45 * 60)
def run_workflow(workflow_id: str) -> None:
    workflow = engine.claim(workflow_id)
    if workflow is None:
        return
    run = engine.Run(workflow)
    try:
        try:
            run.execute()
        except (engine.RunFailed, ModelError, SandboxFailed) as error:
            _fail(run, workflow, str(error))
        except APIException as error:
            _fail(run, workflow, str(error.detail))
        except RunStopped:
            raise
        except Exception:
            logger.exception("A task failed")
            _fail(run, workflow, "Something went wrong while the agents worked. Try again.")
        else:
            text = "the agents are done. Read the change and decide."
            engine.close(workflow, WorkflowStatus.AWAITING_APPROVAL, "Your approval needed", text)
    except RunStopped:
        logger.info("A task was cancelled while agents worked on it")


# Repeated when the worker dies halfway, which is safe because each step happens only once.
@shared_task(acks_late=True, reject_on_worker_lost=True)
def publish_workflow(workflow_id: str) -> None:
    delivery.deliver(workflow_id)


def _fail(run: engine.Run, workflow, message: str) -> None:
    run.progress.fail(message, run.stage_tokens)
    engine.close(workflow, WorkflowStatus.FAILED, "Task failed", message)
