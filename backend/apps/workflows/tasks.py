import logging

from celery import shared_task
from rest_framework.exceptions import APIException

from ai_engine.llm.gemini import ModelError
from apps.workflows import engine
from apps.workflows.models import WorkflowStatus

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
        except (engine.RunFailed, ModelError) as error:
            _fail(run, workflow, str(error))
        except APIException as error:
            _fail(run, workflow, str(error.detail))
        except engine.RunStopped:
            raise
        except Exception:
            logger.exception("A task failed")
            _fail(run, workflow, "Something went wrong while the agents worked. Try again.")
        else:
            text = "a change is ready to read. It has not been tested yet."
            engine.close(workflow, WorkflowStatus.DRAFTED, "Change ready", text)
    except engine.RunStopped:
        logger.info("A task was cancelled while agents worked on it")


def _fail(run: engine.Run, workflow, message: str) -> None:
    run.progress.fail(message, run.stage_tokens)
    engine.close(workflow, WorkflowStatus.FAILED, "Task failed", message)
