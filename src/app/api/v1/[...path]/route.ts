import { after, NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { transaction, revokeSession, Problem, ensure } from '@/lib/database';
import { current, cookieName, hash, limit, verify } from '@/lib/session';
import {
  login,
  register,
  account,
  resetPassword,
  newRecoveryCode,
  saveDraft,
} from '@/lib/accounts';
import { book, updateBooking, summary } from '@/lib/bookings';
import {
  type BookingEvent,
  sendBookingMail,
  sendMail,
  composeMail,
  deliverable,
  mailConfig,
} from '@/lib/booking-mail';
export const runtime = 'nodejs';
export const preferredRegion = 'sin1';
type Context = { params: Promise<{ path: string[] }> };
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
async function handle(req: NextRequest, ctx: Context) {
  const path = (await ctx.params).path;
  const op = path.join('/');
  const token = req.cookies.get(cookieName)?.value || '';
  try {
    if (req.method === 'GET') {
      if (op === 'health') {
        await transaction((db) => db.query('SELECT 1'));
        return json({ ready: true });
      }
      return await transaction(async (db) => {
        const u = await current(db, token);
        ensure(u, 'Sign in again to continue.', 401);
        if (op === 'overview') return json(await summary(db, u));
        if (op === 'resume-draft') {
          ensure(u.role === 'student', 'Student access required.', 403);
          const row = await db.query(
            'SELECT draft, revision FROM rock_resume_drafts WHERE owner=$1',
            [u.id]
          );
          return json({ owner: u.id, ...(row.rows[0] ?? { draft: null, revision: 0 }) });
        }
        if (path[0] === 'resume' && path.length === 2) {
          const owner = z.string().uuid().parse(path[1]);
          const res = await db.query(
            `SELECT pdf FROM rock_resumes WHERE owner=$1 AND (owner=$2 OR $3 OR EXISTS (
 SELECT 1 FROM rock_bookings WHERE student=$1 AND interviewer=$2 AND state IN ('requested','accepted','checking','scheduled')))`,
            [owner, u.id, u.role === 'admin']
          );
          ensure(res.rowCount, 'Document unavailable.', 404);
          return new NextResponse(new Uint8Array(res.rows[0].pdf), {
            headers: {
              'Content-Type': 'application/pdf',
              'Content-Disposition': 'attachment; filename="resume.pdf"',
              'Cache-Control': 'private, no-store',
              'Content-Security-Policy': "default-src 'none'; sandbox",
            },
          });
        }
        throw new Problem('Unknown endpoint.', 404);
      });
    }
    const origin = req.headers.get('origin');
    ensure(
      origin &&
        origin ===
          (process.env.VERCEL ? 'https:' : req.nextUrl.protocol) + '//' + req.headers.get('host') &&
        req.headers.get('content-type')?.split(';')[0] === 'application/json',
      'Request origin or content type is invalid.',
      403
    );
    ensure(Number(req.headers.get('content-length') || 0) <= 3000000, 'File too large.', 413);
    const body = await req.json().catch(() => null);
    ensure(body && typeof body === 'object', 'Invalid request.');
    if (['login', 'register', 'password', 'settings', 'reset', 'recovery-code'].includes(op)) {
      const ip = req.headers.get('x-real-ip') || 'local';
      await limit(op + ':' + ip, op === 'register' ? 16 : 50);
      if ((op === 'login' || op === 'reset') && typeof body.email === 'string') {
        const identity =
          body.role === 'admin' ? 'admin' : 'email:' + body.email.trim().toLowerCase();
        await limit(op + ':' + identity, 10);
      }
    }
    function sessionResponse(value: string) {
      const res = json({ success: true });
      res.cookies.set(cookieName, value, {
        path: '/',
        sameSite: 'lax',
        httpOnly: true,
        secure: !!process.env.VERCEL || req.nextUrl.protocol === 'https:',
        ...(value ? (body.remember === true ? { maxAge: 43200 } : {}) : { maxAge: 0 }),
      });
      return res;
    }
    if (op === 'logout') {
      if (token) await revokeSession(hash(token));
      return sessionResponse('');
    }
    if (op === 'mail-test') {
      const operator = await transaction((db) => current(db, token));
      ensure(operator?.role === 'admin', 'Admin access required.', 403);
      const to = process.env.ROCK_MAIL_TEST_TO?.trim();
      ensure(mailConfig() && to && deliverable(to), 'Email test is not configured.', 503);
      await limit('mail-test:' + operator.id, 1);
      ensure(
        await sendMail(to, composeMail('test', 'student')),
        'Email service did not acknowledge the test.',
        502
      );
      return json({ success: true });
    }
    let mail: BookingEvent | undefined;
    const response = await transaction(async (db) => {
      if (op === 'login') {
        const value = await login(db, body);
        if (token) await db.query('DELETE FROM rock_sessions WHERE digest=$1', [hash(token)]);
        return sessionResponse(value);
      }
      if (op === 'register') {
        const demo = body.demo === true;
        if (demo) {
          const operator = await current(db, token);
          ensure(
            operator?.role === 'admin' && body.role !== 'admin',
            'Admin access required.',
            403
          );
        }
        const recoveryCode = await register(db, body, demo);
        return json({ success: true, recoveryCode }, 201);
      }
      if (op === 'reset') return json({ recoveryCode: await resetPassword(db, body) });
      const u = await current(db, token);
      ensure(u, 'Sign in again to continue.', 401);
      if (op === 'resume-draft') {
        ensure(u.role === 'student' && body.owner === u.id, 'Student access required.', 403);
        return json(await saveDraft(db, u.id, body));
      }
      if (op === 'recovery-code') {
        const password = z.string().min(1).max(160).parse(body.current);
        const row = (
          await db.query('SELECT password FROM rock_users WHERE id=$1 FOR UPDATE', [u.id])
        ).rows[0];
        ensure(await verify(password, row.password), 'Check your current password.');
        return json({ recoveryCode: await newRecoveryCode(db, u.id) });
      }
      if (op === 'book') mail = await book(db, u, body);
      else if (op === 'booking') mail = await updateBooking(db, u, body);
      else await account(db, u, op, body, token);
      return json({ success: true });
    });
    if (mail && mailConfig()) {
      const event = mail;
      after(async () => {
        try {
          await sendBookingMail(event);
        } catch {
          console.error('Rock Interviews mail job failed', event.action);
        }
      });
    }
    return response;
  } catch (e) {
    if (e instanceof Problem) return json({ message: e.message }, e.status);
    if (e instanceof z.ZodError)
      return json({ message: e.issues[0].path.join(' ') + ' — ' + e.issues[0].message }, 400);
    const code = (e as { code?: string }).code;
    if (code === '23505')
      return json(
        {
          message:
            op === 'register'
              ? 'Account already registered. Sign in instead.'
              : op === 'book'
                ? 'That time is taken. Choose another slot.'
                : 'That payment reference has already been submitted.',
        },
        409
      );
    console.error('Interview service failed', code || 'internal error');
    return json(
      { message: 'The service is temporarily unavailable. Please try again shortly.' },
      503
    );
  }
}
export { handle as GET, handle as POST };
