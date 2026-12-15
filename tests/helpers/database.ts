import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const MIGRATIONS = 'supabase/migrations'

// The parts of Supabase that the migrations use. Like older Supabase projects,
// it gives the API roles full access to every new table and function, so a
// migration that forgets to take access away makes a test fail.
const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role supabase_auth_admin nologin;

  create schema auth;
  -- The columns of Supabase's own table that the sample data script writes.
  -- The text columns have no default here, so a script that leaves one out
  -- leaves it null, which breaks the real Users page and login.
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    instance_id uuid,
    aud text,
    role text,
    email text unique,
    encrypted_password text,
    email_confirmed_at timestamptz,
    confirmation_token text,
    recovery_token text,
    email_change_token_new text,
    email_change text,
    email_change_token_current text,
    phone text unique,
    phone_change text,
    phone_change_token text,
    reauthentication_token text,
    raw_app_meta_data jsonb,
    raw_user_meta_data jsonb,
    is_sso_user boolean not null default false,
    is_anonymous boolean not null default false,
    created_at timestamptz,
    updated_at timestamptz
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;

  -- The parts of Supabase Storage that the migrations use. Like Supabase, row
  -- level security is on and the API roles have full access to the files, so
  -- only the policies decide.
  create schema storage;
  create table storage.buckets (
    id text primary key,
    name text not null unique,
    public boolean default false,
    file_size_limit bigint,
    allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text,
    owner uuid,
    created_at timestamptz default now(),
    unique (bucket_id, name)
  );
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language plpgsql immutable as $$
  declare
    parts text[];
  begin
    parts := string_to_array(name, '/');
    return parts[1:array_length(parts, 1) - 1];
  end
  $$;
  grant usage on schema storage to anon, authenticated;
  grant all on storage.buckets, storage.objects to anon, authenticated;

  grant usage on schema auth to anon, authenticated, supabase_auth_admin;
  grant all on auth.users to supabase_auth_admin;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public
    grant all on tables to anon, authenticated;
  alter default privileges in schema public
    grant all on functions to anon, authenticated;
`

type Row = Record<string, unknown>

/** Runs one statement and returns its rows. */
export type Query = (sql: string, params?: unknown[]) => Promise<Row[]>

export interface TestDatabase {
  /** Dashboard-level access, like the SQL editor. */
  admin: Query
  /** An API request without a login. */
  visitor: Query
  /** API requests from a logged-in user. */
  as: (userId: string) => Query
  /** Signs a user up the way Supabase Auth does, and returns their id. */
  signUp: (metadata?: Row | null) => Promise<string>
  /** Runs a whole SQL file as the SQL editor does. */
  runFile: (path: string) => Promise<void>
  /** Applies the migrations that have not run yet, optionally stopping before one. */
  migrate: (options?: { before?: string }) => Promise<void>
  close: () => Promise<void>
}

/** An empty in-memory Supabase-like database. Call migrate() to build it. */
export async function createDatabase(): Promise<TestDatabase> {
  const db = await PGlite.create()
  await db.exec(SUPABASE)
  const pending = readdirSync(MIGRATIONS).sort()

  const queryAs =
    (role: string, userId = ''): Query =>
    (sql, params) =>
      db.transaction(async (tx) => {
        await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId])
        await tx.exec(`set local role ${role}`)
        return (await tx.query<Row>(sql, params)).rows
      })

  return {
    admin: async (sql, params) => (await db.query<Row>(sql, params)).rows,
    visitor: queryAs('anon'),
    as: (userId) => queryAs('authenticated', userId),
    signUp: async (metadata = null) => {
      const [user] = await queryAs('supabase_auth_admin')(
        'insert into auth.users (raw_user_meta_data) values ($1) returning id',
        [metadata],
      )
      return String(user.id)
    },
    runFile: async (path) => {
      try {
        await db.exec(readFileSync(path, 'utf8'))
      } finally {
        // A failed statement leaves its transaction open, as in the SQL
        // editor, until it is rolled back. Outside one, this only warns.
        await db.exec('rollback')
      }
    },
    migrate: async ({ before } = {}) => {
      if (before && !pending.includes(before)) throw new Error(`No pending migration ${before}`)
      while (pending.length > 0 && pending[0] !== before) {
        await db.exec(readFileSync(`${MIGRATIONS}/${pending[0]}`, 'utf8'))
        pending.shift()
      }
    },
    close: () => db.close(),
  }
}
