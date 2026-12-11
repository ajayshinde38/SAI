# SAI / Kaal Quant

Monorepo for **SAI / Kaal Quant** — a reflective AI companion, longitudinal Life Dashboard, Solfeggio sound practice, and Digital Twin workspace.

> **Privacy note:** SAI does not use your camera or collect facial data.

## Workspaces

- `apps/web` (`@sai/web`) — React 19 + Vite + Tailwind CSS v4 + TanStack Query + Zustand frontend
- `apps/api` (`@sai/api`) — Express + TypeScript API & background job worker (DeepSeek + Clerk JWT + Supabase Postgres)
- `packages/shared` (`@sai/shared`) — Shared Zod schemas, chakra/Maslow constants, and scoring formulas
- `supabase/migrations` — Postgres schema, RLS policies, storage bucket setup, and cleanup migrations

## Prerequisites

- Node.js `>= 20` (CI uses Node 22)
- npm `>= 10`
- Optional: Clerk app (`VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`), Supabase Postgres project, and DeepSeek API key (or run locally with `USE_MOCK_LLM=true` / `USE_MOCK_DATA=true`)

## Setup & Commands

```bash
cp .env.example .env
npm install

# Development
npm run dev:api      # API server (http://localhost:8080)
npm run dev:web      # Vite frontend (http://localhost:5173)

# Verification
npm run lint
npm run typecheck
npm test
npm run build
```

## Key Documentation

- [Methodology](docs/METHODOLOGY.md) — Product-defined Truth / Consciousness / Energy, Maslow, and Chakra formulas
- [Operations Runbook](docs/RUNBOOK.md) — Health checks, job replay, feature flags, export/deletion, and backups
- [Database Migrations](supabase/migrations/) — Apply migrations to staging before production
