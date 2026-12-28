# CodeWeave AI

**From requirements to pull requests, powered by collaborative AI agents.**

CodeWeave AI is a planned multi-agent software engineering platform. A user connects a GitHub repository and describes a change. Specialized agents analyse the code, plan, write, test and review the change, then open a pull request once a person approves it.

> **Status: architecture review.** This repository contains design documents only. There is no application to run yet.

Start with the [architecture overview](docs/architecture/overview.md), then the [roadmap](docs/architecture/roadmap.md).

## Planned stack

React, TypeScript, Django, LangGraph, MCP, Postgres with pgvector, Celery, Redis, Docker. Gemini is the first model provider, behind an interface that supports others.
