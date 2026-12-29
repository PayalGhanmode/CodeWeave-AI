# API design

Status: the first table is implemented, the second is planned. All REST paths start with `/api/v1`. The exact request and response shapes are in the generated OpenAPI schema at `/api/v1/schema/`.

## Conventions

- Access token in the `Authorization` header, kept in browser memory. Refresh token in a Secure, httpOnly cookie, rotated on each use. Reuse of an old refresh token revokes the whole session family.
- Everything an organization owns sits under `/organizations/{id}/`, and membership is checked on every request.
- Objects from another tenant return 404, not 403.
- Lists use cursor pagination and support filters.
- `POST` endpoints that start work accept `Idempotency-Key` and return 202.
- Error shape: `{"error": {"code", "message", "fields", "request_id"}}`.

## Implemented

`O` stands for `/organizations/{id}`.

| Method and path | Purpose | Minimum role |
|---|---|---|
| POST /auth/register/, /auth/login/ | create account, sign in | public |
| POST /auth/refresh/, /auth/logout/ | rotate or revoke session | cookie |
| POST /auth/password/forgot/, /auth/password/reset/ | password reset | public |
| GET, PATCH /auth/me/ | profile | signed in |
| GET, POST /organizations/ | list, create | signed in |
| O/members/ | list members; adding, changing and removing needs admin | viewer |
| GET, POST O/repositories/ | list, connect a public repository | viewer, admin |
| GET O/repositories/search/?q= | search GitHub by link, username or words | admin |
| GET, PATCH, DELETE O/repositories/{id}/ | details, AI access, disconnect | viewer, admin, admin |
| POST O/repositories/{id}/sync/ | read the details from GitHub again | member |
| GET O/repositories/{id}/branches/, commits/, pull-requests/, files/, file/ | live data from GitHub, cached for 15 minutes | viewer |
| GET, POST O/workflows/ | list, create | viewer, member |
| GET O/workflows/{id}/ | detail | viewer |
| POST O/workflows/{id}/cancel/ | cancel | member |
| GET O/activity/ | what people did, from the audit log | viewer |
| GET, PATCH O/settings/models/, O/settings/agents/{key}/ | models, token budget, agents | viewer, admin |
| O/settings/mcp-servers/ | MCP servers; saved, but not contacted yet | viewer, admin |
| GET /notifications/, POST /notifications/read/ | notifications | signed in |
| GET /health/live/, /health/ready/ | health checks, outside `/api/v1` | public, minimal output |

GitHub allows 60 requests an hour without a key. Setting `GITHUB_TOKEN` on the server raises this to 5,000. Private repositories are refused in both cases.

## Agent runs

| Method and path | Purpose | Minimum role |
|---|---|---|
| POST O/repositories/{id}/index/ | read the newest code | member |
| POST O/repositories/{id}/search/ | search by words, with file and lines | viewer |
| POST O/workflows/{id}/start/ | start a waiting task, or run a failed one again | member |
| DELETE O/workflows/{id}/ | delete a task that is not running; GitHub is left as it is | the member who created it, or admin |
| POST O/workflows/{id}/decision/ | approve, reject or request_changes, with the `change_hash` that was read | member; admin when a critical security finding is open |
| POST O/workflows/{id}/comments/ | comment on a changed file | member |

## Project plans

A plan splits a project into tasks that run one after the other. The next task starts once the pull request before it is merged, which the worker checks every minute.

| Method and path | Purpose | Minimum role |
|---|---|---|
| GET O/plans/, O/plans/{id}/ | plans with their tasks | viewer |
| POST O/plans/ | multipart: `name`, `description`, `files`, `repository_id`, `allows_external_models` | member |
| PATCH O/plans/{id}/tasks/ | replace the task list before the start | the member who created it, or admin |
| POST O/plans/{id}/write/, start/ | write the list again; start the first task | the same |
| POST O/plans/{id}/retry/, skip/ | run a stuck step again, or go on without it | the same |
| DELETE O/plans/{id}/ | stop and delete the plan; its tasks stay | the same |

## Planned

| Method and path | Purpose | Minimum role |
|---|---|---|
| GET /auth/github/start/, /auth/github/callback/ | GitHub sign-in | public |
| GET /github/install/, /github/setup/ | install GitHub App and return | admin |
| POST /webhooks/github/ | signed webhook receiver | signature |
| POST O/workflows/{id}/resume/, answers/ | continue a run, answer an agent's question | member |
| GET O/workflows/{id}/events/ | execution history | viewer |
| GET O/reports/ | reports | viewer |
| PATCH O/mcp-tools/{id}/ | enable a tool, set its risk | admin |
## WebSocket

`wss://<api>/ws/workflows/{id}/?after=<sequence>`

- The client first requests a single-use ticket from `POST /ws-tickets/` and sends it as the first message, so tokens never appear in URLs.
- Access is checked on connect and again periodically. Revoked users are disconnected.
- Messages have the form `{sequence, type, timestamp, payload}`. The socket is read-only; all actions use REST.

## GitHub App

- Repository permissions: Metadata read, Contents read and write, Pull requests read and write, Issues read and write.
- Contents write does not allow changes under `.github/workflows/`. Changes there are refused, which is intended for the first version.
- Webhooks: `installation`, `installation_repositories`, `push`, `pull_request`. Signatures are verified and delivery ids are deduplicated.
- After installation, the setup callback's `installation_id` is not trusted. The server confirms that the signed-in GitHub user can access that installation.
