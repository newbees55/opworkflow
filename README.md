# OP Workspace

Personal project and Operating Procedure (OP) tracker. Local-first: all data lives in your browser's IndexedDB. No backend.

## Features

- Dashboard with live cards, progress, four charts, deadlines, overdue, NND-review queue and activity (custom date filter)
- Projects, platforms and OPs with full create / edit / delete / archive / duplicate / search / filter / sort
- Per-project configurable workflows (drag-and-drop milestones, review cycles, completion rules)
- OP page: Overview, Workflow stepper, Reviews & Comments tracker, Revision History, Activity Log
- Calendar (month / week / day) with daily work logs, project colours, search and mobile quick-add
- Tasks (list and Kanban board, quick add, overdue flags, links to OP and milestone)
- My Notes (categories, tags, pinning, links, Markdown with preview)
- Reports (project progress, OP tracking, outstanding comments, monthly summary) with CSV, JSON and print/PDF
- Settings: theme, date format, default calendar view, JSON backup / restore, demo data, clear all data
- Global search (Ctrl+K) across projects, platforms, OPs, document numbers, tasks, notes and comments

The code has **not been compiled or run by its author** (the build environment had no network for `npm install`).
The GitHub Actions build is its first real compile, so a small type error is possible; fix it from the Actions log.

## Setup

```bash
npm install
npm run dev        # http://localhost:5173
```

## Commands

```bash
npm run dev        # dev server
npm run typecheck  # TypeScript check only
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

## Deploy (GitHub + Vercel)

```bash
git init && git add . && git commit -m "OP Workspace"
git branch -M main
git remote add origin https://github.com/<you>/op-workspace.git
git push -u origin main
```

In Vercel: **Add New → Project → import the repo**. Framework preset **Vite**, build `npm run build`, output `dist`. `vercel.json` already rewrites all routes to `index.html` so deep links work.

## Local database and backups

- Storage: IndexedDB via Dexie (database `op-workspace`). Data survives refresh and restarts.
- Schema versions live in `src/database/migrations.ts`. To change the schema, add `db.version(2).stores(...)` and keep version 1.
- Data is per browser, per device. **It does not sync between PC and phone**, and clearing site data erases it.
- GitHub/Vercel only host the app code, never your data.
- Do not store confidential company documents or credentials.
- Settings → Export backup / Import backup moves data between devices. Imports are validated and need confirmation before replacing data.

## Structure

```
src/
  components/ ui, layout, projects, platforms, operating-procedures, workflow, shared
  pages/      Dashboard, Projects, ProjectDetails, PlatformDetails, OPDetails, Settings, ...
  database/   db.ts, schema.ts, migrations.ts
  store/      projectStore, opStore, uiStore (Zustand)
  utils/      progress.ts (progress engine), demoData.ts, constants.ts
```

## Progress rules

OP progress = completed milestones ÷ total milestones. A milestone is complete per its rule (default: its final review cycle is Accepted/Completed). Milestones count strictly in order: a later milestone is never counted while an earlier one is incomplete.
