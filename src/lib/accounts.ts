import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { audit, type DB, ensure, notice } from './database';
import { type Person, hours, topics } from './model';
import { encodePassword, hash, verify } from './session';
export const plain = z.string().trim().min(2).max(100);
const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  role: z.enum(['admin', 'student', 'interviewer']),
  password: z.string().min(1).max(160),
});
// These are sign-in aliases only. Neither changes the administrator's stored address.
// Registration still requires an email. Both login and reset still verify their secrets.
const signInCredentials = credentials.extend({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.union([z.literal('admin'), z.string().email().max(254)])),
});
const identityMatch =
  "role=$2 AND (email=$1 OR ($2='admin' AND $1 IN ('admin','admin@gmail.com')))";
const strong = z.string().min(10, 'Choose at least 10 characters.').max(160);
const social = z
  .string()
  .trim()
  .max(250)
  .url()
  .refine(
    (v) => /^https:\/\/(www\.)?linkedin\.com\/in\/[a-zA-Z0-9%_-]+\/?$/.test(v),
    'Use a LinkedIn profile URL starting with https://www.linkedin.com/in/'
  );
const available = z.object({
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  hours: z
    .array(z.number().refine((h) => hours.includes(h)))
    .min(1)
    .max(hours.length),
});
const details = z.object({
  name: plain,
  org: plain,
  phone: z
    .string()
    .trim()
    .regex(/^\+?\d{10,15}$/, 'Enter 10 to 15 digits for your phone number.'),
});
const mentor = available.extend({
  topics: z
    .array(z.string().refine((t) => topics.includes(t)))
    .min(1)
    .max(topics.length),
  designation: plain,
  experience: plain,
  linkedin: social,
  bio: z.string().trim().min(20).max(1200),
});
const year = z.string().regex(/^(19|20)\d{2}$/, 'Choose a graduation year.');
export async function saveResume(db: DB, id: string, value: unknown) {
  const raw = z.string().max(2800000).parse(value);
  const pdf = Buffer.from(raw, 'base64');
  ensure(
    pdf.length <= 2097152 &&
      pdf.subarray(0, 5).toString() === '%PDF-' &&
      pdf.subarray(-1024).includes('%%EOF'),
    'Select a PDF résumé up to 2 MB.'
  );
  await db.query(
    'INSERT INTO rock_resumes VALUES($1,$2) ON CONFLICT(owner) DO UPDATE SET pdf=excluded.pdf',
    [id, pdf]
  );
}
export async function saveDraft(db: DB, owner: string, raw: unknown) {
  const line = z.string().max(500);
  const section = z.string().max(8000);
  const { draft, revision, resume } = z
    .object({
      draft: z
        .object({
          template: z.enum(['classic', 'modern', 'compact']),
          name: line,
          contact: line,
          title: line,
          summary: section,
          skills: section,
          experience: section,
          projects: section,
          education: section,
          certifications: section,
          additional: section,
        })
        .strict(),
      revision: z.number().int().nonnegative(),
      resume: z.string().optional(),
    })
    .parse(raw);
  ensure(
    !JSON.stringify(draft).includes('\\u0000'),
    'Remove unsupported characters from your draft.'
  );
  const result =
    revision === 0
      ? await db.query(
          'INSERT INTO rock_resume_drafts(owner, draft) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING revision',
          [owner, draft]
        )
      : await db.query(
          'UPDATE rock_resume_drafts SET draft=$2, revision=revision+1 WHERE owner=$1 AND revision=$3 RETURNING revision',
          [owner, draft, revision]
        );
  ensure(
    result.rowCount,
    'This résumé changed in another tab. Copy your edits and reload before saving.',
    409
  );
  if (resume !== undefined) await saveResume(db, owner, resume);
  return { revision: result.rows[0].revision };
}
export async function register(db: DB, raw: unknown, demo = false) {
  const { email, role, password } = credentials.extend({ password: strong }).parse(raw);
  const input = z
    .object({ name: plain, setup: z.string().max(150).optional(), resume: z.string().optional() })
    .parse(raw);
  if (role === 'admin') {
    ensure(
      input.setup && hash(input.setup) === process.env.ROCK_SETUP_HASH,
      'Admin setup is unavailable or the code is invalid.',
      403
    );
    ensure(
      !(await db.query("SELECT 1 FROM rock_users WHERE role='admin'")).rowCount,
      'The administrator has already been set up.',
      409
    );
  }
  const common = role === 'admin' ? null : details.parse(raw);
  const info = role === 'interviewer' ? mentor.parse(raw) : null;
  const grad = role === 'student' ? z.object({ year }).parse(raw).year : '';
  const result = await db.query(
    `INSERT INTO rock_users(role,email,password,name,status,phone,org,year,designation,experience,linkedin,bio,topics,days,hours,demo)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id`,
    [
      role,
      email,
      await encodePassword(password),
      input.name,
      info ? 'pending' : 'active',
      common?.phone || '',
      common?.org || '',
      grad,
      info?.designation || '',
      info?.experience || '',
      info?.linkedin || '',
      info?.bio || '',
      info?.topics || [],
      info?.days || [],
      info?.hours || [],
      demo,
    ]
  );
  if (role !== 'admin') await saveResume(db, result.rows[0].id, input.resume);
  if (info) await notice(db, null, input.name + ' applied to be an interviewer.');
  if (role === 'admin') await audit(db, 'Initial administrator registered');
  return newRecoveryCode(db, result.rows[0].id);
}

