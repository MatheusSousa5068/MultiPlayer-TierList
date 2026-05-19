# Tierlist Multiplayer

A multiplayer tier list app. An admin creates a tier list, shares a public link, anonymous participants rank items by drag-and-drop, and results aggregate when the voting window closes.

## Stack

- Next.js 14+ (App Router, TypeScript)
- Tailwind CSS + shadcn/ui
- Supabase (Postgres, Auth, Storage, Realtime)
- @dnd-kit (drag and drop, touch-compatible)
- Vercel (hosting)

## Setup

### 1. Clone and install

```bash
git clone <repo-url>
cd tierlist-multiplayer
pnpm install
```

### 2. Configure environment variables

```bash
cp .env.local.example .env.local
```

Fill in the three values from your Supabase project's **Settings → API** page:

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `anon` / `public` key |
| `SUPABASE_SERVICE_ROLE_KEY` | `service_role` key (keep secret) |

### 3. Run migrations

With the Supabase CLI linked to your project:

```bash
supabase db push
```

Or apply each file in `supabase/migrations/` in order via the SQL editor.

### 4. Generate database types

```bash
supabase gen types typescript --project-id <project-id> > lib/supabase/database.types.ts
```

Re-run this after every migration.

### 5. Start dev server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy

Push to a Vercel project linked to this repo. Add the three env vars in **Vercel → Project → Settings → Environment Variables**.
