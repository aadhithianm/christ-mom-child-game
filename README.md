# Christmas Child — AI Agent Build Playbook

This repository documentation is the operating manual for building the **Christmas Child** web application with AI coding agents. It is designed to reduce generic AI-generated UI, preserve product rules, protect assignment secrecy, and ship work in reviewable phases.

## Start here

1. Read [`AGENTS.md`](AGENTS.md) before changing any code.
2. Read [`PRODUCT_BRIEF.md`](docs/PRODUCT_BRIEF.md).
3. Read [`DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) and [`ANTI_SLOP_STANDARD.md`](docs/ANTI_SLOP_STANDARD.md).
4. Read [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`SECURITY.md`](docs/SECURITY.md).
5. Follow [`IMPLEMENTATION_ROADMAP.md`](docs/IMPLEMENTATION_ROADMAP.md) one phase at a time.
6. Use the matching prompt in [`docs/prompts/`](docs/prompts/).

## What this pack contains

- `AGENTS.md` — global agent rules and working protocol.
- `docs/PRODUCT_BRIEF.md` — product requirements and event lifecycle.
- `docs/DESIGN_SYSTEM.md` — visual identity, interaction and Santa experience.
- `docs/ANTI_SLOP_STANDARD.md` — quality bar inspired by strong product craft, editorial taste and Hallmark-like emotional storytelling.
- `docs/ARCHITECTURE.md` — frontend/backend architecture and data boundaries.
- `docs/SECURITY.md` — threat model, privacy and assignment secrecy.
- `docs/THREE_JS_WORLD.md` — Santa, sleigh, village and reveal scene direction.
- `docs/UX_SPEC.md` — student and admin screen requirements.
- `docs/TESTING_AND_ACCEPTANCE.md` — quality gates and definition of done.
- `docs/GITHUB_AUTOPUBLISH.md` — safe phase-by-phase branch, commit and push protocol.
- `docs/IMPLEMENTATION_ROADMAP.md` — ordered implementation phases.
- `docs/DECISIONS.md` — decisions the agent must not silently change.
- `docs/phases/` — phase-specific deliverables and exit criteria.
- `docs/prompts/` — copy-ready prompts for orchestrating an AI coding agent.

## Repository setup

Before starting, configure the repository and environment:

- Create a GitHub repository.
- Clone it locally into the agent's workspace.
- Add this playbook at the repository root.
- Configure Git identity and authenticated GitHub access for the agent.
- Add Supabase project values only through local environment files or deployment secrets.
- Keep `.env`, service-role keys, access tokens and private credentials out of Git.

The agent must inspect the existing repository before creating or replacing files. If the repository already contains work, preserve it unless a change is explicitly required.

## Operating principle

**Build the smallest complete, polished, secure increment; verify it; commit it; push its phase branch; then proceed.** Do not generate the entire application in one unreviewed pass.
