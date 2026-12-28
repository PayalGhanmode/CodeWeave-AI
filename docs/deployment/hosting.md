# Hosting and environments

Status: **proposed**, nothing here is deployed. Free-plan facts were read from provider pages on 2026-12-28 and can change.

## Local development

Docker Compose runs Postgres with pgvector, Redis, the API, one worker, the MCP servers and the sandbox runner. The frontend runs with Vite.

The current development PC has 8 GB RAM, 4 CPU threads and no dedicated GPU. To fit:

- Compose profiles: `core` (Postgres, Redis, API) by default; `agents` and `sandbox` only when needed.
- One worker process, at most two sandbox containers, and memory limits on every service.
- The reranker is a small ONNX cross-encoder on CPU, so PyTorch is not needed.
- Ollama is optional and should run on another machine. See [LLM and data policy](../architecture/llm-and-data-policy.md).

### Sandbox modes

| Mode | Use | Isolation |
|---|---|---|
| `local` | development with trusted sample repos | containers on the local Docker engine |
| `remote` | any public deployment | containers on a separate VM, reached over HTTPS with signed requests |

Only the sandbox runner may use the Docker socket. Production refuses to start in `local` mode.

## Free production layout (recommended)

| Part | Service | Free limits that matter |
|---|---|---|
| Frontend | Vercel Hobby | 100 GB transfer a month |
| API, workers, Redis, MCP servers | Oracle Always Free Arm VM 1 | half of a shared 2 OCPU and 12 GB allowance |
| Sandbox | Oracle Always Free Arm VM 2 | the other half; no secrets, no database access |
| Postgres with pgvector | Neon Free | 1 GB per project, 100 compute hours, sleeps after 5 minutes |
| Tracing | LangSmith Developer | 5,000 traces a month, 14-day retention |

Things to know:

- Oracle creation can fail with "out of host capacity", and idle VMs may be reclaimed. Backups and a rebuild script are required.
- Neon Free cannot support constant activity all month. Idle workers must not poll Postgres, and health checks must not query it each time.
- Check Vercel's terms on commercial use before charging customers. The page we read did not cover it.
- The API and frontend need a shared parent domain for secure cookies. A domain usually costs money. The free alternative is to proxy REST through Vercel; WebSockets still connect directly, using tickets.

## Alternatives

| Option | Why it is not the default |
|---|---|
| Render Free | no free background workers; web service sleeps after 15 minutes; Postgres expires after 30 days |
| Railway Free | $5 of usage a month and 0.5 GB RAM per service, tight for always-on workers; Hobby is $5 a month |
| Upstash Redis Free | 500,000 commands a month, which Celery polling can use up; fine as a cache |

If Oracle capacity is unavailable, the simplest paid fallback is one small VM for the app and one for the sandbox.

## Production requirements

- Uvicorn behind Caddy with automatic HTTPS; separate worker and scheduler processes.
- Strict CORS and CSRF origins, HSTS, secure cookies.
- JSON logs with request and execution ids. Sentry with request bodies and local variables turned off.
- Readiness checks cover Redis and migrations; the database check result is cached.
- Images are pinned by digest and built for Arm and x86.
- GitHub Actions runs lint, types, tests and scans. Deployment is a manual approval step.

## Secrets

- `.env.example` lists names only. Real values live in ignored local files or the host's secret store.
- Tenant keys are encrypted with a master key from the environment, with key versions so it can be rotated.
- CI runs a secret scan on every push.
