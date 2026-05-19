---
description: Scaffold a new timestamped SQL migration in supabase/migrations/
---

Create a new migration file at `supabase/migrations/<NNNN>_<slug>.sql` where `<NNNN>` is the next four-digit number after the highest existing one and `<slug>` is a short snake_case description provided by the user.

The user's description follows: $ARGUMENTS

Write the migration as idempotent SQL (use `create table if not exists`, `create or replace function`, etc. where appropriate). After writing, remind the user to:
1. Run it locally with `supabase db push` (or via the dashboard SQL editor)
2. Regenerate types: `supabase gen types typescript --local > lib/supabase/database.types.ts`
3. If the migration touches RLS or RPCs, run the rls-reviewer agent on it
