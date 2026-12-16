// Offline contract test. No external HTTP requests or live mail credentials.
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { createRequire } from 'node:module';
const native = createRequire(import.meta.url);
const config = { ROCK_MAIL_WEBAPP: 'https://script.google.com/macros/s/test/exec' };
const props = new Map();
const inbox = [];
let quota = 100;
const script = vm.createContext({
  console: { log() {} },
  PropertiesService: {
    getScriptProperties: () => ({
      getProperty: (k) => props.get(k),
      setProperty: (k, v) => props.set(k, v),
      deleteProperty: (k) => props.delete(k),
      getProperties: () => Object.fromEntries(props),
    }),
  },
  Utilities: {
    getUuid: randomUUID,
    Charset: { UTF_8: 'utf8' },
    base64Encode: (b) => b.toString('base64'),
    computeHmacSha256Signature: (s, key) => createHmac('sha256', key).update(s).digest(),
  },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  ContentService: {
    MimeType: { JSON: 'json' },
    createTextOutput: (s) => ({ setMimeType: () => JSON.parse(s) }),
  },
  MailApp: { getRemainingDailyQuota: () => quota, sendEmail: (message) => inbox.push(message) },
});
vm.runInContext(readFileSync('integrations/rock-mail/Code.gs', 'utf8'), script);
script.setup();
config.ROCK_MAIL_SECRET = props.get('ROCK_MAIL_SECRET');
const post = (payload) => script.doPost({ postData: { contents: JSON.stringify(payload) } });
const responseUrl = 'https://script.googleusercontent.com/macros/echo?mock=mail';
const confirmations = new Map();
const errors = [];
let last,
  drop = false;
const session = {
  topic: 'System Design',
  minutes: 10,
  starts: '2026-12-17T03:30:00.000Z',
  student: 'student@unit.invalid.dev',
  interviewer: 'interviewer@unit.invalid.dev',
  admin: 'admin@unit.invalid.dev',
  amount: 0,
};
function compile(path, deps = {}) {
  const js = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(js, {
    exports,
    console: { error: (...args) => errors.push(args) },
    process: { env: config },
    URL,
    setTimeout,
    AbortSignal,
    fetch: async (url, request) => {
      if (confirmations.has(url)) {
        assert.equal(request.redirect, 'error');
        assert.equal(request.body, undefined, 'never forward the signed message to the redirect');
        assert.equal(request.method ?? 'GET', 'GET');
        const result = confirmations.get(url);
        confirmations.delete(url);
        return Response.json(result);
      }
      assert.equal(request.redirect, 'manual');
      assert.equal(request.method, 'POST');
      assert.equal(url, config.ROCK_MAIL_WEBAPP);
      last = JSON.parse(request.body);
      const result = post(last);
      if (drop) {
        drop = false;
        throw Error('Simulate lost acknowledgement');
      }
      const redirect = responseUrl + '&id=' + randomUUID();
      confirmations.set(redirect, result);
      return Response.redirect(redirect, 302);
    },
    require: (key) => deps[key] ?? native(key),
  });
  return exports;
}
const mail = compile('src/lib/booking-mail.ts', {
  './model': compile('src/lib/model.ts'),
  './database': { transaction: async (fn) => fn({ query: async () => ({ rows: [session] }) }) },
});
const message = mail.composeMail('test', 'student');
assert.equal(message.subject, 'Rock Interviews | Booking email test');
assert.match(message.text, /No interview has been booked/);
assert.match(message.html, /https:\/\/rock-interviews\.vercel\.app\/student-dashboard\?tab=overview/);
for (const address of [
  'admin@rockinterviews.example',
  'Admin@Gmail.com',
  'demo@example.com',
  'one@example.org',
  'test@local.invalid',
  'a@b.com,c@d.net',
  'foo\r\nBcc: test@x.org',
]) {
  assert.equal(await mail.sendMail(address, message), false);
}
assert.equal(inbox.length, 0);
config.VERCEL_ENV = 'preview';
assert.equal(await mail.sendMail(session.student, message), false);
config.VERCEL_ENV = 'production';
drop = true;
assert.equal(await mail.sendMail(session.student, message), true);
assert.equal(inbox.length, 1);
assert.equal(post(last).ok, true);
assert.equal(inbox.length, 1);
assert.equal(post({ ...last, data: last.data + ' ' }).ok, false);
const data = JSON.stringify({ ...JSON.parse(last.data), time: Date.now() - 600000 });
assert.equal(
  post({
    data,
    signature: createHmac('sha256', config.ROCK_MAIL_SECRET).update(data).digest('base64'),
  }).ok,
  false
);
quota = 0;
assert.equal(await mail.sendMail(session.student, message), false);
quota = 100;
assert.equal(inbox.length, 1);
console.log(
  'PASS address checks, preview protection, signature, expiry, quota and retry deduplication'
);
for (const [action, roles] of Object.entries({
  request: ['student', 'interviewer'],
  accept: ['student'],
  cancel: ['interviewer'],
  decline: ['student'],
  pay: ['admin'],
  reject: ['student'],
  verify: ['student', 'interviewer'],
  finish: ['student'],
  review: ['interviewer'],
})) {
  const first = inbox.length;
  await mail.sendBookingMail({ id: randomUUID(), action });
  assert.deepEqual(
    inbox
      .slice(first)
      .map((x) => x.to)
      .sort(),
    roles.map((role) => session[role]).sort()
  );
  for (const m of inbox.slice(first)) {
    assert.match(m.body, /9:00 am IST/i);
    assert.match(m.htmlBody, /https:\/\/rock-interviews.vercel.app\//);
    assert.equal(m.name, 'Rock Interviews');
    assert.doesNotMatch(m.htmlBody, /meet\.google\.com|@unit\.invalid\.dev/);
  }
}
assert.deepEqual(errors, [], 'all simultaneous sends must be acknowledged separately');
assert.equal(confirmations.size, 0);
session.amount = 150;
await mail.sendBookingMail({ id: randomUUID(), action: 'accept' });
assert.match(inbox.at(-1).body, /payment/);
assert.doesNotMatch(
  mail.composeMail('scheduled', 'student', { ...session, topic: '<img src=x>' }).html,
  /<img/
);
console.log('PASS all nine booking actions, role-specific messages, IST and HTML escaping');
