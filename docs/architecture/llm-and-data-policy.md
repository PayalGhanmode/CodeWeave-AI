# LLM providers and data policy

Status: **proposed**, nothing here is implemented yet. Gemini facts were read from Google's documentation on 2026-12-28 and can change.

## Models

| Purpose | Default | Fallback |
|---|---|---|
| All agents | `gemini-3.8-flash` | `gemini-3.5-flash-lite`, then Ollama if configured |
| Embeddings | `gemini-embedding-001`, 768 dimensions | none automatic (see below) |
| Reranking | small local cross-encoder | fused ranking without reranking |

- Both chat models are stable, have a free tier, and support function calling and structured output.
- Model ids are configuration, not code. Each agent can use a different profile.
- `gemini-embedding-001` accepts 2,048 tokens, so chunks target 400 to 800. Vectors shortened to 768 must be normalized by us.
- `gemini-embedding-2` is newer, accepts 8,192 tokens and is also listed as free. We start with `001` as requested. Changing later means re-indexing, because the two vector spaces are not compatible.
- For the same reason, embeddings never fall back to another model. Indexing pauses and resumes instead.

### Ollama

Optional and off by default. The current PC (8 GB RAM, no dedicated GPU) is too small to run a useful coding model alongside the Docker stack. `OLLAMA_BASE_URL` can point to a stronger machine you control. Small local models are also weaker at tool use, so a model must pass the agent evals before it is enabled.

## LLM gateway

All model calls go through one gateway in `ai_engine/llm`. Agents ask for a profile, never a provider. OpenAI and Claude can be added later as adapters.

```mermaid
flowchart LR
    A[Agent] --> K[Consent check]
    K --> S[Secret scan and redaction]
    S --> B[Token budget]
    B --> R[Shared rate limiter]
    R --> P[Provider adapter]
    P --> U[Usage record]
    P -->|quota or outage| F[Next allowed model]
    F --> K
```

Fallback goes back through the consent check. A fallback can never send code to a provider the repository has not authorized.

## Rate limits and failures

Google does not publish free-tier request limits for these models. They are shown in AI Studio, apply per project rather than per key, and reset daily at midnight Pacific time. Limits are therefore settings that you copy from your AI Studio dashboard.

| Situation | Response |
|---|---|
| Near the per-minute limit | wait in the shared Redis limiter |
| 429, short term | honor the retry delay, otherwise exponential backoff with jitter, up to 5 attempts |
| Daily quota used | try the next allowed model, otherwise set `awaiting_quota` and resume after reset |
| 5xx or timeout | backoff, then fallback; a circuit breaker skips a failing provider for a while |
| 400, bad key, safety block | no retry; show a clear error |
| Invalid structured output | one repair attempt |

Using several keys to get around free limits is not supported.

Free quota is shared by everyone using the same project. For a public deployment, each organization adds its own key.

## Tracking

Each call, including failed attempts, records provider, model, data tier, tokens, latency and outcome. The interface shows actual cost (zero on free tier) and the estimated paid price separately. Prices come from a dated configuration file.

## Data policy

Under Google's terms, content sent to the unpaid tier can be used to improve Google's products and may be read by human reviewers. The terms also say not to submit sensitive, confidential or personal information. Paid use is not used for product improvement.

### Rules

1. Private repositories start blocked from every external model, for chat and for embeddings.
2. An owner or admin can grant consent per repository, provider and tier. Free and paid tiers are separate consents.
3. The free-tier consent screen states the terms above in plain words and recommends paid or local models for confidential code.
4. Public repositories may use the free tier, but still go through secret scanning.
5. Files that commonly hold secrets (`.env`, keys, credentials) are never indexed or sent, even with consent.
6. Detected secrets are replaced before storage, embedding, model calls, logs and events.
7. Revoking consent stops new calls at once and pauses active workflows. Content already sent cannot be recalled, and the screen says so.
8. If visibility changes from public to private, consent is required again.
9. Visibility and consent are checked for every call, on the server.

Secret detection is not perfect. It reduces risk and does not replace consent.

### Tracing

LangSmith is also an external service. By default it receives only metadata: node names, timing, token counts and status. Sending prompts or code needs the separate `external_tracing` consent.

### Region

Google's terms allow only paid services when offering an API client to users in the EEA, Switzerland or the UK. A public deployment on the free tier must not serve those users.
