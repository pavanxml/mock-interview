// Use only with the dedicated local PostgreSQL database and local Next server.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import pg from 'pg';
const site = 'http://127.0.0.1:4028';
const local = process.env.DATABASE_URL;
assert(
  local &&
    new URL(local).hostname === '127.0.0.1' &&
    new URL(local).port === '55471' &&
    process.env.TEST_LOCAL_TOKEN
);
const db = new pg.Client({ connectionString: local });
await db.connect();
const marker = randomBytes(5).toString('hex');
const password = randomBytes(14).toString('hex');
const pdf = Buffer.from('%PDF-1.7\n%local smoke test\n%%EOF').toString('base64');
const accounts = {};
async function run(who, path, body, status = 200) {
  const r = await fetch(site + '/api/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { origin: site, 'content-type': 'application/json', cookie: accounts[who] || '' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = r.headers.get('content-type')?.includes('application/pdf')
    ? await r.text()
    : await r.json();
  assert.equal(r.status, status, path + ' ' + (data.message || r.status));
  const cookie = r.headers.get('set-cookie');
  if (cookie) {
    assert.match(cookie, /HttpOnly/i);
    if (path === 'login') assert.equal(cookie.includes('Max-Age=43200'), body.remember === true);
    accounts[who] = cookie.split(';')[0];
  }
  return data;
}
const create = (role, name) => ({
  role,
  email: name + marker + '@example.com',
  name,
  password,
  phone: '1234567890',
  year: '2026',
  org: 'Test college',
  designation: 'Mentor',
  experience: '3–5 years',
  linkedin: 'https://www.linkedin.com/in/example',
  bio: 'Testing one-on-one interviews.',
  days: [0, 1, 2, 3, 4, 5, 6],
  hours: [12, 13, 14],
  topics: ['React'],
  resume: pdf,
});
const student = create('student', 'Jamie'),
  other = create('student', 'Robin'),
  mentor = create('interviewer', 'Morgan');
const admin = { ...create('admin', 'Administrator'), setup: process.env.TEST_LOCAL_TOKEN };
try {
  await run('', 'health');
  await run('', 'overview', null, 401);
  await run('', 'register', { ...admin, setup: 'invalid' }, 403);
  if (!(await db.query("select id from rock_users where role='admin'")).rowCount)
    await run('', 'register', admin, 201);
  else throw Error('Use an empty disposable test database');
  await run('a', 'login', admin);
  await run('a', 'logout', {});
  await run('', 'login', { ...admin, email: 'admin', password: 'wrong' }, 401);
  await run('', 'login', { ...student, email: 'admin' }, 401);
  await run('a', 'login', { ...admin, email: 'admin' });
  const originalAdmin = (await run('a', 'overview')).user;
  assert.equal(originalAdmin.email, admin.email.toLowerCase());
  await run('a', 'logout', {});
  const alias = 'admin@gmail.com';
  await run('', 'login', { ...admin, email: alias, password: 'wrong' }, 401);
  await run('', 'login', { ...admin, email: 'someone-else@gmail.com' }, 401);
  for (const role of ['student', 'interviewer'])
    await run('', 'login', { role, email: alias, password }, 401);
  await run('a', 'login', { ...admin, email: ' Admin@Gmail.com ' });
  assert.deepEqual((await run('a', 'overview')).user, originalAdmin);
  console.log('PASS administrator aliases preserve the same account, role and password checks');
  await run('', 'register', admin, 409);
  for (const p of [student, mentor]) await run('', 'register', p, 201);
  const issued = await run('', 'register', other, 201);
  assert.equal(issued.recoveryCode.length, 39);
  await run('', 'register', student, 409);
  await run('', 'login', { ...student, password: 'wrong' }, 401);
  await run('s', 'login', student);
  await run('o', 'login', other);
  await run('', 'login', mentor, 403);
  const a = await run('a', 'overview');
  const m = a.people.find((p) => p.name === mentor.name);
  await run('s', 'application', { id: m.id, status: 'active' }, 403);
  await run('a', 'application', { id: m.id, status: 'active' });
  await run('i', 'login', mentor);
  console.log(
    'PASS login, duplicate registration, role checks, pending applications, one-time admin setup'
  );
  await run('s', 'mail-test', {}, 403);
  await run('i', 'mail-test', {}, 403);
  const me = await run('s', 'overview');
  const empty = await run('s', 'resume-draft');
  assert.deepEqual(empty, { owner: me.user.id, revision: 0, draft: null });
  const cv = {
    owner: me.user.id,
    revision: 0,
    draft: {
      template: 'modern',
      name: 'Jamie',
      title: 'Developer',
      contact: student.email,
      education: 'Test college 2026',
      skills: 'React, SQL, Java',
      summary: 'Private draft',
      projects: '',
      experience: '',
      certifications: '',
      additional: '',
    },
  };
  await run('', 'resume-draft', null, 401);
  await run('a', 'resume-draft', null, 403);
  await run('i', 'resume-draft', null, 403);
  await run('o', 'resume-draft', cv, 403);
  await run('s', 'resume-draft', { ...cv, draft: { ...cv.draft, template: 'invalid' } }, 400);
  await run('s', 'resume-draft', { ...cv, resume: 'invalid' }, 400);
  assert.deepEqual(await run('s', 'resume-draft'), empty);
  const originalPDF = await run('s', 'resume/' + me.user.id);
  assert.deepEqual(await run('s', 'resume-draft', cv), { revision: 1 });
  assert.equal(await run('s', 'resume/' + me.user.id), originalPDF);
  await run('s', 'resume-draft', cv, 409);
  assert.deepEqual((await run('s', 'resume-draft')).draft, cv.draft);
  assert.equal((await run('o', 'resume-draft')).draft, null);
  const updatedPdf = '%PDF-1.7\n%updated\n%%EOF';
  assert.deepEqual(
    await run('s', 'resume-draft', {
      ...cv,
      revision: 1,
      resume: Buffer.from(updatedPdf).toString('base64'),
    }),
    { revision: 2 }
  );
  assert.equal(await run('s', 'resume/' + me.user.id), updatedPdf);
  console.log('PASS private résumé drafts, role checks, atomic PDF updates and stale saves');
  assert.equal(me.people.length, 1);
  await run('o', 'resume/' + me.user.id, null, 404);
  await run('a', 'resume/' + m.id);
  const date = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const booking = { id: m.id, topic: 'React', hour: 12, date, amount: 0, minutes: 30 };
  const demoStudent = { ...create('student', 'DemoStudent'), demo: true };
  const demoMentor = { ...create('interviewer', 'DemoMentor'), demo: true };
  await run('s', 'register', demoStudent, 403);
  await run('a', 'register', { ...admin, demo: true }, 403);
  await run('a', 'register', demoStudent, 201);
  await run('a', 'register', demoMentor, 201);
  const pair = (await run('a', 'overview')).people.filter((p) => p.demo);
  assert.equal(pair.length, 2);
  const demoId = pair.find((p) => p.role === 'interviewer').id;
  await run('a', 'application', { id: demoId, status: 'active' });
  await run('ds', 'login', demoStudent);
  await run('di', 'login', demoMentor);
  assert.deepEqual(
    (await run('ds', 'overview')).people.map((p) => p.id),
    [demoId]
  );
  assert.deepEqual(
    (await run('s', 'overview')).people.map((p) => p.id),
    [m.id]
  );
  await run('ds', 'book', booking, 400);
  await run('s', 'book', { ...booking, id: demoId }, 400);
  await run('ds', 'book', { ...booking, id: demoId });
  const demoRequests = (await run('di', 'overview')).bookings;
  assert.equal(demoRequests.length, 1);
  const request = demoRequests[0];
  assert((await run('ds', 'overview')).slots[demoId].includes(request.starts));
  await run('ds', 'booking', { id: request.id, action: 'cancel' });
  assert.equal((await run('di', 'overview')).bookings[0].state, 'cancelled');
  assert.equal((await run('ds', 'overview')).slots[demoId], undefined);
  await run('ds', 'book', { ...booking, id: demoId });
  console.log('PASS cancelling a request frees the same slot for rebooking');
  assert.equal((await run('s', 'overview')).slots[demoId], undefined);
  console.log('PASS single admin alias and two-way demo booking isolation');
  const schedule = { days: mentor.days, hours: [13, 14] };
  await run('s', 'availability', schedule, 403);
  await run('i', 'availability', schedule);
  assert.deepEqual((await run('s', 'overview')).people[0].hours, schedule.hours);
  await run('s', 'book', booking, 400);
  await run('i', 'availability', { ...schedule, hours: mentor.hours });
  console.log('PASS interviewer availability changes block stale booking requests');
  await run('s', 'book', { ...booking, hour: 6 }, 400);
  await run('s', 'book', booking);
  await run('o', 'book', booking, 409);
  await run('i', 'resume/' + me.user.id);
  const first = (await run('s', 'overview')).bookings[0];
  assert.equal((await run('o', 'overview')).bookings.length, 0);
  const accept = {
    id: first.id,
    action: 'accept',
    meeting: 'https://meet.google.com/local-test-abc',
  };
  await run('o', 'booking', accept, 403);
  await run('i', 'booking', { ...accept, meeting: 'https://example.com/' }, 400);
  await run('i', 'booking', accept);
  assert.equal((await run('s', 'overview')).bookings[0].meeting, accept.meeting);
  await db.query("update rock_bookings set starts=now()-interval '2 hours' where id=$1", [
    first.id,
  ]);
  await run('i', 'booking', {
    id: first.id,
    action: 'finish',
    score: 8,
    feedback: 'Your communication was very clear.',
  });
  await run('s', 'booking', {
    id: first.id,
    action: 'review',
    rating: 5,
    review: 'Great feedback.',
  });
  console.log('PASS private PDF downloads, conflicting slots, free booking, feedback and review');
  const settings = {
    enabled: true,
    price: 50,
    upi: 'sample@bank',
    payee: 'Local Test',
    current: password,
  };
  await run('s', 'settings', settings, 403);
  await run('a', 'settings', settings);
  assert.equal((await run('ds', 'overview')).plan.enabled, false);
  await run('s', 'book', { ...booking, hour: 13 }, 409);
  await run('s', 'book', { ...booking, hour: 13, amount: 150 });
  const paid = (await run('s', 'overview')).bookings[0];
  await run('i', 'booking', { ...accept, id: paid.id });
  assert.equal((await run('s', 'overview')).bookings[0].meeting, '');
  const proof = { id: paid.id, action: 'pay', reference: '123456789012' };
  await run('s', 'booking', proof);
  await run('s', 'booking', { id: paid.id, action: 'verify' }, 409);
  await run('a', 'booking', { id: paid.id, action: 'reject' });
  await run('s', 'booking', { ...proof, reference: '223456789012' });
  await run('a', 'booking', { id: paid.id, action: 'verify' });
  const confirmed = (await run('s', 'overview')).bookings[0];
  assert(confirmed.paid && confirmed.meeting === accept.meeting);
  await run('s', 'notifications', {});
  assert((await run('s', 'overview')).notices.every((n) => n.seen));
  const replacement = randomBytes(16).toString('hex');
  const data = { ...other, password: replacement, code: issued.recoveryCode };
  await run('', 'reset', { ...data, email: student.email }, 400);
  await run('', 'reset', { ...data, role: 'admin' }, 400);
  const reset = await run('', 'reset', data);
  assert.notEqual(reset.recoveryCode, data.code);
  await run('o', 'overview', null, 401);
  await run('', 'reset', data, 400);
  await run('', 'login', other, 401);
  await run('o', 'login', { ...data, remember: true });
  await run('o', 'recovery-code', { current: 'wrong' }, 400);
  const next = await run('o', 'recovery-code', { current: replacement });
  assert.notEqual(reset.recoveryCode, next.recoveryCode);
  await run('', 'reset', { ...data, code: reset.recoveryCode }, 400);
  console.log(
    'PASS recovery, account and role isolation, single-use codes, session invalidation and replacement'
  );
  await run('', 'reset', { ...data, code: '00000000' }, 400);
  for (const [role, path, label] of [
    ['a', '/admin-dashboard', 'Booking breakdown'],
    ['a', '/admin-dashboard?tab=security', 'Search activity or date'],
    ['i', '/interviewer-portal', 'Booking breakdown'],
    ['i', '/interviewer-portal?tab=availability', 'Schedule preview'],
    ['s', '/student-dashboard', 'Booking breakdown'],
    ['s', '/student-dashboard?tab=feedback', 'Avg. score'],
    ['s', '/student-dashboard?tab=reviews', 'Avg. rating'],
    ['s', '/student-dashboard?tab=profile', 'Account recovery'],
    ['s', '/student-interview-booking', 'Review request'],
    ['s', '/student-interview-booking?topic=React', 'class="mentor-bio"'],
    ['s', '/notifications', 'Notifications'],
  ]) {
    const page = await fetch(site + path, {
      headers: { cookie: accounts[role] },
      redirect: 'manual',
    });
    assert.equal(page.status, 200);
    const html = await page.text();
    if (label === 'Booking breakdown') assert(html.includes('aria-label="Interview calendar"'));
    if (path.startsWith('/student-interview-booking'))
      assert(html.includes('aria-label="Booking steps"'));
    for (const element of [label, 'Search workspace', 'Account menu', 'Quick navigation'])
      assert(html.includes(element), path + ' missing ' + element);
    assert(!html.includes('class="trail"'));
  }
  console.log('PASS authenticated first render for all roles, booking and notifications');
  const session = accounts.s;
  await run('s', 'logout', {});
  accounts.s = session;
  const locked = await fetch(site + '/student-dashboard', {
    headers: { cookie: session },
    redirect: 'manual',
  });
  assert.equal(locked.status, 307);
  assert.match(locked.headers.get('location'), /role=student/);
  await run('s', 'overview', null, 401);
  const adminCode = await run('a', 'recovery-code', { current: password });
  const updatedPassword = randomBytes(16).toString('hex');
  await run('', 'reset', {
    role: 'admin',
    email: alias,
    code: adminCode.recoveryCode,
    password: updatedPassword,
  });
  await run('a', 'overview', null, 401);
  await run('a', 'login', { role: 'admin', email: 'admin', password: updatedPassword });
  assert.equal((await run('a', 'overview')).user.id, originalAdmin.id);
  console.log('PASS reset by admin email alias with a valid recovery code');
  console.log(
    'PASS server pricing, manual UPI verification, rejection and retry, meeting privacy, read state and logout'
  );
} finally {
  await db.end();
}
