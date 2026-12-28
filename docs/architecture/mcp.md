# MCP architecture

Status: **proposed**, nothing here is implemented yet.

MCP servers are separate processes built with the official Python SDK. The worker talks to them over Streamable HTTP inside the private Docker network. Tests may use stdio.

## Call path

```mermaid
sequenceDiagram
    participant A as Agent
    participant G as Tool gateway
    participant M as MCP client manager
    participant S as MCP server
    A->>G: tool name, arguments
    G->>G: agent allowlist, repo permission, approval, schema
    G->>M: call with short-lived signed context
    M->>S: MCP tools/call
    S->>S: verify context, scope and arguments
    S-->>M: structured result
    M-->>G: validated result
    G->>G: redact, limit size, log ToolCall and event
    G-->>A: result marked as untrusted data
```

The signed context names the organization, repository, execution, allowed action and expiry. Agents never see it and cannot change it. Servers verify it themselves, so a mistake in the gateway alone does not open access.

## Servers and tools

| Server | Read tools | Tools needing approval |
|---|---|---|
| github | list_repositories, get_repository, read_file, list_branches, list_commits, get_pull_request, list_issues, get_issue | create_branch, create_commit, create_pull_request, create_issue |
| filesystem | list_directory, read_file, search_files, generate_diff | write_file and create_file outside the disposable workspace |
| testing | get_test_results, get_coverage, inspect_failures | none; run_pytest and run_django_tests run only in the sandbox |
| code_quality | search_repository, analyze_dependencies, run_quality_checks, get_documentation_outline | none |
| security | scan_code, scan_secrets, scan_dependencies | none |

- The GitHub server gets installation tokens from an internal token service, limited to one repository.
- The filesystem server resolves real paths and rejects anything outside the workspace, including through symlinks.
- Test tools accept structured options (paths, markers), never a shell command string.
- Dependency scans need outside vulnerability data. If it is unavailable, the result says "not checked" rather than "clean".

## Tool requirements

Each tool has a description, Pydantic input and output models, authorization, timeout, size limit, typed errors and structured logs. Write tools also take an idempotency key.

## User-added servers

- Only owners and admins can add one. Only HTTPS endpoints are accepted, never local commands.
- Private, loopback and cloud metadata addresses are blocked, and checked again when connecting.
- New tools start disabled. An admin enables each one and assigns its risk level.
- If a tool's schema or description changes, it is disabled until reviewed again.
- Repository content is sent to external servers only with the consent described in [LLM and data policy](llm-and-data-policy.md).
