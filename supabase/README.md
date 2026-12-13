# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Local database

The initial database schema is in `migrations/20261213001217_initial_schema.sql`.
With the local Supabase services running, apply pending migrations with:

```powershell
npx supabase migration up
```

`npx supabase db reset` recreates the local database and reapplies all migrations,
but deletes its existing data.

## Reverting changes

Migrations are forward-only; there is no automatic down migration. To undo an
already-applied change, create a new migration containing the inverse SQL rather
than editing an applied migration.
