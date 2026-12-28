# CodeWeave AI

**From requirements to pull requests, powered by collaborative AI agents.**

CodeWeave AI is a multi-agent software engineering platform in development. A user connects a GitHub repository and describes a change. Specialized agents analyse the code, plan, write, test and review the change, then open a pull request once a person approves it.

## Status

| Area | State |
|---|---|
| Accounts, sessions, password reset | working |
| Organizations, members, roles, audit log | working |
| Public GitHub repositories: files, commits, branches, pull requests | working |
| Tasks, notifications, activity, settings, in-app guide | working |
| Private repositories, indexing, search, MCP connections | planned, phase 3 |
| Agents, sandbox, approvals, opening pull requests | planned, phases 4 and 5 |

See the [architecture overview](docs/architecture/overview.md) and [roadmap](docs/architecture/roadmap.md).

Nothing in the app is sample data. Tasks are saved and wait in the queue until the agents exist, and the review and approval screens stay empty until then.

## Run it locally

You need Docker Desktop and Node 24.

1. Copy `.env.example` to `.env` and fill in the two empty values at the top.
2. Start the backend from the repository root: `docker compose up -d --build`
3. Start the frontend:

   ```shell
   cd frontend
   npm ci
   npm run dev
   ```

4. Open http://localhost:5173

Password reset emails are printed in the worker log: `docker compose logs worker`. The API schema is at http://localhost:8000/api/v1/schema/. Postgres is on port 5433, to avoid clashing with a local installation.

## Checks

```shell
docker compose run --rm api pytest
docker compose run --rm api ruff check --no-cache .
```

In `frontend`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
