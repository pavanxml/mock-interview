import { Pool, type PoolClient } from 'pg';
export type DB = PoolClient;
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message);
  }
}
export function ensure(ok: unknown, message: string, status = 400): asserts ok {
  if (!ok) throw new Problem(message, status);
}
let pool: Pool;
let initialized: Promise<void> | undefined;
// Each cold instance waits for the same idempotent, transaction-locked bootstrap.
async function initialize() {
  const db = await pool.connect();
  try {
    await db.query(`BEGIN;
 SELECT pg_advisory_xact_lock(42601879);
 CREATE TABLE IF NOT EXISTS rock_users(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), role text NOT NULL CHECK(role IN ('student','interviewer','admin')),
 email text NOT NULL, password text NOT NULL,name text NOT NULL, phone text NOT NULL DEFAULT '',org text NOT NULL DEFAULT '',
 designation text NOT NULL DEFAULT '',experience text NOT NULL DEFAULT '', linkedin text NOT NULL DEFAULT '',bio text NOT NULL DEFAULT '',year text NOT NULL DEFAULT '',
 topics text[] NOT NULL DEFAULT '{}',days int[] NOT NULL DEFAULT '{}',hours int[] NOT NULL DEFAULT '{}',
 status text NOT NULL CHECK(status IN ('active','pending','rejected')), created timestamptz NOT NULL DEFAULT now(), UNIQUE(email,role));
 CREATE UNIQUE INDEX IF NOT EXISTS rock_first_admin ON rock_users(role) WHERE role='admin';
 DO $$ BEGIN
   IF NOT EXISTS (SELECT FROM pg_attribute WHERE attrelid='rock_users'::regclass AND attname='demo' AND NOT attisdropped) THEN
     ALTER TABLE rock_users ADD COLUMN demo boolean NOT NULL DEFAULT false;
   END IF;
 END $$;
 CREATE TABLE IF NOT EXISTS rock_recovery(account uuid PRIMARY KEY REFERENCES rock_users(id) ON DELETE CASCADE,digest text NOT NULL);
 CREATE TABLE IF NOT EXISTS rock_resumes(owner uuid PRIMARY KEY REFERENCES rock_users(id),pdf bytea NOT NULL);
 CREATE TABLE IF NOT EXISTS rock_resume_drafts(owner uuid PRIMARY KEY REFERENCES rock_users(id) ON DELETE CASCADE, draft jsonb NOT NULL, revision int NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS rock_sessions(digest text PRIMARY KEY, account uuid NOT NULL REFERENCES rock_users(id), expires timestamptz NOT NULL);
 CREATE INDEX IF NOT EXISTS rock_sessions_expiry ON rock_sessions(expires);
 CREATE TABLE IF NOT EXISTS rock_limits(key text PRIMARY KEY,n int NOT NULL,expires timestamptz NOT NULL);
 CREATE TABLE IF NOT EXISTS rock_settings(id int PRIMARY KEY,enabled boolean NOT NULL DEFAULT false,upi text NOT NULL DEFAULT '',payee text NOT NULL DEFAULT '',price int NOT NULL DEFAULT 50);
 INSERT INTO rock_settings(id) VALUES(1) ON CONFLICT DO NOTHING;
 CREATE TABLE IF NOT EXISTS rock_bookings(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),student uuid NOT NULL REFERENCES rock_users(id),
 interviewer uuid NOT NULL REFERENCES rock_users(id),topic text NOT NULL,starts timestamptz NOT NULL,minutes int NOT NULL,
 amount int NOT NULL, upi text NOT NULL,payee text NOT NULL,reference text NOT NULL DEFAULT '',paid boolean NOT NULL DEFAULT false,
 state text NOT NULL DEFAULT 'requested' CHECK(state IN ('requested','accepted','checking','scheduled','completed','declined','cancelled','expired')),
 meeting text NOT NULL DEFAULT '',feedback text NOT NULL DEFAULT '',score int,rating int,review text NOT NULL DEFAULT '',created timestamptz NOT NULL DEFAULT now());
 CREATE UNIQUE INDEX IF NOT EXISTS rock_mentor_time ON rock_bookings(interviewer,starts) WHERE state NOT IN ('cancelled','declined','expired');
 CREATE UNIQUE INDEX IF NOT EXISTS rock_student_time ON rock_bookings(student,starts) WHERE state NOT IN ('cancelled','declined','expired');
 CREATE UNIQUE INDEX IF NOT EXISTS rock_reference ON rock_bookings(reference) WHERE reference<>'';
 CREATE TABLE IF NOT EXISTS rock_notices(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),account uuid NOT NULL REFERENCES rock_users(id),body text NOT NULL,seen boolean NOT NULL DEFAULT false,created timestamptz NOT NULL DEFAULT now());
 CREATE INDEX IF NOT EXISTS rock_recipient ON rock_notices(account,created DESC);
 CREATE TABLE IF NOT EXISTS rock_audit(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),body text NOT NULL,created timestamptz NOT NULL DEFAULT now());
 COMMIT;`);
  } catch (e) {
    await db.query('ROLLBACK');
    throw e;
  } finally {
    db.release();
  }
}
async function readyPool() {
  const url = process.env.DATABASE_URL;
  ensure(url, 'The database is not connected yet. Please try again later.', 503);
  pool ??= new Pool({
    connectionString: url,
    max: 4,
    idleTimeoutMillis: 8000,
    connectionTimeoutMillis: 12000,
    statement_timeout: 12000,
  });
  initialized ??= initialize().catch((e) => {
    initialized = undefined;
    throw e;
  });
  await initialized;
  return pool;
}

export async function revokeSession(digest: string) {
  const ready = await readyPool();
  await ready.query('DELETE FROM rock_sessions WHERE digest=$1', [digest]);
}

export async function transaction<T>(work: (db: DB) => Promise<T>): Promise<T> {
  const ready = await readyPool();
  const db = await ready.connect();
  try {
    await db.query('BEGIN');
    const result = await work(db);
    await db.query('COMMIT');
    return result;
  } catch (e) {
    await db.query('ROLLBACK');
    throw e;
  } finally {
    db.release();
  }
}
export async function notice(db: DB, account: string | null, body: string) {
  if (account)
    await db.query('INSERT INTO rock_notices(account,body) VALUES($1,$2)', [account, body]);
  else
    await db.query(
      "INSERT INTO rock_notices(account,body) SELECT id,$1 FROM rock_users WHERE role='admin'",
      [body]
    );
}
export async function audit(db: DB, body: string) {
  await db.query('INSERT INTO rock_audit(body) VALUES($1)', [body]);
}
