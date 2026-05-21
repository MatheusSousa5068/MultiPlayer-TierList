# CLAUDE.md

This file is read at the start of every Claude Code session. Keep it tight and current.

## Project
Multiplayer tier list app. Admin creates a tier list, shares a public link, anonymous participants rank items by drag-and-drop, results aggregate when the voting window closes. Full spec in `SPEC.md`. Build plan in `PLAN.md`.

## Development subagents
Spawn the right subagent for each task type — see `.claude/rules/development.md` for the full routing table.

| Agent | Model | When to use |
|-------|-------|-------------|
| `file-explorer` | Haiku | Find files, grep symbols, read source |
| `doc-reader` | Haiku | Read specs, plans, migration history |
| `test-runner` | Haiku | `pnpm tsc`, `pnpm build`, log interpretation |
| `implementer` | Sonnet | Write code, fix bugs, new features |
| `code-reviewer` | Sonnet | Review after changes |
| `rls-reviewer` | Sonnet | Audit every SQL migration diff |

**Always run `vercel deploy --prod` after every code change.**

## Stack — do not substitute without asking
- **Next.js 16** (App Router, TypeScript, React Server Components where it makes sense)
- **Tailwind CSS** + **shadcn/ui** for UI primitives
- **Supabase** for Postgres, Auth, Storage, Realtime — no separate backend
- **@dnd-kit** for drag and drop (works on touch — required)
- **Vercel** for hosting
- Package manager: **pnpm**

## Architectural rules
- No custom Node backend. All persistence and realtime through Supabase.
- Server Components for protected reads. Client Components only where interactivity or realtime is needed — mark with `"use client"` at the top.
- Supabase clients live in `lib/supabase/`. Never instantiate `createClient` inline in a component.
- Aggregation logic lives in `lib/aggregate.ts` as pure functions. Easy to unit test, no Supabase imports.
- Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (server only — never import into a client component).

## Auth model — the trickiest part of this app
- **Admins** use Supabase Auth (email + magic link).
- **Participants** are anonymous. They get a `session_token` (nanoid) stored in `localStorage` on join. All participant writes go through a Postgres `SECURITY DEFINER` RPC that validates the token. **Do not try to enforce participant auth purely through RLS** — RLS can't read localStorage. The RPC pattern is the source of truth; document any deviation.

## Security non-negotiables
- Every table has RLS enabled. No exceptions.
- A participant must never be able to read or modify another participant's rankings.
- A non-owner must never be able to mutate tier list config, tiers, or items.
- Before merging any SQL change, run the rls-reviewer agent (`.claude/agents/rls-reviewer.md`) on the diff.
- Never commit the service role key. Never expose it client-side. If a task seems to require it client-side, stop and reconsider — the answer is an Edge Function or RPC.

## Conventions
- TypeScript strict. No `any` without a `// reason:` comment.
- Database types generated via `supabase gen types typescript` into `lib/supabase/database.types.ts`. Regenerate after every migration.
- SQL migrations in `supabase/migrations/`, timestamped, idempotent where possible.
- Components: PascalCase files, one component per file, colocate small subcomponents.
- No `console.log` in committed code. Use a logger or remove it.

## Workflow
- Work phase by phase per `PLAN.md`. Check boxes as you complete items. Do not skip ahead.
- At the end of each phase, stop and summarize what was built and what to verify before continuing.
- Use plan mode (the user will trigger it) for any phase that touches RLS, aggregation math, or the realtime layer.
- When something in this file becomes wrong or out of date, edit it.

## Things that have bitten us before
- dnd-kit needs `touch-action: none` on draggable elements for mobile.
- Supabase Realtime requires explicit `replica identity full` on tables you want full row payloads from.
- `middleware.ts` is deprecated in Next.js 16 — rename to `proxy.ts` in Phase 8.