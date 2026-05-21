# Development Rules

These rules apply to all Claude Code sessions and subagents working on this project.

## Deploy

- Run `vercel deploy --prod` after every code change.

## Subagent routing

Spawn subagents for tasks that match their scope:

| Task type | Agent |
|-----------|-------|
| Find a file, grep a symbol, explore structure | `file-explorer` |
| Implement a feature, fix a bug, write new code | `implementer` |
| Review code after changes | `code-reviewer` |
| Type-check or build verification | `test-runner` |
| Read specs, plans, or migration history | `doc-reader` |
| Audit RLS policies on new SQL | `rls-reviewer` |

Use `file-explorer` and `doc-reader` (Haiku) for read-only tasks to save cost.
Use `implementer` and `code-reviewer` (Sonnet) only when writing or deeply reasoning about code.

## Security gates

- Run `rls-reviewer` on every migration diff before considering it done.
- Never skip the RLS check even for "simple" migrations.

## SQL migrations

- Use the `/migration` command to scaffold new files.
- Regenerate `lib/supabase/database.types.ts` after every migration via `supabase gen types typescript`.

## Code conventions (quick ref)

- No `any` without `// reason:` comment
- No `console.log` in committed code
- `"use client"` only where truly needed
- Pure functions in `lib/aggregate.ts` — no Supabase imports there
- All participant writes → SECURITY DEFINER RPC only
