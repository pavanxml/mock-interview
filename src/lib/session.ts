import { summary } from './bookings';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { type DB, ensure, transaction } from './database';
import { type Role, homes, type Person, type Summary } from './model';
export const cookieName = 'rock_session';
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const derive = promisify(scrypt);
export async function encodePassword(password: string, salt = randomBytes(16).toString('hex')) {
  const derived = (await derive(password, salt, 64)) as Buffer;
  return salt + '.' + derived.toString('hex');
}
export async function verify(password: string, stored?: string) {
  const result = await encodePassword(password, stored?.split('.')[0]);
  return (
    !!stored &&
    stored.length === result.length &&
    timingSafeEqual(Buffer.from(stored), Buffer.from(result))
  );
}
export async function current(db: DB, token: string) {
  if (!token) return null;
  return (
    (
      await db.query<Person>(
        `SELECT u.id,u.name,u.email,u.role,u.demo,u.status,u.phone,u.org,u.year,u.designation,u.experience,u.linkedin,u.bio,u.topics,u.days,u.hours,
 EXISTS(SELECT 1 FROM rock_resumes WHERE owner=u.id) resume FROM rock_sessions s JOIN rock_users u ON u.id=s.account WHERE digest=$1 AND expires>now() AND status='active'`,
        [hash(token)]
      )
    ).rows[0] || null
  );
}
export async function requireWorkspace(role?: Role, booking?: { topic?: string }) {
  const signIn =
    '/?role=' +
    (role || 'student') +
    (booking
      ? '&book=1' + (booking.topic ? '&topic=' + encodeURIComponent(booking.topic) : '')
      : '');
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) redirect(signIn);
  return transaction(async (db) => {
    const user = await current(db, token);
    if (!user) redirect(signIn);
    if (role && role !== user.role) redirect(homes[user.role]);
    // Serialize PostgreSQL timestamps the same way as the overview endpoint.
    return JSON.parse(JSON.stringify(await summary(db, user))) as Summary;
  });
}
// Run in a separate transaction so rejected logins still count.
export async function limit(key: string, max: number) {
  const allowed = await transaction(async (db) => {
    await db.query(
      'DELETE FROM rock_limits WHERE expires<=now();DELETE FROM rock_sessions WHERE expires<=now()'
    );
    const row = await db.query(
      "INSERT INTO rock_limits VALUES($1,1,now()+interval '10 minutes') ON CONFLICT(key) DO UPDATE SET n=rock_limits.n+1 RETURNING n",
      [hash(key)]
    );
    return row.rows[0].n <= max;
  });
  ensure(allowed, 'Too many attempts. Try again in ten minutes.', 429);
}
