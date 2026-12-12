# Club Desk — Sync Sphere (PS-01)

**One Platform. Every Club. Everything Organized.**

A full-stack collaborative workspace for college club administrators, secretaries, team leads, and members to coordinate events, assign tasks, track deadlines, surface blockers, and monitor event health without relying on scattered group chats.

---

## Verified Technology Stack

| Package / Runtime | Pinned Version | Purpose |
|---|---|---|
| Node.js | `26.15.0` (Active LTS, `>=22.0.0`) | Server & build runtime |
| npm | `11.21.3` | Package manager & pinned lockfile |
| `next` | `16.5.1` | Full-stack React framework (App Router, Server Actions, Proxy) |
| `react` / `react-dom` | `19.3.1` | UI runtime |
| `typescript` | `5.9.3` | Strict static typing (`noUncheckedIndexedAccess`) |
| `tailwindcss` | `4.3.5` | CSS-first utility styling (Tailwind v4 `@theme` tokens) |
| `@tailwindcss/postcss` | `4.3.5` | PostCSS plugin for Tailwind v4 |
| `@supabase/supabase-js` | `2.120.0` | PostgreSQL, Auth, Storage client |
| `@supabase/ssr` | `0.12.7` | Cookie-based SSR authentication |
| `lucide-react` | `1.91.0` | UI icon system |
| `recharts` | `3.11.3` | Dashboard analytics charts |
| `zod` | `4.6.7` | Runtime input & AI output schema validation |
| `react-hook-form` | `7.93.0` | Form state management |
| `@hookform/resolvers` | `7.0.14` | Zod resolver integration |
| `date-fns` | `4.4.0` | Date formatting & deadline/calendar math |
| `vitest` | `5.1.2` | Automated unit, security & route tests |
| `eslint` / `eslint-config-next` | `10.17.0` / `16.5.1` | Linting & React/Next.js rules |

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Create `.env.local`** from `.env.example`:
   ```bash
   cp .env.example .env.local
   ```
3. **Configure Supabase (PostgreSQL + Auth + Storage):**
   - Create a free Supabase project at `supabase.com`.
   - In **Supabase SQL Editor**, paste and run `supabase/ALL_IN_ONE_SETUP.sql` (or run `supabase/migrations/0001_initial_schema.sql` through `0004_phase4_helpers.sql` + `supabase/seed.sql` individually in order).
   - Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to `.env.local`.
   - In **Supabase Authentication → URL Configuration**, add:
     - Site URL: `http://localhost:3000`
     - Redirect URL: `http://localhost:3000/auth/callback`
4. **Optional CLUB DESK AI Setup:**
   - Set `CLUB_DESK_AI_PROVIDER=gemini` (with `GEMINI_API_KEY`) or `CLUB_DESK_AI_PROVIDER=openai` (with `OPENAI_API_KEY`) in `.env.local`.
   - If unset, the rest of Club Desk runs normally and `/ai` displays a setup prompt.
5. **Run Development Server & Quality Checks:**
   ```bash
   npm run dev
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```
   *(On Windows environments where Turbopack worker loopback TCP sockets are blocked with `EACCES 127.0.0.1`, use `npm run dev:webpack` and `npm run build:webpack`.)*

---

## Production Deployment Checklist (Vercel + Supabase)

1. Push this repository to GitHub (CI runs automatically via `.github/workflows/ci.yml`):
   ```bash
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. Import the GitHub repository in **Vercel** (`vercel.json` is preconfigured with `npm ci` and `npm run build`).
3. Configure Environment Variables in Vercel Project Settings:
   - `NEXT_PUBLIC_APP_URL` = `https://your-production-domain.vercel.app`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(Server-only)*
   - Optional AI keys: `CLUB_DESK_AI_PROVIDER`, `GEMINI_API_KEY` or `OPENAI_API_KEY`, `CLUB_DESK_AI_MODEL`
4. In **Supabase Authentication → URL Configuration**, add your production domain and `https://your-production-domain.vercel.app/auth/callback` to Redirect URLs.
5. Verify `/api/health` returns `{ "status": "ok", "environment": { "supabaseConfigured": true } }` after deployment.
