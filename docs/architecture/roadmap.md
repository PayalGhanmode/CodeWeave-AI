# Roadmap

Phase 1 is in review. Phases 2 to 7 are planned, and no application code exists yet.

The first goal is one complete path: connect a small Django repository, submit a requirement, analyse, plan, generate code, test, review, approve and open a real pull request. Everything else follows that.

| Phase | Builds | Finished when |
|---|---|---|
| 1. Architecture | these documents | you approve them |
| 2. Foundation | Compose stack, Django and React projects, auth, organizations, design system, CI | a user can register, log in and stay logged in, with permission tests passing |
| 3. Core platform | GitHub App, consent, LLM gateway, indexing, hybrid search, MCP client and servers | a real repository returns cited search results through MCP |
| 4. Agent engine | state, graph, agents, checkpoints, events, first evals | a run survives a worker restart and continues |
| 5. Execution | sandbox, reviews, approval, publishing | an approved run opens a real PR, and an unapproved one cannot |
| 6. Frontend | all screens, live workspace, Monaco diffs | the full journey works in a browser on real APIs |
| 7. Quality and deployment | end-to-end tests, full evals, hosting, guides | the 17 acceptance criteria are checked one by one with evidence |

A minimal task page, live view and approval page are built during phases 4 and 5, so the first path can be tried before phase 6.

## Repository layout

```text
codeweave-ai/
  frontend/          React app
  backend/           Django: config/, apps/, core/, tests/
  ai_engine/         agents, graphs, states, rag, memory, llm, prompts (no Django imports)
  mcp_servers/       github, filesystem, testing, code_quality, security
  sandbox_runner/    small service that starts isolated containers
  evals/             sample repositories, cases, scoring
  infrastructure/    docker, scripts, deployment
  docs/
```

An import check in CI enforces that `ai_engine` never imports Django.

## Testing approach

- Unit and API tests use a scripted fake model, in test code only. It is never available as an application provider.
- MCP tests start real servers and use the real protocol.
- Tenant isolation, approval bypass, consent and path-escape tests must pass on every push.
- Live model evals run on demand because of free quotas. Reports state the model, date, number of cases and failures.

## Needed from the project owner

| When | What |
|---|---|
| Phase 2 | Docker Desktop running |
| Phase 3 | a GitHub App (setup guide will be provided), a Gemini API key in a local `.env`, a small Django test repository that is public or has consent |
| Phase 7 | Vercel, Neon and Oracle accounts, LangSmith and Sentry keys, optionally a domain |
