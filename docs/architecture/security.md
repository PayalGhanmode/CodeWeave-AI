# Security design

Status: **proposed**, nothing here is implemented yet.

## Main threats

| Threat | Protection |
|---|---|
| Instructions hidden in a repository | content is labelled untrusted; permissions and approvals are enforced in code, whatever the model says |
| Generated code attacks the host | tests run only in the sandbox |
| Private code leaks to a model provider | consent check and redaction on every call |
| One tenant reads another's data | scoped queries, tenant filters in retrieval, automated isolation tests |
| Approval is bypassed or reused | approval tied to a content hash and checked again before publishing |
| Stolen session | short access tokens, rotating refresh tokens, reuse detection |
| Forged webhook | signature check and delivery deduplication |
| Harmful MCP server | admin-only, tools off by default, private addresses blocked |

Prompt injection cannot be fully prevented. The design limits what a misled agent can do: it can propose a bad diff, but it cannot publish one or read a secret.

## Sandbox

- A new container for each run, destroyed afterwards. Non-root, read-only root filesystem, all Linux capabilities dropped, no privilege escalation.
- gVisor on the VM where supported.
- Defaults: 1 CPU, 1 GB memory, 256 processes, 5 minutes, limited disk and output.
- No network during tests. No cloud credentials, tokens or Docker socket inside.
- Dependencies are installed beforehand in a separate container that can reach only the package index. Install scripts are untrusted code too, so that step has the same limits.
- Commands come from a fixed list with structured arguments, run without a shell.
- Test databases use SQLite or a throwaway Postgres in the same isolated group.

Installing dependencies that the generated change adds, or that are not in the approved base commit, needs user approval.

## Roles

| Action | Viewer | Member | Admin | Owner |
|---|---|---|---|---|
| View repositories and runs | yes | yes | yes | yes |
| Start workflows | no | yes | yes | yes |
| Approve GitHub changes | no | with GitHub write access | with GitHub write access | with GitHub write access |
| Connect repositories, consent, keys, MCP | no | no | yes | yes |
| Manage owners, delete organization | no | no | no | yes |

## Baseline

- Rate limits on sign-in, workflow creation and webhooks.
- Audit entries for sign-in, consent, keys, approvals, publishing, role and MCP changes.
- Logs exclude tokens, prompts and code by default.
- CI scans dependencies, code and secrets.
