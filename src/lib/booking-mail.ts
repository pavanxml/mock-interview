import { createHmac, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { transaction } from './database';
import { dateLabel, homes, type Role } from './model';

const origin = 'https://rock-interviews.vercel.app';
const copy = {
  receipt: [
    'Interview request received',
    'Your interviewer will review the request. Your time is not confirmed yet.',
  ],
  request: ['New interview request', 'Review the request in your workspace to accept or decline.'],
  cancel: [
    'Interview request cancelled',
    'The student cancelled the request. This slot is available again.',
  ],
  decline: [
    'Please choose another slot',
    'The interviewer declined your request. You can select a new time in your workspace.',
  ],
  accepted: [
    'Interview request accepted',
    'Sign in to review the payment step. Your booking will be confirmed after verification.',
  ],
  scheduled: [
    'Interview confirmed',
    'Your interview is scheduled. Open your bookings to see the meeting link.',
  ],
  pay: [
    'Payment review needed',
    'A student submitted a payment reference. Check the bank credit before confirming.',
  ],
  reject: [
    'Payment details need attention',
    'The transfer could not be verified. Sign in to review your reference.',
  ],
  finish: [
    'Your feedback is ready',
    'Sign in to read your feedback, download your report and review the interview.',
  ],
  review: [
    'New interview review',
    'A student reviewed your session. Open Reviews in your workspace to read it.',
  ],
  test: [
    'Booking email test',
    'This is a delivery check from Rock Interviews. No interview has been booked.',
  ],
} as const;

type Kind = keyof typeof copy;
export type BookingEvent = {
  id: string;
  action:
    'request' | 'cancel' | 'decline' | 'accept' | 'pay' | 'verify' | 'reject' | 'finish' | 'review';
};
type Session = { starts: string; minutes: number; topic: string };

export function mailConfig() {
  const url = process.env.ROCK_MAIL_WEBAPP?.trim();
  const secret = process.env.ROCK_MAIL_SECRET?.trim();
  if (
    !url ||
    !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) ||
    !secret ||
    secret.length < 32 ||
    (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production')
  )
    return null;
  return { url, secret };
}

export function deliverable(email: string) {
  return (
    z.string().email().max(254).safeParse(email).success &&
    // This sign-in alias does not identify a verified notification mailbox.
    email.toLowerCase() !== 'admin@gmail.com' &&
    !/(?:@|\.)(?:localhost|test|invalid|example|local|example\.(?:net|org|com))$/i.test(email)
  );
}

function escapeHTML(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function composeMail(kind: Kind, role: Role, session?: Session) {
  const [title, description] = copy[kind];
  const details = session
    ? [session.topic, dateLabel(session.starts), session.minutes + ' min'].join(' · ')
    : '';
  const tab =
    kind === 'finish'
      ? 'feedback'
      : kind === 'review'
        ? 'reviews'
        : kind === 'pay'
          ? 'payments'
          : kind === 'request'
            ? 'requests'
            : kind === 'test'
              ? 'overview'
              : 'upcoming';
  const url = origin + homes[role] + '?tab=' + tab;
  const text = ['Rock Interviews', title, details, description, 'Open your workspace', url]
    .filter(Boolean)
    .join('\n\n');
  const html = `<!doctype html><html lang="en"><body style="background:#f1f4f8;color:#122641;font:16px/1.55 Arial,sans-serif;margin:0;padding:24px 12px">
<div style="max-width:540px;background:white;border:1px solid #dde4ee;border-radius:16px;margin:auto;overflow:hidden">
<div style="background:#071e3a;padding:22px 26px;font-weight:bold;font-size:21px;color:white">Rock <span style="color:#62e3f6">Interviews</span></div>
<div style="padding:24px 26px"><h1 style="font-size:23px;line-height:1.25;margin:0 0 16px">${title}</h1>
${details ? '<p style="padding:14px;background:#f1f6ff;color:#164987;border-radius:8px">' + escapeHTML(details) + '</p>' : ''}
<p>${description}</p><a href="${url}" style="display:inline-block;color:white;background:#1755d1;font-weight:bold;text-decoration:none;border-radius:8px;padding:12px 20px;margin:8px 0 18px">Open workspace</a>
<div style="border-top:1px solid #e4e9f0;padding-top:16px;color:#56677e;font-size:13px">For your privacy, session links and personal details stay in Rock Interviews.</div></div></div></body></html>`;
  return { subject: 'Rock Interviews | ' + title, text, html };
}

export async function sendMail(to: string, message: ReturnType<typeof composeMail>) {
  const config = mailConfig();
  if (!config || !deliverable(to)) return false;
  const id = randomUUID();
  const data = JSON.stringify({ id, time: Date.now(), to, ...message });
  const signature = createHmac('sha256', config.secret).update(data).digest('base64');
  // Both attempts share a signed delivery ID. Never retry an uncertain send with a new ID.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      let result = await fetch(config.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data, signature }),
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.timeout(8500),
      });
      if (result.status === 302 || result.status === 303) {
        const location = result.headers.get('location');
        if (!location || new URL(location).origin !== 'https://script.googleusercontent.com')
          return false;
        result = await fetch(location, {
          redirect: 'error',
          cache: 'no-store',
          signal: AbortSignal.timeout(4500),
        });
      }
      if (result.ok) {
        const reply = await result.json();
        if (reply.ok === true && reply.id === id) return true;
        if (reply.retry !== true) return false;
      } else if (result.status !== 429 && result.status < 500) return false;
    } catch {
      // Never put recipient addresses, message content or credentials into server logs.
    }
    if (!attempt) await new Promise((resolve) => setTimeout(resolve, 800));
  }
  return false;
}

// Run only after the authenticated booking transaction commits. Determine addresses from
// the database, never from the booking request or a client-supplied recipient list.
export async function sendBookingMail({ id, action }: BookingEvent) {
  if (!mailConfig()) return;
  const row = await transaction(
    async (db) =>
      (
        await db.query(
          `SELECT b.topic,b.minutes,b.starts,b.amount,b.state,
       s.email AS student,i.email AS interviewer,
       (SELECT email FROM rock_users WHERE role='admin' AND status='active') AS admin
     FROM rock_bookings b JOIN rock_users s ON s.id=b.student JOIN rock_users i ON i.id=b.interviewer
     WHERE b.id=$1 AND NOT s.demo AND NOT i.demo AND s.status='active' AND i.status='active'`,
          [id]
        )
      ).rows[0]
  );
  if (!row) return;
  const targets: Record<BookingEvent['action'], [Role, Kind][]> = {
    request: [
      ['student', 'receipt'],
      ['interviewer', 'request'],
    ],
    accept: [['student', row.amount ? 'accepted' : 'scheduled']],
    cancel: [['interviewer', 'cancel']],
    decline: [['student', 'decline']],
    pay: [['admin', 'pay']],
    reject: [['student', 'reject']],
    verify: [
      ['student', 'scheduled'],
      ['interviewer', 'scheduled'],
    ],
    finish: [['student', 'finish']],
    review: [['interviewer', 'review']],
  };
  await Promise.all(
    targets[action].map(async ([role, kind]) => {
      const email = row[role];
      if (!email || !deliverable(email)) return;
      if (!(await sendMail(email, composeMail(kind, role, row))))
        console.error('Rock Interviews mail delivery failed', kind);
    })
  );
}
