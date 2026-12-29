import logging

from celery import shared_task
from django.conf import settings
from django.db import transaction
from rest_framework.exceptions import APIException

from ai_engine.agents import steps
from ai_engine.llm.gemini import Gemini, ModelError
from ai_engine.rag.redaction import redact
from apps.agent_settings.models import ModelSettings
from apps.plans import services
from apps.plans.models import Plan, PlanStatus
from apps.repositories import indexing
from apps.repositories.models import Repository

logger = logging.getLogger(__name__)

MIN_DESCRIPTION_LENGTH = 20


class _Stopped(Exception):
    """The plan was deleted."""


class _NotAllowed(Exception):
    """The message is shown to people."""


@shared_task(time_limit=10 * 60)
def write_plan(plan_id: str) -> None:
    plan = (
        Plan.objects.select_related("repository")
        .filter(pk=plan_id, status=PlanStatus.WRITING)
        .first()
    )
    if plan is None:
        return
    try:
        _write(plan)
    except _Stopped:
        logger.info("A plan was deleted while it was written")
    except (ModelError, _NotAllowed) as error:
        services.fail_writing(plan, str(error))
    except APIException as error:
        services.fail_writing(plan, str(error.detail))
    except Exception:
        logger.exception("Writing a plan failed")
        services.fail_writing(plan, "Something went wrong while reading your project. Try again.")


def _write(plan: Plan) -> None:
    if not settings.GEMINI_API_KEY:
        raise _NotAllowed("The server has no Gemini key. Add GEMINI_API_KEY to .env.")

    def check():
        if not Plan.objects.filter(pk=plan.pk, status=PlanStatus.WRITING).exists():
            raise _Stopped
        if not Repository.objects.filter(
            pk=plan.repository_id, allows_external_models=True
        ).exists():
            raise _NotAllowed("AI models are no longer allowed to read this repository.")

    indexing.index(plan.repository)
    paths = list(plan.repository.files.order_by("path").values_list("path", flat=True))
    chosen = ModelSettings.objects.filter(organization_id=plan.organization_id).first()
    chosen = chosen or ModelSettings()
    models = [model for model in (chosen.primary_model, chosen.fallback_model) if model]
    model = Gemini(settings.GEMINI_API_KEY, check)
    parts = [redact(plan.name), plan.description]
    parts += [f"Document {item['name']}:\n{item['text']}" for item in plan.documents]
    answer = steps.split_project(
        lambda instructions, text, contract: model.ask(models, instructions, text, contract),
        "\n\n".join(part for part in parts if part),
        paths,
    )
    tasks = [
        {
            "title": " ".join(task.title.split())[:120] or "Untitled task",
            "description": task.description.strip()[:10_000],
            "source": task.source.strip()[:300],
        }
        for task in answer.tasks
        if len(task.description.strip()) >= MIN_DESCRIPTION_LENGTH
    ]
    if not tasks:
        raise _NotAllowed("The AI found no clear tasks. Describe the project in more detail.")
    with transaction.atomic():
        ready = Plan.objects.filter(pk=plan.pk, status=PlanStatus.WRITING)
        if ready.update(status=PlanStatus.READY, summary=answer.summary[:1000], error=""):
            services.replace_tasks(plan, tasks)


@shared_task
def advance_plans() -> None:
    for plan_id in Plan.objects.filter(status=PlanStatus.ACTIVE).values_list("pk", flat=True):
        try:
            services.advance(plan_id)
        except Exception:
            # One broken plan must not hold up the others.
            logger.exception("A plan could not go on")
