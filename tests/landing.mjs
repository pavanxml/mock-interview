// Exercise the built Next app without a database, real users, or external requests.
import assert from 'node:assert/strict';

const origin = 'http://127.0.0.1:4028';
async function page(path) {
  const response = await fetch(origin + path, { redirect: 'manual' });
  assert.equal(response.status, 200, path);
  return response.text();
}
const home = await page('/');
const canonical = 'https://rock-interviews.vercel.app/';
assert.ok(home.includes('rel="canonical" href="' + canonical + '"'));
assert.match(home, /name="robots" content="index, follow/);
assert.doesNotMatch(home, /noindex/);
assert.ok(home.includes('application/ld+json'));
assert.ok((await page('/robots.txt')).includes('Sitemap: ' + canonical + 'sitemap.xml'));
const sitemap = await page('/sitemap.xml');
assert.deepEqual(
  Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g), (m) => m[1]),
  [canonical]
);
for (const query of ['?setup=1', '?register=1', '?book=1', 'sign-up-login-screen']) {
  assert.match(await page('/' + query), /name="robots" content="noindex, nofollow"/);
}
assert.match(home, /Ace your next/);
for (const id of ['topics', 'how', 'feedback', 'interviewers', 'faq']) {
  assert.ok(home.includes('href="#' + id + '"'), id + ' link');
  assert.ok(home.includes('id="' + id + '"'), id + ' target');
}
assert.match(home, /Sample feedback/);
assert.match(home, /Try a question/);
assert.match(home, /aria-labelledby="practice-title"/);
assert.match(home, /href="#top"/);
for (const topic of [
  'React',
  'Python',
  'System Design',
  'SQL',
  'Java Full Stack',
  'HR Interview',
]) {
  assert.ok(
    home.includes('href="/student-interview-booking?topic=' + encodeURIComponent(topic) + '"'),
    topic
  );
}
for (const role of ['student', 'interviewer', 'admin']) {
  const auth = await page('/?role=' + role);
  assert.match(auth, /name="robots" content="noindex, nofollow"/);
  assert.doesNotMatch(auth, /rel="canonical"/);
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
