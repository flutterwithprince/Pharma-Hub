# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod, `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (ESM bundle)
- **Frontend**: React + Vite + Tailwind CSS
- **Auth**: JWT (jsonwebtoken)

## Project: PharmaCore — Pharmacy Management System

A full-stack pharmacy management system with:
- JWT authentication (admin/staff roles)
- Medicine inventory management (CRUD, expiry/stock alerts)
- Sales & billing system (cart, invoices, stock auto-update)
- Purchase management (suppliers, stock replenishment)
- Dashboard with live stats and charts
- Reports (sales, purchases, inventory)

### Default Credentials
- **Admin**: username: `admin`, password: `admin123`
- **Staff**: username: `staff1`, password: `staff123`

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── pharmacy/           # React + Vite frontend
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Database Schema

### Tables
- `users` — Admin/staff accounts with roles
- `medicines` — Medicine inventory (name, category, manufacturer, batch, expiry, price, stock, min stock level)
- `suppliers` — Supplier directory
- `sales` — Sales transactions (invoice, items JSON, totals)
- `purchases` — Purchase orders (supplier, items JSON, totals)

## API Routes

All routes are prefixed with `/api`:
- `POST /auth/login` — Login with username/password → JWT
- `GET /auth/me` — Get current user
- `GET/POST /medicines` — List/create medicines
- `GET/PUT/DELETE /medicines/:id` — Single medicine ops
- `GET/POST /sales` — List/create sales
- `GET /sales/:id` — Single sale
- `GET/POST /purchases` — List/create purchases
- `GET/POST /suppliers` — List/create suppliers
- `GET /dashboard/stats` — KPI stats
- `GET /dashboard/sales-chart` — Chart data
- `GET /dashboard/low-stock` — Low stock alerts
- `GET /dashboard/expiring-soon` — Expiry alerts
- `GET /dashboard/recent-sales` — Recent activity
- `GET /reports/sales` — Sales report
- `GET /reports/purchases` — Purchases report
- `GET /reports/inventory` — Inventory report

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Development

- API Server: `pnpm --filter @workspace/api-server run dev`
- Frontend: `pnpm --filter @workspace/pharmacy run dev`
- DB push: `pnpm --filter @workspace/db run push`
- Codegen: `pnpm --filter @workspace/api-spec run codegen`
