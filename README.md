# Rankier — Multiplayer Tier Lists, Live

## Rank anything with your friends, in real time

Rankier lets you create a tier list, share a single link, and watch everyone's votes come together — no accounts needed for participants. When voting closes, a [Bradley-Terry-Luce](https://en.wikipedia.org/wiki/Bradley%E2%80%93Terry_model) pairwise ranking engine aggregates all votes into one final tier list, designed to prevent the "collapse toward the middle" problem that plagues simple averaging.

---

## How it works

1. **Admin creates a tier list** — add tiers (S/A/B/C/D/F or fully custom), drop in items as text or images, set a voting deadline.
2. **Share the link** — anyone with the URL can join. No sign-up, no install.
3. **Everyone ranks** — participants drag items into tiers on their own board. Changes save automatically.
4. **See the verdict** — when voting closes, the aggregated results appear at the same URL. Items with high disagreement get a **Contested** badge.

---

## For end-users

### Joining a tier list

1. Open the link shared with you.
2. Enter a display name — that's it. No account required.
3. Drag items from the unranked pool into the tiers.
4. Your rankings save automatically. Close the tab and return any time using the same link — your progress is restored.
5. Once voting closes, the final results appear at the same URL.

### Creating a tier list

1. Sign up or log in at `/login` using a magic link (no password needed).
2. Go to `/dashboard` → **New tier list**, or visit `/create` directly.
3. Complete the four steps:
   - **Basics** — title and optional description
   - **Tiers** — rename, reorder, recolor, add or remove tiers
   - **Items** — text labels, uploaded images, or both
   - **Settings** — voting deadline and participant visibility mode
4. Submit — you land on the admin page with your shareable link.
5. From the admin page you can watch participants join in real time, kick anyone, and end voting early.

### Participant visibility modes

| Mode | What participants see while voting |
|------|------------------------------------|
| `private` | Only their own board |
| `vote_count` | How many people have voted |
| `live_aggregate` | The live aggregate updating in real time |

---

## For contributors

### Prerequisites

- [Node.js 20+](https://nodejs.org)
- [pnpm](https://pnpm.io) — `npm i -g pnpm`
- A [Supabase](https://supabase.com) project (free tier works)
- [Vercel CLI](https://vercel.com/cli) — `npm i -g vercel` (optional, for deployment)

### 1. Clone and install

```bash
git clone <your-fork-url>
cd tierlist-multiplayer
pnpm install
```

### 2. Configure environment variables

```bash
cp .env.local.example .env.local
```

Open `.env.local` and fill in the three values from **Supabase → Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<anon / public key>
SUPABASE_SECRET_KEY=<service role key>   # server-only — never expose client-side
```

### 3. Run database migrations

Open the [Supabase SQL Editor](https://supabase.com/dashboard/project/_/sql) and run each file in order:

```
supabase/migrations/0001_init.sql
supabase/migrations/0002_rls.sql
supabase/migrations/0003_participant_rpcs.sql
supabase/migrations/0004_owner_actions.sql
supabase/migrations/0005_create_tier_list.sql
supabase/migrations/0006_get_my_rankings.sql
supabase/migrations/0007_get_results.sql
supabase/migrations/0008_btl_ranking.sql   ← required for results to appear
```

> **`0008_btl_ranking.sql` must be applied.** Without it, closed tier lists show no results — the `pairwise_totals` table and `get_btl_results` RPC don't exist.

### 4. Regenerate database types

Run this after every migration to keep TypeScript types in sync:

```bash
npx supabase gen types typescript --project-id <your-project-id> > lib/supabase/database.types.ts
```

### 5. Start the dev server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### 6. Deploy to production

```bash
vercel deploy --prod
```

Add the three env vars in **Vercel → Project → Settings → Environment Variables**, then add your Vercel deployment URL to **Supabase → Authentication → URL Configuration → Redirect URLs**.

### Tech stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, React Server Components) |
| Language | TypeScript 5 (strict) |
| Styling | Tailwind CSS 4 + shadcn/ui |
| Database | Supabase (Postgres + Auth + Storage + Realtime) |
| Drag and drop | dnd-kit (touch + mouse) |
| Ranking | Bradley-Terry-Luce MLE + percentile bucketing |
| Hosting | Vercel |

### Project structure

```
app/
  page.tsx              # Landing page
  t/[slug]/             # Public tier list (join, rank, results)
  t/[slug]/admin/       # Admin controls
  create/               # Multi-step creation wizard
  dashboard/            # Admin's tier list overview
components/             # Reusable UI (navbar, decorative shapes, shadcn/ui)
lib/
  aggregate.ts          # Pure ranking functions — no Supabase imports
  supabase/             # Client factories: client.ts / server.ts / admin.ts
  schemas/              # Zod validation schemas
supabase/migrations/    # Numbered SQL migrations
.claude/
  agents/               # Development subagents for Claude Code
  rules/                # Project-wide coding rules
```

### Adding a SQL migration

Use the built-in slash command:

```
/migration 0009_your_feature_name
```

This scaffolds a timestamped file with the correct boilerplate. Always run the `rls-reviewer` agent on the diff before considering it done.

---

## Known issues

- **Migration 0008 required for results** — the BTL ranking engine depends on `pairwise_totals` and `get_btl_results`. If a closed tier list shows no results, this migration was not applied.
- **Database types may be stale** — `lib/supabase/database.types.ts` is not auto-regenerated. Regenerate manually after every migration (see step 4). Until then, some RPC calls use `as any` with `// reason:` comments.
- **`vote_count` and `live_aggregate` visibility modes not yet implemented** — only `private` mode is functional. Scheduled for Phase 6.
- **"Download as PNG" not yet wired up** — `html-to-image` is installed but the button is pending Phase 7.
- **No rate limiting on RPCs** — `join_tier_list` and `upsert_ranking` are unthrottled. High-volume abuse is possible. Scheduled for Phase 8.
- **Build warning: `middleware.ts` deprecation** — Next.js 16 prefers `proxy.ts`. Produces a warning but does not affect functionality. Will be renamed in Phase 8.
