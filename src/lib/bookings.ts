import { z } from 'zod';
import { type DB, audit, ensure, notice } from './database';
import { dates, durations, slotKey, type Booking, type Person } from './model';

export async function book(db: DB, user: Person, raw: unknown) {
  ensure(user.role === 'student', 'Only students can request an interview.', 403);
  const a = z
    .object({
      topic: z.string().max(60),
      id: z.string().uuid(),
      date: z.string(),
      hour: z.number().int(),
      minutes: z.number().int(),
      amount: z.number().int(),
    })
    .parse(raw);
  const mentor = (
    await db.query<Person>(
      "SELECT * FROM rock_users WHERE id=$1 AND role='interviewer' AND status='active' AND demo=$2 FOR SHARE",
      [a.id, user.demo]
    )
  ).rows[0];
  ensure(
    mentor && mentor.email !== user.email && mentor.topics.includes(a.topic),
    'Choose an available interviewer for this topic.'
  );
  ensure(
    dates().includes(a.date) &&
      mentor.days.includes(new Date(a.date).getUTCDay()) &&
      mentor.hours.includes(a.hour) &&
      durations.includes(a.minutes),
    'Please choose a current time slot.'
  );
  const starts = slotKey(a.date, a.hour);
  ensure(Date.parse(starts) > Date.now() + 3600000, 'Choose a time more than an hour from now.');
  const plan = (await db.query('SELECT * FROM rock_settings WHERE id=1 FOR SHARE')).rows[0];
  const amount = plan.enabled && !user.demo ? (plan.price * a.minutes) / 10 : 0;
  ensure(a.amount === amount, 'The price changed. Refresh and review the new total.', 409);
  const created = await db.query<{ id: string }>(
    `INSERT INTO rock_bookings(student,interviewer,topic,starts,minutes,amount,upi,payee) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [
      user.id,
      a.id,
      a.topic,
      starts,
      a.minutes,
      amount,
      amount ? plan.upi : '',
      amount ? plan.payee : '',
    ]
  );
  await notice(db, a.id, user.name + ' requested a ' + a.topic + ' interview.');
  return { id: created.rows[0].id, action: 'request' as const };
}
function safeMeeting(value: string) {
  try {
    const u = new URL(value);
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      u.pathname !== '/' &&
      ['meet.google.com', 'zoom.us', 'teams.microsoft.com', 'teams.live.com'].some(
        (h) => u.hostname === h || u.hostname.endsWith('.' + h)
      )
    );
  } catch {
    return false;
  }
}
export async function updateBooking(db: DB, user: Person, raw: unknown) {
  const a = z
    .object({
      id: z.string().uuid(),
      action: z.enum([
        'cancel',
        'accept',
        'decline',
        'pay',
        'verify',
        'reject',
        'finish',
        'review',
      ]),
    })
    .parse(raw);
  const b = (await db.query<Booking>('SELECT * FROM rock_bookings WHERE id=$1 FOR UPDATE', [a.id]))
    .rows[0];
  ensure(b, 'Booking unavailable.', 404);
  const student = user.id === b.student,
    mentor = user.id === b.interviewer,
    admin = user.role === 'admin';
  ensure(student || mentor || admin, 'Access denied.', 403);
  const future = new Date(b.starts).getTime() > Date.now();
  const guard = (ok: boolean) =>
    ensure(ok, 'This booking cannot be changed. Refresh and try again.', 409);
  const set = async (state: string) =>
    db.query('UPDATE rock_bookings SET state=$2 WHERE id=$1', [b.id, state]);
  const tell = async (id: string | null, body: string) => notice(db, id, b.topic + ' • ' + body);
  switch (a.action) {
    case 'cancel':
      guard(student && ['requested', 'accepted'].includes(b.state) && future);
      await set('cancelled');
      await tell(b.interviewer, 'The student cancelled the request.');
      break;
    case 'decline':
      guard(mentor && b.state === 'requested' && future);
      await set('declined');
      await tell(b.student, 'The interviewer declined your request. Choose another time.');
      break;
    case 'accept': {
      guard(mentor && b.state === 'requested' && future);
      const { meeting } = z
        .object({
          meeting: z
            .string()
            .trim()
            .max(1000)
            .refine(safeMeeting, 'Use an HTTPS Google Meet, Teams or Zoom meeting link.'),
        })
        .parse(raw);
      await db.query('UPDATE rock_bookings SET meeting=$2,state=$3 WHERE id=$1', [
        b.id,
        meeting,
        b.amount ? 'accepted' : 'scheduled',
      ]);
      await tell(
        b.student,
        b.amount
          ? 'Request accepted. Complete your UPI transfer.'
          : 'Your interview is scheduled. The meeting link is ready.'
      );
      break;
    }
    case 'pay': {
      guard(student && b.state === 'accepted' && b.amount > 0 && future);
      const { reference } = z
        .object({
          reference: z
            .string()
            .trim()
            .regex(/^\d{12}$/, 'Enter the 12-digit UPI reference.'),
        })
        .parse(raw);
      await db.query("UPDATE rock_bookings SET reference=$2,state='checking' WHERE id=$1", [
        b.id,
        reference,
      ]);
      await tell(null, 'Check the payment in your bank account before confirming.');
      break;
    }
    case 'reject':
    case 'verify': {
      guard(admin && b.state === 'checking' && !!b.reference);
      const ok = a.action === 'verify';
      await db.query(
        "UPDATE rock_bookings SET paid=$2,state=$3,reference=CASE WHEN $2 THEN reference ELSE '' END WHERE id=$1",
        [b.id, ok, ok ? 'scheduled' : future ? 'accepted' : 'expired']
      );
      await audit(db, (ok ? 'Verified' : 'Declined') + ' payment for ' + b.id);
      await tell(
        b.student,
        ok
          ? 'Payment verified. Your meeting link is ready.'
          : 'Payment could not be verified. Check your reference before trying again.'
      );
      if (ok) await tell(b.interviewer, 'Payment verified. The interview is confirmed.');
      break;
    }
    case 'finish': {
      guard(
        mentor &&
          b.state === 'scheduled' &&
          Date.now() >= new Date(b.starts).getTime() + b.minutes * 60000
      );
      const form = z
        .object({
          feedback: z.string().trim().min(20).max(5000),
          score: z.number().int().min(1).max(10),
        })
        .parse(raw);
      await db.query(
        "UPDATE rock_bookings SET score=$2,feedback=$3,state='completed' WHERE id=$1",
        [b.id, form.score, form.feedback]
      );
      await tell(b.student, 'Feedback is ready. You can now leave a review.');
      break;
    }
    case 'review': {
      guard(student && b.state === 'completed' && !b.rating);
      const form = z
        .object({
          rating: z.number().int().min(1).max(5),
          review: z.string().trim().min(2).max(1500),
        })
        .parse(raw);
      await db.query('UPDATE rock_bookings SET rating=$2,review=$3 WHERE id=$1', [
        b.id,
        form.rating,
        form.review,
      ]);
      await tell(b.interviewer, 'You received a review.');
      break;
    }
  }
  return a;
}
export async function summary(db: DB, user: Person) {
  const admin = user.role === 'admin';
  await db.query(
    "UPDATE rock_bookings SET state='expired' WHERE starts<=now() AND state IN ('requested','accepted')"
  );
  const bookings = (
    await db.query(
      `SELECT b.id,b.student,b.interviewer,s.name candidate,i.name mentor,b.topic,b.starts,b.minutes,b.state,b.amount,b.paid,b.score,b.feedback,b.review,b.rating,
 CASE WHEN $2 OR b.student=$1 THEN b.reference ELSE '' END reference,
 CASE WHEN $2 OR b.student=$1 THEN b.upi ELSE '' END upi, CASE WHEN $2 OR b.student=$1 THEN b.payee ELSE '' END payee,
 CASE WHEN b.interviewer=$1 OR b.state IN ('scheduled','completed') THEN b.meeting ELSE '' END meeting,
 EXISTS(SELECT 1 FROM rock_resumes WHERE owner=b.student) resume
 FROM rock_bookings b JOIN rock_users s ON s.id=b.student JOIN rock_users i ON i.id=b.interviewer
 WHERE $2 OR b.student=$1 OR b.interviewer=$1 ORDER BY b.created DESC`,
      [user.id, admin]
    )
  ).rows;
  const people = admin
    ? (
        await db.query(
          `SELECT id,name,email,org,year,designation,experience,linkedin,bio,role,demo,status,topics,days,hours,EXISTS(SELECT 1 FROM rock_resumes WHERE owner=u.id) resume FROM rock_users u WHERE role<>'admin' ORDER BY created DESC`
        )
      ).rows
    : user.role === 'student'
      ? (
          await db.query(
            `SELECT id,name,org,designation,experience,bio,topics,days,hours FROM rock_users WHERE role='interviewer' AND status='active' AND email<>$1 AND demo=$2 ORDER BY name`,
            [user.email, user.demo]
          )
        ).rows
      : [];
  const slots: Record<string, string[]> = {};
  if (user.role === 'student') {
    const taken = await db.query(
      "SELECT interviewer,starts,student=$1 mine FROM rock_bookings WHERE starts>now() AND state NOT IN ('declined','cancelled','expired') AND interviewer=ANY($2::uuid[])",
      [user.id, people.map((person) => person.id)]
    );
    for (const row of taken.rows) {
      (slots[row.interviewer] ??= []).push(row.starts.toISOString());
      if (row.mine) (slots.mine ??= []).push(row.starts.toISOString());
    }
  }
  const plan = (await db.query('SELECT enabled,price,upi,payee FROM rock_settings WHERE id=1'))
    .rows[0];
  if (user.demo) plan.enabled = false;
  if (!admin) {
    plan.upi = '';
    plan.payee = '';
  }
  const notices = (
    await db.query(
      'SELECT id,body,seen,created FROM rock_notices WHERE account=$1 ORDER BY created DESC LIMIT 100',
      [user.id]
    )
  ).rows;
  const entries = admin
    ? (await db.query('SELECT body,created FROM rock_audit ORDER BY created DESC LIMIT 100')).rows
    : [];
  return { user, people, slots, plan, bookings, notices, audit: entries };
}
