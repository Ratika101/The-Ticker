# Local startup

## Set up Supabase locally

The shared game mode uses a local Supabase stack backed by Docker.

1. Install and start Docker Desktop. Wait until Docker reports that it is
   running.
2. From the project root, start the local Supabase services:

   ```powershell
   npx supabase start
   ```

3. Apply any migrations that have not yet been applied:

   ```powershell
   npx supabase migration up
   ```

   The initial game tables are defined in
   [the initial schema migration](../supabase/migrations/20261213001217_initial_schema.sql).
   Avoid `npx supabase db reset` unless you intend to erase local database data.

4. Run `npx supabase status`, then copy the root `.env.example` to `.env.local`:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   Set `SUPABASE_SERVICE_ROLE_KEY` to the Supabase **Secret** key shown by
   `npx supabase status`, and choose an `ADMIN_PASSWORD`. Keep `.env.local` private; do not commit it or add a
   `NEXT_PUBLIC_` prefix to `SUPABASE_SERVICE_ROLE_KEY`.

## Set up the frontend locally

From the project root, install the dependencies and start the Next.js frontend:

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If you added or changed
`.env.local` while Next.js was running, stop and restart `npm run dev` so it
reloads the environment variables.

To confirm the frontend is connected to local Supabase, open
[http://localhost:3000/api/state](http://localhost:3000/api/state). A response
containing `"mode":"supabase"` indicates that game state loaded from Supabase.
Local Supabase Studio is at [http://127.0.0.1:54323](http://127.0.0.1:54323).

Stop the local Supabase services with:

```powershell
npx supabase stop
```
