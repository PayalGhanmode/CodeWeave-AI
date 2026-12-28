# Architecture overview

Status: **proposed**, nothing here is implemented yet.

```mermaid
flowchart TB
    UI[React app] -->|REST, WebSocket| API[Django API, ASGI]
    GH[GitHub App] -->|webhooks| API
    API --> PG[(Postgres and pgvector)]
    API --> RD[(Redis)]
    RD --> W[Celery workers]
    W --> AI[ai_engine: graph, agents, RAG]
    AI --> LLM[LLM gateway]
    LLM --> GM[Gemini]
    LLM -.optional.-> OL[Ollama]
    AI --> TG[Tool gateway and MCP client]
    TG --> MCP[MCP servers]
    MCP --> GHA[GitHub API]
    MCP --> SB[Sandbox runner, separate VM]
    W --> PG
    W -->|events| RD
```

## Responsibilities

| Part | Owns | Must not do |
|---|---|---|
| Django | users, tenants, permissions, approvals, persistence, APIs | agent reasoning |
| `ai_engine` | graph, agents, prompts, retrieval, model access | import Django, decide permissions |
| MCP servers | tools and their own authorization checks | hold long-lived user tokens |
| Sandbox runner | isolated test execution | hold secrets, reach the database |
| React | presentation and user decisions | hold secrets or invent progress |

`ai_engine` declares small interfaces (event sink, repository store, consent checker, usage recorder). Django implements them. This keeps the engine testable alone.

## Key decisions

| Decision | Reason |
|---|---|
| GitHub App rather than OAuth App | per-repository permissions and short-lived tokens |
| Celery for execution, Channels for updates | long runs survive browser and API restarts |
| Events stored before broadcast | history and live view come from the same data |
| Postgres for vectors and checkpoints | one database to run, back up and secure |
| BM25 in the application using `bm25s` | free and works on any Postgres host; built-in Postgres ranking is not BM25 |
| Separate sandbox VM | generated code never runs near secrets |
| Gemini free tier first, behind a gateway | no model cost now, other providers later |

## Retrieval

1. Fetch files at one commit; skip binaries, large files, generated folders and secret files.
2. Split with Tree-sitter by function and class for Python, JavaScript and TypeScript, by heading for Markdown, and by section for configuration.
3. Compare content hashes and embed only what changed.
4. Search vectors and BM25 separately, 40 results each, filtered by repository and branch.
5. Merge with Reciprocal Rank Fusion, rerank the best 30, keep about 8.
6. Trim to the relevant lines and attach `path:start-end@commit` citations.

BM25 indexes are built per branch and cached on the worker. They can always be rebuilt from Postgres.

## Memory

| Layer | Storage | Contents |
|---|---|---|
| Short term | LangGraph checkpoints | active workflow |
| Long term | `Memory` table | conventions, decisions, architecture summary, common findings |
| Semantic | `Memory.embedding` | search over past work in the same repository |

Memories proposed by agents stay inactive until a user accepts them, so text planted in a repository cannot quietly become a lasting instruction.

## Related documents

- [Database](database.md)
- [Agents and workflow](../agent_workflows/langgraph.md)
- [MCP](mcp.md)
- [LLM and data policy](llm-and-data-policy.md)
- [Security](security.md)
- [API](../api/endpoints.md)
- [UI direction](ui.md)
- [Hosting](../deployment/hosting.md)
- [Roadmap](roadmap.md)
