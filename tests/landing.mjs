// Exercise the built Next app without a database, real users, or external requests.
import assert from 'node:assert/strict';

const origin = 'http://127.0.0.1:4028';
async function page(path) {
  const response = await fetch(origin + path, { redirect: 'manual' });
  assert.equal(response.status, 200, path);
  return response.text();
}
const home = await page('/');
assert.match(home, /Ace your next/);
for (const id of ['topics', 'how', 'feedback', 'interviewers', 'faq']) {
  assert.ok(home.includes('href="#' + id + '"'), id + ' link');
  assert.ok(home.includes('id="' + id + '"'), id + ' target');
}
assert.match(home, /Sample feedback/);
for (const role of ['student', 'interviewer', 'admin']) {
  const auth = await page('/?role=' + role);
  assert.match(auth, /Welcome back/);
  assert.ok(auth.includes('Sign in to your ' + role + ' workspace.'));
}
assert.match(await page('/?role=student&register=1'), /Create student account/);
assert.match(await page('/?role=interviewer&register=1'), /Interviewer application/);
assert.doesNotMatch(await page('/?role=admin&register=1'), /Set up administrator/);
assert.match(await page('/?role=admin&setup=1'), /Set up administrator/);

for (const topic of ['React', 'System Design', 'unknown', '']) {
  const result = await fetch(
    origin + '/student-interview-booking?topic=' + encodeURIComponent(topic),
    {
      redirect: 'manual',
    }
  );
  assert.equal(result.status, 307);
  const url = new URL(result.headers.get('location'), origin);
  assert.equal(url.origin, origin);
  assert.equal(url.searchParams.get('role'), 'student');
  assert.equal(url.searchParams.get('book'), '1');
  assert.equal(url.searchParams.get('topic'), topic && topic !== 'unknown' ? topic : null);
}
console.log('PASS homepage sections, role entry, registration and booking redirects');