// Store only the digest. Issuing a replacement invalidates the previous code.
export async function newRecoveryCode(db: DB, id: string) {
  const raw = randomBytes(16).toString('hex');
  await db.query(
    'INSERT INTO rock_recovery(account,digest) VALUES($1,$2) ON CONFLICT(account) DO UPDATE SET digest=excluded.digest',
    [id, hash(raw)]
  );
  return raw.match(/.{4}/g)!.join('-');
}

export async function resetPassword(db: DB, raw: unknown) {
  const data = signInCredentials
    .extend({ password: strong, code: z.string().trim().min(1).max(80) })
    .parse(raw);
  const code = data.code.toLowerCase().replace(/[-\s]/g, '');
  const user = (
    await db.query(`SELECT id FROM rock_users WHERE ${identityMatch} FOR UPDATE`, [
      data.email,
      data.role,
    ])
  ).rows[0];
  const redeemed =
    user &&
    (await db.query('DELETE FROM rock_recovery WHERE account=$1 AND digest=$2', [
      user.id,
      hash(code),
    ]));
  ensure(redeemed?.rowCount === 1, 'Check the account type, email and recovery code.', 400);
  await db.query('UPDATE rock_users SET password=$1 WHERE id=$2', [
    await encodePassword(data.password),
    user.id,
  ]);
  await db.query('DELETE FROM rock_sessions WHERE account=$1', [user.id]);
  await notice(db, user.id, 'Your password was reset. All sessions were signed out.');
  return newRecoveryCode(db, user.id);
}
export async function login(db: DB, raw: unknown) {
  const { email, role, password } = signInCredentials.parse(raw);
  const person = (
    await db.query(`SELECT id,status,password FROM rock_users WHERE ${identityMatch} FOR SHARE`, [
      email,
      role,
    ])
  ).rows[0];
  ensure(
    await verify(password, person?.password),
    'Check your role, email address and password.',
    401
  );
  ensure(
    person.status === 'active',
    person.status === 'pending'
      ? 'Your application is awaiting admin approval.'
      : 'Your application was declined.',
    403
  );
  const token = randomBytes(32).toString('hex');
  await db.query("INSERT INTO rock_sessions VALUES($1,$2,now()+interval '12 hours')", [
    hash(token),
    person.id,
  ]);
  return token;
}
export async function account(db: DB, user: Person, op: string, raw: unknown, token: string) {
  switch (op) {
    case 'password': {
      const data = z.object({ password: strong, current: z.string().min(1).max(160) }).parse(raw);
      const old = (
        await db.query('SELECT password FROM rock_users WHERE id=$1 FOR UPDATE', [user.id])
      ).rows[0].password;
      ensure(await verify(data.current, old), 'Check your current password.');
      await db.query('UPDATE rock_users SET password=$2 WHERE id=$1', [
        user.id,
        await encodePassword(data.password),
      ]);
      await db.query('DELETE FROM rock_sessions WHERE account=$1 AND digest<>$2', [
        user.id,
        hash(token),
      ]);
      break;
    }
    case 'profile': {
      ensure(user.role !== 'admin', 'Use your administrator profile.', 403);
      const d = details.extend({ resume: z.string().optional() }).parse(raw);
      const grad = user.role === 'student' ? z.object({ year }).parse(raw).year : '';
      if (user.role === 'interviewer')
        ensure(
          d.org === user.org && d.name === user.name,
          'Verified details require admin review.'
        );
      await db.query('UPDATE rock_users SET name=$2,org=$3,phone=$4,year=$5 WHERE id=$1', [
        user.id,
        d.name,
        d.org,
        d.phone,
        grad,
      ]);
      if (d.resume) await saveResume(db, user.id, d.resume);
      break;
    }
    case 'availability': {
      ensure(user.role === 'interviewer', 'Only interviewers can update availability.', 403);
      const a = available.parse(raw);
      await db.query('UPDATE rock_users SET days=$2,hours=$3 WHERE id=$1', [
        user.id,
        a.days,
        a.hours,
      ]);
      break;
    }
    case 'application': {
      ensure(user.role === 'admin', 'Admin approval required.', 403);
      const a = z
        .object({ id: z.string().uuid(), status: z.enum(['active', 'rejected']) })
        .parse(raw);
      const result = await db.query(
        "UPDATE rock_users SET status=$2 WHERE id=$1 AND role='interviewer' AND status='pending' RETURNING name",
        [a.id, a.status]
      );
      ensure(result.rowCount, 'This application was already reviewed.', 409);
      await audit(
        db,
        result.rows[0].name + ' • application ' + (a.status === 'active' ? 'approved' : 'declined')
      );
      break;
    }
    case 'settings': {
      ensure(user.role === 'admin', 'Admin access required.', 403);
      const a = z
        .object({
          enabled: z.boolean(),
          upi: z.string().trim().max(100),
          payee: z.string().trim().max(80),
          price: z.number().int().min(1).max(10000),
          current: z.string().min(1).max(160),
        })
        .parse(raw);
      const old = (await db.query('SELECT password FROM rock_users WHERE id=$1', [user.id])).rows[0]
        .password;
      ensure(await verify(a.current, old), 'Check your current password.');
      if (a.enabled)
        ensure(
          /^[a-zA-Z0-9._-]{2,80}@[a-zA-Z0-9]{2,18}$/.test(a.upi) && a.payee.length > 1,
          'Enter a valid UPI ID and payee name.'
        );
      await db.query('UPDATE rock_settings SET enabled=$1,upi=$2,payee=$3,price=$4 WHERE id=1', [
        a.enabled,
        a.upi,
        a.payee,
        a.price,
      ]);
      await audit(
        db,
        a.enabled
          ? 'Direct UPI enabled at ₹' + a.price + ' per 10 minutes'
          : 'Free bookings enabled'
      );
      break;
    }
    case 'notifications': {
      const a = z
        .object({ id: z.string().uuid().optional(), remove: z.boolean().optional() })
        .parse(raw);
      if (a.remove && a.id)
        await db.query('DELETE FROM rock_notices WHERE account=$1 AND id=$2', [user.id, a.id]);
      else
        await db.query(
          'UPDATE rock_notices SET seen=true WHERE account=$1 AND ($2::uuid IS NULL OR id=$2)',
          [user.id, a.id || null]
        );
      break;
    }
    default:
      ensure(false, 'Unknown action.', 404);
  }
}
