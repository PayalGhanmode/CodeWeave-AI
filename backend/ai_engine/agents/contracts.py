"""What each agent has to hand on. Answers that do not fit are refused."""

from pydantic import BaseModel, Field


class Specification(BaseModel):
    summary: str = Field(description="What should change, in one or two sentences.")
    acceptance_criteria: list[str] = Field(
        min_length=1, max_length=8, description="Checks that say when the work is done."
    )
    assumptions: list[str] = Field(
        max_length=5, description="What was unclear in the request, and what you assumed."
    )


class RelevantFile(BaseModel):
    path: str = Field(description="Exactly as in the list of files.")
    reason: str


class RepositoryReport(BaseModel):
    summary: str = Field(description="How the code that matters for this change works today.")
    files: list[RelevantFile] = Field(
        max_length=8, description="Files to change, or to read before changing them."
    )


class PlanStep(BaseModel):
    title: str
    detail: str


class Plan(BaseModel):
    steps: list[PlanStep] = Field(min_length=1, max_length=8)


class Edit(BaseModel):
    path: str
    find: str = Field(
        min_length=1,
        description="Text copied exactly from the file. It must occur exactly once.",
    )
    replace: str


class NewFile(BaseModel):
    path: str
    content: str


class ChangeSet(BaseModel):
    summary: str = Field(description="What the change does, in one or two sentences.")
    edits: list[Edit] = Field(max_length=30)
    new_files: list[NewFile] = Field(max_length=10)
