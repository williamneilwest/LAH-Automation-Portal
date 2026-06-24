# LAH Automation Portal

A centralized control plane for IT automation used by desktop support technicians. Technicians submit PowerShell jobs to an external Script Runner, monitor execution in real-time, and audit all automation activity.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/lah-portal run dev` — run the frontend (port from workflow)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind + shadcn/ui + wouter + TanStack Query
- API: Express 5 (contract-first OpenAPI)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (single source of truth)
- `lib/db/src/schema/` — Drizzle table definitions (scripts, jobs, audit log, etc.)
- `artifacts/api-server/src/routes/` — Express route handlers (scripts, jobs, dashboard, system)
- `artifacts/lah-portal/src/` — React frontend (pages, components, hooks)

## Architecture decisions

- **Portal never executes PowerShell.** It only inserts Jobs into the DB; an external Script Runner process picks them up, executes them, and writes back results.
- **Contract-first API.** OpenAPI spec gates codegen, which gates the frontend. Run codegen after every spec change.
- **Soft-delete for scripts.** Scripts are disabled (isActive=false) rather than hard-deleted so job history references remain intact.
- **Authentication deferred.** v1 uses "technician" as a placeholder submitted_by; auth is planned for a future version.
- **RunnerHeartbeat table** tracks the last Script Runner check-in, displayed in the System Health widget.

## Product

- **Dashboard** — live stats cards, recent jobs feed, system health widget
- **Script Library** — searchable/filterable catalog of PowerShell scripts with categories; create/edit/clone/disable; detail drawer with variables, script body, usage stats
- **AD Tools** — quick-action cards for common AD lookups (user info, computer info, group membership)
- **Jobs** — full job queue with status filters, job detail drawer with parameters, output, error output, timeline
- **History** — read-only execution history with date filters and CSV export
- **Settings** — placeholder for future configuration

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Run `pnpm run typecheck:libs` before `pnpm --filter @workspace/api-server run typecheck` if you add new DB tables — the lib declarations must be rebuilt first.
- Script body text contains PowerShell `${}` and `$()` syntax — handle carefully in JS template literals (use regular strings or parameterized SQL).
- After each OpenAPI spec change, re-run codegen before using the updated types.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
