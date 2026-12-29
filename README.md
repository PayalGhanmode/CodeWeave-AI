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
| Code search by words, with file and line | working |
| Project plans: a description or documents become ordered tasks | working |
| Agents that plan, write, review and document a change | working, first version |
| Tests in an isolated container | working for Python projects |
| Approval and pull request | working on a private installation with your own GitHub key |
| Private repositories, search by meaning, MCP connections | planned |

See the [architecture overview](docs/architecture/overview.md) and [roadmap](docs/architecture/roadmap.md).

Nothing in the app is sample data.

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

## Run a task from start to end

1. Put a Gemini key in `.env` as `GEMINI_API_KEY`.
2. Create a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new) for the one repository you want to change, with read and write access to **Contents** and **Pull requests**. Put it in `.env` as `GITHUB_PUBLISH_TOKEN`. It is only used while `DJANGO_DEBUG=true`, because one key for the whole server is not safe on a public one.
3. Run `docker compose up -d` again, connect the repository, allow AI models to read it and create a task.
4. Read the change under Approvals and approve it. CodeWeave then opens a pull request. It never merges.

Agents only work on the default branch for now. Tests run offline with the packages in `sandbox/requirements.txt`. The container has no secrets, database or internet, but containers are not a perfect wall: use a separate machine for a public installation.

## Checks

```shell
docker compose run --rm api pytest
docker compose run --rm api ruff check --no-cache .
```

In `frontend`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
