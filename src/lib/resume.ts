import type { Person } from './model';

export const templates = {
  classic: { label: 'Classic', accent: '#16304e', size: 11, leading: 16, margin: 44 },
  modern: { label: 'Modern', accent: '#006c68', size: 11, leading: 16, margin: 40 },
  compact: { label: 'Compact', accent: '#4d4087', size: 10, leading: 13, margin: 33 },
};
export const sections = {
  summary: 'Summary',
  skills: 'Skills',
  experience: 'Experience',
  projects: 'Projects',
  education: 'Education',
  certifications: 'Certifications',
  additional: 'Additional information',
};
export type Section = keyof typeof sections;
export type Draft = Record<Section | 'name' | 'title' | 'contact', string> & {
  template: keyof typeof templates;
};
export const sectionKeys = Object.keys(sections) as Section[];

export function blankResume(user: Person): Draft {
  return {
    template: 'classic',
    name: user.name,
    title: '',
    contact: [user.email, user.phone].filter(Boolean).join('  |  '),
    summary: '',
    skills: '',
    experience: '',
    projects: '',
    education: [user.org, user.year].filter(Boolean).join(' • '),
    certifications: '',
    additional: '',
  };
}

const headings: [RegExp, Section][] = [
  [
    /^(?:(?:professional|career|personal|executive) )?(?:summary|profile|objective|about me)$/,
    'summary',
  ],
  [
    /^(?:(?:technical|key|core|professional) )?(?:skills|competencies|technologies|skills & tools)$/,
    'skills',
  ],
  [
    /^(?:(?:professional|work|relevant|industry|internship) )?(?:experience|history|employment|internships?)$/,
    'experience',
  ],
  [/^(?:(?:key|academic|personal|selected|technical) )?projects?$/, 'projects'],
  [/^(?:education|educational qualifications?|academic background|academics)$/, 'education'],
  [/^(?:certifications?|licenses and certifications|certificates)$/, 'certifications'],
  [/^additional information$/, 'additional'],
];

// Preserve unmatched lines for the student to review instead of discarding them.
export function parseResume(text: string, template: Draft['template']): Draft {
  const lines = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length)
    throw new Error(
      'No readable text found. Use a text PDF or paste your details into the editor.'
    );
  const data: Draft = {
    template,
    name: '',
    contact: '',
    title: '',
    summary: '',
    skills: '',
    experience: '',
    projects: '',
    education: '',
    certifications: '',
    additional: '',
  };
  let current: Section | undefined;
  const header: string[] = [];
  for (const line of lines) {
    const [prefix, ...rest] = line.split(':');
    const key = headings.find(([test]) =>
      test.test(prefix.toLowerCase().trim().replace(/\s+/g, ' '))
    )?.[1];
    if (key) current = key;
    if (!current) {
      header.push(line);
      continue;
    }
    const body = key ? rest.join(':').trim() : line;
    if (body) data[current] += (data[current] ? '\n' : '') + body;
  }
  for (const line of header) {
    if (/@|linkedin\.|https?:|github\.|(?:\d[\s()+-]*){8}/i.test(line)) {
      data.contact += (data.contact ? '  |  ' : '') + line;
    } else if (!data.name && line.length <= 100) data.name = line;
    else if (!data.title && line.length <= 90 && !data.contact) data.title = line;
    else data.additional += (data.additional ? '\n' : '') + line;
  }
  for (const [key, value] of Object.entries(data)) {
    if (value.length > (['name', 'title', 'contact'].includes(key) ? 500 : 8000))
      throw new Error('This PDF has too much text in one section. Paste the sections separately.');
  }
  return data;
}

export function resumeText(d: Draft) {
  return [
    d.name,
    d.title,
    d.contact,
    ...sectionKeys.filter((k) => d[k].trim()).map((k) => sections[k] + '\n' + d[k]),
  ].join('\n');
}
const omit = new Set(
  'and are for this that you your our with the from have has use will work working experience years year more than strong good skills ability team teams minimum required requirements preferred position role job looking responsibilities candidate knowledge using including such must would should able can who all into about their other through related new seeking need build based development understanding'.split(
    ' '
  )
);
function terms(text: string) {
  const words: string[] =
    text.toLowerCase().match(/\.?[\p{L}][\p{L}\d+#]*(?:[.-][\p{L}\d]+)*/gu) || [];
  return words.filter(
    (w) => (w.length >= 3 || /^(ai|ml|go|ui|ux|bi|hr|c#|js|qa)$/.test(w)) && !omit.has(w)
  );
}
export function reviewResume(d: Draft, job: string) {
  const evidence = [d.experience, d.projects].join('\n');
  const entries = new Set(
    d.skills
      .toLowerCase()
      .split(/[,;\n|•·]/)
      .map((x) => x.trim())
      .filter(Boolean)
  );
  const words = resumeText(d).trim().split(/\s+/).filter(Boolean).length;
  const checks: [string, number, boolean, string][] = [
    [
      'Contact details',
      15,
      d.name.trim().length > 1 &&
        /[^\s@]+@[^\s@]+\.[^\s@]+/.test(d.contact) &&
        /(?:\d[\s()+-]*){8}/.test(d.contact),
      'Include your name, email address and phone number.',
    ],
    ['Target role', 10, d.title.trim().length >= 3, 'Add a specific job title near your name.'],
    ['Skills', 15, entries.size >= 3, 'List at least three relevant skills, separated by commas.'],
    [
      'Education',
      10,
      d.education.trim().length >= 8,
      'Include your course or qualification and institution.',
    ],
    [
      'Experience or projects',
      20,
      evidence.trim().split(/\s+/).length >= 20,
      'Describe your contributions to a project or role in at least 20 words.',
    ],
    [
      'Action verbs',
      10,
      /\b(built|created|developed|managed|launched|implemented|delivered|designed|led|mentored|automated|increased|improved|reduced|tested|deployed|analysed|analyzed|supported|maintained|wrote|optimized|resolved|coordinated|trained|organized|sold|negotiated)\b/i.test(
        evidence
      ),
      'Start a project or work example with an action verb like “Built” or “Led”.',
    ],
    [
      'Measurable results',
      10,
      /\b\d+([.,]\d+)?\s*(%|x\b|ms\b|hours?\b|seconds?\b|users?\b|customers?\b|requests?\b|students?\b|clients?\b|minutes?\b|days?\b|records?\b|people\b)/i.test(
        evidence
      ),
      'Add a real result with units, such as time saved or customers served.',
    ],
    [
      'Dates',
      10,
      /\b(?:19|20)\d{2}\b/.test([evidence, d.education].join(' ')),
      'Include dates in education, projects or experience.',
    ],
  ];
  const targets = [...new Set(terms(job))];
  const found = new Set(terms([d.title, ...sectionKeys.map((k) => d[k])].join(' ')));
  const missing = targets.filter((t) => !found.has(t));
  return {
    words,
    checks,
    score: checks.reduce((sum, [, pts, ok]) => sum + (ok ? pts : 0), 0),
    keywords: targets.length,
    missing,
  };
}
