import logging

from celery import shared_task
from rest_framework.exceptions import APIException

from apps.repositories import indexing
from apps.repositories.models import IndexStatus, Repository

logger = logging.getLogger(__name__)


@shared_task(time_limit=10 * 60)
def index_repository(repository_id: str) -> None:
    waiting = Repository.objects.filter(pk=repository_id, index_status=IndexStatus.QUEUED)
    # Only one worker can win this update, so a repeated message does nothing.
    if not waiting.update(index_status=IndexStatus.RUNNING):
        return
    repository = Repository.objects.filter(pk=repository_id).first()
    if repository is None:
        return
    try:
        indexing.index(repository)
    except APIException as error:
        _fail(repository, str(error.detail))
    except Exception:
        logger.exception("Indexing failed")
        _fail(repository, "Something went wrong while reading the code. Try again.")


def _fail(repository: Repository, message: str) -> None:
    Repository.objects.filter(pk=repository.pk).update(
        index_status=IndexStatus.FAILED, index_error=message[:300]
    )
