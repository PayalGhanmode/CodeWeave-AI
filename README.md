# CodeWeave AI

**From requirements to pull requests, powered by collaborative AI agents.**

CodeWeave AI is a multi-agent software engineering platform in development. A user connects a GitHub repository and describes a change. Specialized agents analyse the code, plan, write, test and review the change, then open a pull request once a person approves it.

## Status

| Area | State |
|---|---|
| Accounts, sessions, password reset | working |
| Organizations, members, roles, audit log | working |
| Landing page, dashboard and all product screens | working, with sample data |
| GitHub connection, indexing, search, MCP | planned, phase 3 |
| Agents, workflows, sandbox, pull requests | planned, phases 4 and 5 |

See the [architecture overview](docs/architecture/overview.md) and [roadmap](docs/architecture/roadmap.md).

The screens for repositories, workflows, approvals, analytics, models, agents and MCP servers use sample data and a simulated agent run. It lives in `frontend/src/mocks`, and only `frontend/src/services` may import it, so the real API can replace it without changing the screens. Accounts, profile and members are real.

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
