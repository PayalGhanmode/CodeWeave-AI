# Agents and LangGraph workflow

Status: **proposed**. A first version runs today as plain sequential code in `backend/apps/workflows/engine.py`, with the agents in `backend/ai_engine/agents`. It has the same stages, three-round limit and approval, but no checkpoints, parallel work, questions to the user or final report yet.

## Graph

```mermaid
flowchart TD
    S([Start]) --> P[Preflight: consent, quota, limits]
    P --> R[Requirement Analyst]
    R -->|blocking question| Q{{Ask user}}
    Q --> R
    R --> A[Repository Analyst]
    A --> L[Planning]
    L --> V{Supervisor}
    V -->|ready tasks| D[Developer, parallel by task]
    D --> M[Merge changes in workspace]
    M --> T[Testing]
    T -->|failed| V
    T -->|passed| C[Code Reviewer]
    T -->|passed| X[Security]
    C --> J[Join findings]
    X --> J
    J --> V
    V -->|clean, or limit reached| O[Documentation]
    O --> F[Final test run]
    F --> H{{Human approval}}
    H -->|request changes| V
    H -->|reject| Z[Final Report]
    H -->|approve| G[Create branch, commit, PR]
    G --> Z
    Z --> E([End])
```

Preflight, merge, join and GitHub publishing are ordinary code, not agents. They need to be predictable, so no model is involved.

## Shared state

```python
class WorkflowState(TypedDict):
    workflow_id: str
    execution_id: str
    user_id: str
    organization_id: str
    repository_id: str
    base_commit_sha: str
    task_description: str
    requirements: RequirementSpec | None
    repository_context: RepositoryReport | None
    implementation_plan: ImplementationPlan | None
    assigned_tasks: list[TaskAssignment]
    agent_results: Annotated[list[AgentResult], append_unique]
    generated_changes: Annotated[list[ChangeRef], merge_changes]
    revision: int
    test_results: TestReport | None
    review_results: ReviewReport | None
    security_findings: list[Finding]
    approval_status: ApprovalStatus
    retry_count: int
    execution_status: ExecutionStatus
    final_report: ReportRef | None
```

- Large content (file bodies, logs) is stored in Django tables. State holds references, which keeps checkpoints small.
- Parallel branches write through reducers. `merge_changes` raises an error if two tasks edit the same file.
- State never contains credentials.

## Agent contracts

| Agent | Reads | Tools | Returns |
|---|---|---|---|
| Supervisor | full state summary | none | `SupervisorDecision`: next action, task ids, reason |
| Requirement Analyst | task, README, conventions | repository search | `RequirementSpec`: functional, non-functional, edge cases, acceptance criteria, open questions |
| Repository Analyst | requirements | search, list, read, dependency analysis | `RepositoryReport`: stack, modules, patterns, relevant files with citations |
| Planning | requirements, report | search | `ImplementationPlan`: ordered tasks, files, dependencies, complexity, checklist |
| Developer | one task, cited files | search, read, propose change | `ChangeSet`: file operations, rationale |
| Testing | changes, criteria | read, propose test, run tests | `TestReport`: counts, failures, causes, coverage |
| Code Reviewer | diff, criteria, test report | read, quality checks | `ReviewReport`: findings with severity, file, line |
| Security | diff, dependencies | read, security scan | `SecurityReport`: findings with severity and source |
| Documentation | diff, report | read, propose change | `ChangeSet` limited to docs and docstrings |
| Final Report | recorded results | none | `FinalReport`: narrative only |

Numbers in the final report (tests, files, tokens, cost) are filled in from the database, not written by the model.

## Checks on agent output

- Each result is validated with Pydantic. An invalid result gets one repair attempt with the validation error, then the node fails.
- Every cited path and line must exist at `base_commit_sha`. Invalid citations are rejected.
- Every edit must match the `base_hash` of the file the agent read, so stale edits cannot be applied.
- The supervisor chooses only from the transitions valid in the current state. Limits are enforced in code, so the model cannot extend them.

## Limits (defaults, configurable per workflow)

| Limit | Default |
|---|---|
| Rework rounds | 3 |
| Tool steps per agent run | 15 |
| Parallel developers | 2 |
| Sandbox test run | 5 minutes |
| Workflow active time, excluding waits | 45 minutes |
| Token budget per workflow | 500,000 |

At the rework limit the workflow does not pretend success. It goes to approval marked "unresolved issues", with the failures listed first. Open critical security findings block approval until an owner or admin overrides them with a comment.

## Persistence and resume

- The Postgres checkpointer saves state after each step, using `WorkflowExecution.thread_id`.
- Celery runs one segment of the graph, until it finishes or pauses. No worker is held while waiting for a person or a quota reset.
- A Postgres advisory lock per execution stops two workers from running the same thread.
- LangGraph re-runs a node from its beginning after an interrupt. For this reason, the approval node only creates its request (idempotently) and interrupts. Side effects are in the next node.
- A periodic task finds executions whose worker heartbeat stopped and resumes them from the last checkpoint.

## Approval

1. All changes are frozen as a revision. Their hash covers the base commit, target branch and every file.
2. The user sees the diff, test results and findings, then approves, rejects or asks for changes.
3. The API checks role, expiry and hash in one transaction, records the audit entry, then queues the resume.
4. The publish node recalculates the hash. If it differs, publishing stops.
5. If the target branch moved, the PR still opens from the reviewed base commit, and GitHub reports any conflicts.

One approval covers the listed branch, commit and PR, all shown on the approval screen. Anything destructive needs its own approval. The first version has no tools for force pushing, merging or deleting branches.

Publishing is safe to repeat: the branch name comes from the execution id, and the node looks for an existing branch, commit and PR before creating any.

## Events

Event types: `workflow.status`, `agent.started`, `agent.message`, `agent.completed`, `agent.failed`, `tool.started`, `tool.completed`, `test.result`, `review.finding`, `approval.requested`, `approval.decided`, `llm.waiting`, `llm.fallback`, `usage.updated`, `report.ready`.

Each event is stored with a per-execution sequence number, then broadcast. Clients reconnect with `?after=<sequence>` and receive what they missed.
