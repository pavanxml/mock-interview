// Run with node --experimental-strip-types tests/resume.mjs on Node 22.
import assert from 'node:assert/strict';
import {
  blankResume,
  parseResume,
  resumeText,
  reviewResume,
  templates,
} from '../src/lib/resume.ts';

const empty = blankResume({ name: '', email: '' });
assert.equal(reviewResume(empty, '').score, 0);
assert.throws(() => parseResume('  \n', 'modern'), /No readable text/);
assert.throws(() => parseResume('Education\n' + 'x'.repeat(8001), 'compact'), /too much text/);

const text = [
  'Jamie Lee',
  'Software Engineer',
  'jamie@example.com | 9876543210',
  'Technical Skills: React, Python, SQL',
  'Education',
  'Computer Science | City College 2026',
  'Work Experience',
  'Built a data pipeline that served 100 users and reduced load times by 30% for our internal reporting team in 2025.',
  'Personal projects',
  'Developer portfolio: https://example.com/',
].join('\r\n');
for (const template of Object.keys(templates)) {
  const draft = parseResume(text, template);
  assert.deepEqual(parseResume(resumeText(draft), template), draft);
  assert.equal(draft.title, 'Software Engineer');
  assert.equal(draft.projects, 'Developer portfolio: https://example.com/');
  const report = reviewResume(draft, 'React, SQL and React, Python, Java, C++, C#');
  assert.equal(report.keywords, 6);
  assert.deepEqual(report.missing, ['java', 'c++', 'c#']);
  assert.equal(report.score, 100);
  assert.equal(reviewResume({ ...draft, skills: '' }, '').score, 85);
  assert.equal(reviewResume({ ...draft, skills: 'React, React, react' }, '').score, 85);
  assert.equal(reviewResume({ ...draft, experience: '' }, '').score, 60);
}
console.log('PASS résumé text import, template round trips, score weights and keyword comparison');
