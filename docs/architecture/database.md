# Database design

Status: users, organizations, memberships, repositories, workflows, agent and model settings, MCP servers, notifications and the audit log exist. The rest is proposed. Until the GitHub App and the agent engine arrive, the existing tables are simpler than described here:

- `Repository` has no installation, and holds public repositories only. `allows_external_models` stands in for `DataConsent`.
- `Workflow` carries its own status and a number that counts up within the organization. Executions come with the agent engine.
- Disconnecting a repository deletes its workflows after a confirmation, because there is no execution history to keep yet.

PostgreSQL with pgvector, accessed through the Django ORM. LangGraph checkpoint tables live in a separate `langgraph` schema and are owned by the LangGraph Postgres checkpointer, not by Django migrations.

## Conventions

- Primary keys are UUIDs. Every table has `created_at`; mutable tables also have `updated_at`.
- Every tenant-owned table carries `organization_id`, even when it could be reached by a join. This keeps tenant filtering simple and indexable.
- Selectors always take the acting user or organization. There is no unscoped query path in API code.
- Statuses are `TextChoices` with database check constraints.

## Entity relationships

```mermaid
erDiagram
    User ||--o{ OrganizationMembership : has
    Organization ||--o{ OrganizationMembership : has
    Organization ||--o{ GitHubInstallation : installs
    Organization ||--o{ Project : owns
    Organization ||--o{ EncryptedCredential : stores
    Organization ||--o{ MCPServer : configures
    GitHubInstallation ||--o{ Repository : grants
    Project ||--o{ Repository : groups
    Repository ||--o{ RepositoryBranch : has
    RepositoryBranch ||--o{ RepositoryFile : has
    RepositoryFile ||--o{ RepositoryEmbedding : chunked_into
    Repository ||--o{ DataConsent : governed_by
    Repository ||--o{ Memory : remembers
    Repository ||--o{ Workflow : target_of
    Workflow ||--o{ WorkflowExecution : runs
    WorkflowExecution ||--o{ WorkflowEvent : emits
    WorkflowExecution ||--o{ AgentExecution : contains
    WorkflowExecution ||--o{ GeneratedChange : proposes
    WorkflowExecution ||--o{ TestExecution : runs
    WorkflowExecution ||--o{ CodeReview : receives
    WorkflowExecution ||--o{ ApprovalRequest : pauses_for
    WorkflowExecution ||--o| Report : produces
    Agent ||--o{ AgentExecution : configures
    AgentExecution ||--o{ AgentMessage : records
    AgentExecution ||--o{ ToolCall : makes
    AgentExecution ||--o{ UsageRecord : consumes
    CodeReview ||--o{ SecurityFinding : lists
    MCPServer ||--o{ MCPTool : exposes
    MCPTool ||--o{ ToolCall : invoked_by
```

## Tables

### Tenancy and access

| Model | Key fields | Constraints |
|---|---|---|
| User | email, password, is_active | unique lower(email) |
| Organization | name, slug | unique slug |
| OrganizationMembership | user, organization, role (`owner`, `admin`, `member`, `viewer`) | unique (user, organization) |
| GitHubInstallation | organization, installation_id, account_login, permissions, suspended_at | unique installation_id |
| EncryptedCredential | organization, kind, ciphertext, key_version, last_four | unique (organization, kind, name) |
| Project | organization, name | unique (organization, name) |

Installation tokens are never stored in the database. They are minted when needed and cached in Redis, encrypted, until shortly before they expire.

### Repository and retrieval

| Model | Key fields | Constraints |
|---|---|---|
| Repository | organization, installation, github_id, full_name, is_private, default_branch, index_status, embedding_profile | unique (organization, github_id) |
| RepositoryBranch | repository, name, head_sha, indexed_sha | unique (repository, name) |
| RepositoryFile | branch, path, language, content_hash, size, skip_reason | unique (branch, path) |
| RepositoryEmbedding | organization, repository, file, file_path, programming_language, branch_name, commit_sha, chunk_index, start_line, end_line, symbol, content, content_hash, embedding_profile, embedding | unique (file, embedding_profile, chunk_index); HNSW index on embedding |
| DataConsent | repository, granted_by, scope (`free_tier_llm`, `paid_llm`, `external_tracing`), provider, policy_version, granted_at, revoked_at | unique active (repository, scope, provider) |

`embedding_profile` names the exact model and dimension. Vectors from different models are never compared, so changing the model means re-indexing.

### Workflow

| Model | Key fields | Constraints |
|---|---|---|
| Workflow | organization, repository, created_by, task_description, target_branch, options | index (organization, created_at) |
| WorkflowExecution | workflow, attempt, thread_id, status, base_commit_sha, current_step, retry_count, limits, started_at, finished_at | unique (workflow, attempt); unique thread_id |
| WorkflowEvent | execution, sequence, type, payload | unique (execution, sequence) |
| Agent | organization (null = system default), key, enabled, model_profile, max_steps | unique (organization, key) |
| AgentExecution | execution, agent, node, round, task_key, status, output, error, duration_ms | unique (execution, node, round, task_key) |
| AgentMessage | agent_execution, sequence, role, content | unique (agent_execution, sequence) |
| ToolCall | agent_execution, tool, arguments_redacted, result_summary, status, duration_ms, idempotency_key | unique idempotency_key |

`WorkflowExecution.status`: `queued`, `running`, `awaiting_input`, `awaiting_approval`, `awaiting_quota`, `completed`, `failed`, `rejected`, `cancelled`.

### Results

| Model | Key fields | Constraints |
|---|---|---|
| GeneratedChange | execution, revision, file_path, operation, base_hash, new_content, diff | unique (execution, revision, file_path) |
| TestExecution | execution, revision, command_key, image_digest, exit_code, passed, failed, coverage_percent, log | index (execution, revision) |
| CodeReview | execution, revision, kind (`quality`, `security`), summary, verdict, findings | unique (execution, revision, kind) |
| SecurityFinding | review, source (`scanner`, `model`), rule_id, severity, file_path, line, description, status | index (review, severity) |
| ApprovalRequest | execution, action, revision, payload_hash, status, decided_by, comment, expires_at, decided_at | one pending request per (execution, action) |
| Report | execution, content, format_version | unique execution |

### Platform

| Model | Key fields | Constraints |
|---|---|---|
| MCPServer | organization (null = built in), name, transport, endpoint, credential, enabled, health | unique (organization, name) |
| MCPTool | server, name, input_schema, output_schema, schema_hash, risk, enabled | unique (server, name) |
| Memory | organization, repository, kind, content, source_execution, approved_by, embedding_profile, embedding | index (repository, kind) |
| UsageRecord | organization, agent_execution, provider, model, data_tier, input_tokens, output_tokens, estimated_cost, latency_ms, outcome | index (organization, created_at) |
| Notification | user, type, payload, read_at | index (user, read_at) |
| AuditLog | organization_id, actor_id, action, target_type, target_id, metadata, ip | append only; index (organization_id, created_at) |

## Deletion

- Deleting a repository removes its files, embeddings, memories and consents. Workflows are deleted too, after the user confirms.
- Disconnecting a repository is separate: it stops access and removes the index, but keeps history.
- `AuditLog` stores identifiers rather than foreign keys, so entries outlive what they describe.
- Users are deactivated, not deleted, while they are referenced by approvals.
