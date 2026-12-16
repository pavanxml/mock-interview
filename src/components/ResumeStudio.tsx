'use client';

import { useEffect, useMemo, useState, type RefObject } from 'react';
import {
  ArrowUpFromLine,
  BadgeCheck,
  Check,
  CheckCircle2,
  CircleDashed,
  Download,
  FilePenLine,
  FileText,
  Import,
  LoaderCircle,
  Save,
  ScanText,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { request, pdf } from '@/lib/api';
import type { Person } from '@/lib/model';
import {
  blankResume,
  parseResume,
  reviewResume,
  sectionKeys,
  sections,
  templates,
  type Draft,
  type Section,
} from '@/lib/resume';
import '@/styles/resume.css';

type State = { owner: string; draft: Draft; revision: number; dirty: boolean };
export type ResumeCache = RefObject<State | null>;
type View = 'Editor' | 'Preview' | 'ATS check';
const examples: Record<Section, string> = {
  summary: 'Describe the role you want, your strengths and what you have built.',
  skills: 'Python, SQL, Git, data visualization',
  experience:
    'Role • Company • Dates\n• Start each bullet with what you did and include the result.',
  projects: 'Project name • Tools • Dates\n• Explain what you built and who used it.',
  education: 'Degree • Institution • Graduation year',
  certifications: 'Certificate • Issuer • Year',
  additional: 'Awards, languages, volunteering or other achievements',
};

function Preview({ draft: d }: { draft: Draft }) {
  const { accent } = templates[d.template];
  return (
    <div className="cv-preview">
      <div
        className="cv-paper"
        data-design={d.template}
        style={{ '--cv-ink': accent } as React.CSSProperties}
      >
        <strong>{d.name || 'Your name'}</strong>
        {d.title && <b>{d.title}</b>}
        <small>{d.contact}</small>
        {sectionKeys
          .filter((k) => d[k].trim())
          .map((k) => (
            <div key={k}>
              <b>{sections[k]}</b>
              <p>{d[k]}</p>
            </div>
          ))}
      </div>
      <small>Layout preview. Download the PDF to check page breaks.</small>
    </div>
  );
}

function Score({
  report,
  job,
  setJob,
}: {
  report: ReturnType<typeof reviewResume>;
  job: string;
  setJob: (job: string) => void;
}) {
  const { score, checks, words, missing, keywords } = report;
  return (
    <div className="cv-review">
      <div className="cv-summary">
        <div
          className="cv-ring"
          style={{ background: 'conic-gradient(var(--primary) ' + score + '%, var(--border) 0)' }}
        >
          <span>
            {score}
            <small>/100</small>
          </span>
        </div>
        <div>
          <h2>ATS readiness</h2>
          <p>
            {checks.filter((c) => c[2]).length} of {checks.length} checks passed · {words} words
          </p>
        </div>
      </div>
      <p>
        A guide to your draft’s content. Employers use different screening systems and may score it
        differently.
      </p>
      <ul>
        {checks.map(([label, points, met, hint]) => (
          <li key={label} data-met={met}>
            {met ? <CheckCircle2 size={17} /> : <CircleDashed size={17} />}
            <div>
              <strong>{label}</strong>
              {!met && <p>{hint}</p>}
            </div>
            <small>
              {met ? points : 0}/{points}
            </small>
          </li>
        ))}
      </ul>
      <div className="stack">
        <label>
          Compare with a job description
          <textarea
            maxLength={12000}
            value={job}
            onChange={(e) => setJob(e.target.value)}
            rows={4}
            placeholder="Paste the job description here (optional)"
          />
        </label>
        <small>
          Keyword matches are separate from your score. The job description stays in this tab.
        </small>
        {job.trim() && (
          <div role="status" className="cv-keywords">
            {keywords ? (
              <>
                <strong>
                  {keywords - missing.length} of {keywords} terms matched
                </strong>
                <p>
                  {missing.length
                    ? 'Missing terms are listed below. Only include skills you actually have.'
                    : 'All extracted terms appear in your draft.'}
                </p>
                <div className="row">
                  {missing.slice(0, 24).map((w) => (
                    <span key={w}>{w}</span>
                  ))}
                  {missing.length > 24 && <small>+{missing.length - 24} more</small>}
                </div>
              </>
            ) : (
              'Paste more detail to compare keywords.'
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Tools({ draft, change }: { draft: Draft; change: (d: Draft) => void }) {
  return (
    <>
      <div className="cv-designs" role="group" aria-label="Résumé template">
        {(Object.keys(templates) as Draft['template'][]).map((key) => (
          <button
            key={key}
            aria-pressed={draft.template === key}
            onClick={() => change({ ...draft, template: key })}
          >
            <span aria-hidden="true" data-design={key} style={{ color: templates[key].accent }}>
              <i />
              <i />
              <i />
              <i />
            </span>
            {templates[key].label}
            {key === draft.template && <Check size={16} />}
          </button>
        ))}
      </div>
      <div className="cv-fields stack">
        <div className="cv-pair">
          <label>
            Full name
            <input
              maxLength={500}
              value={draft.name}
              onChange={(e) => change({ ...draft, name: e.target.value })}
            />
          </label>
          <label>
            Target role
            <input
              maxLength={500}
              placeholder="e.g. Software engineer"
              value={draft.title}
              onChange={(e) => change({ ...draft, title: e.target.value })}
            />
          </label>
        </div>
        <label>
          Contact details
          <textarea
            maxLength={500}
            rows={2}
            placeholder="Email, phone, location, portfolio"
            value={draft.contact}
            onChange={(e) => change({ ...draft, contact: e.target.value })}
          />
        </label>
        {sectionKeys.map((key) => (
          <label key={key}>
            {sections[key]}
            <textarea
              rows={key === 'experience' || key === 'projects' ? 5 : key === 'summary' ? 3 : 2}
              maxLength={8000}
              placeholder={examples[key]}
              value={draft[key]}
              onChange={(e) => change({ ...draft, [key]: e.target.value })}
            />
          </label>
        ))}
        <small>Leave sections blank to omit them from your PDF.</small>
      </div>
    </>
  );
}

export default function ResumeStudio({ user, memory }: { user: Person; memory: ResumeCache }) {
  const [state, update] = useState<State | null>(null);
  const [view, setView] = useState<View>('Editor');
  const [review, setReview] = useState(false);
  const [job, setJob] = useState('');
  const [working, busy] = useState('');
  const [error, fail] = useState('');
  const [retry, refresh] = useState(0);
  const [source, setSource] = useState('');
  const owner = user.id;
  const fileUrl = '/api/v1/resume/' + owner;
  const draft = state?.draft;
  const report = useMemo(() => (draft ? reviewResume(draft, job) : null), [draft, job]);
  useEffect(() => {
    let current = true;
    if (memory.current?.owner === owner && memory.current.dirty) {
      update(memory.current);
      return;
    }
    request<{ owner: string; draft: Draft | null; revision: number }>('resume-draft')
      .then((res) => {
        if (!current) return;
        if (res.owner !== owner) throw new Error('Your sign-in changed. Reload this page.');
        update({
          owner,
          draft: res.draft || blankResume(user),
          revision: res.revision,
          dirty: false,
        });
      })
      .catch((err) => {
        if (current) fail(err.message);
      });
    return () => {
      current = false;
    };
    // A background refresh of the workspace must not reset an in-progress draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, retry, memory]);
  useEffect(() => {
    if (!state?.dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state?.dirty]);

  if (!state || !draft || !report)
    return (
      <div className="panel row" role="status">
        {error || 'Loading your draft…'}
        {error && (
          <button
            className="secondary"
            onClick={() => {
              fail('');
              refresh((n) => n + 1);
            }}
          >
            Retry
          </button>
        )}
      </div>
    );
  function replace(next: State) {
    memory.current = next;
    update(next);
  }
  function change(next: Draft) {
    replace({ ...state, draft: next, dirty: true });
    fail('');
  }
  async function work(label: string, action: () => Promise<void>) {
    if (working) return;
    fail('');
    busy(label);
    try {
      await action();
    } catch (e) {
      const message = (e as Error).message || 'Unable to finish. Please try again.';
      fail(message);
      toast.error(message);
    } finally {
      busy('');
    }
  }
  async function importFile(file?: File) {
    if (
      (state.dirty || state.revision > 0) &&
      !window.confirm(
        'Replace the editor contents with text from this PDF? Your saved draft and profile PDF will stay unchanged until you save.'
      )
    )
      return;
    await work('Reading PDF', async () => {
      let blob: Blob = file;
      if (!blob) {
        const r = await fetch(fileUrl, { cache: 'no-store', signal: AbortSignal.timeout(25000) });
        if (!r.ok)
          throw new Error(
            'Could not load your current PDF. Please sign in again or import a file.'
          );
        blob = await r.blob();
      }
      const { extractResume } = await import('@/lib/resumePdf');
      const text = await extractResume(blob);
      change(parseResume(text, draft.template));
      setSource(file?.name || 'Profile PDF');
      setView('Editor');
      setReview(true);
      toast.success('Text imported. Review the sections before saving.');
    });
  }
  async function save(publish = false) {
    if (
      publish &&
      !window.confirm(
        'Replace your profile PDF with this draft? Admins and interviewers assigned to active bookings can download it. The previous PDF will be replaced.'
      )
    )
      return;
    await work(publish ? 'Updating profile' : 'Saving draft', async () => {
      const resume = publish
        ? await pdf(await (await import('@/lib/resumePdf')).buildResume(draft))
        : undefined;
      if (publish && !resume) throw new Error('No PDF was generated.');
      const { revision } = await request<{ revision: number }>('resume-draft', {
        owner,
        draft,
        revision: state.revision,
        resume,
      });
      replace({ owner, draft, revision, dirty: false });
      setSource('');
      toast.success(publish ? 'Draft saved and profile PDF updated.' : 'Private draft saved.');
    });
  }
  async function download() {
    await work('Preparing PDF', async () => {
      const { buildResume } = await import('@/lib/resumePdf');
      const url = URL.createObjectURL(await buildResume(draft));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'resume.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
  }
  function tab(t: View) {
    return (
      <button
        key={t}
        aria-pressed={view === t}
        onClick={(event) => {
          const bar = event.currentTarget.parentElement;
          const content = bar?.nextElementSibling;
          if (
            bar &&
            content &&
            content.getBoundingClientRect().top < bar.getBoundingClientRect().bottom
          )
            content.scrollIntoView({ block: 'start' });
          setView(t);
          if (t !== 'Editor') setReview(t === 'ATS check');
        }}
      >
        {t}
        {t === 'ATS check' && <b>{report.score}</b>}
      </button>
    );
  }
  return (
    <fieldset disabled={!!working} className="cv-studio stack">
      <div className="panel cv-current">
        <span className="cv-file">
          <FileText size={23} />
        </span>
        <div>
          <h2>Profile résumé</h2>
          {user.resume ? (
            <a href={fileUrl} download>
              Download current PDF
            </a>
          ) : (
            <p>No PDF on your profile yet.</p>
          )}
        </div>
        <div className="row cv-imports">
          {user.resume && (
            <button className="secondary" onClick={() => importFile()}>
              <FilePenLine size={16} />
              Edit current PDF
            </button>
          )}
          <label className="secondary">
            <Import size={16} />
            Import PDF
            <input
              type="file"
              accept="application/pdf,.pdf"
              aria-label="Import PDF"
              onChange={(e) => {
                const f = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (f) void importFile(f);
              }}
            />
          </label>
          <a
            className="secondary"
            href="/student-dashboard?tab=profile"
            title="Open Account to upload a PDF without changing its layout"
          >
            <Upload size={16} />
            Upload via Account
          </a>
        </div>
      </div>
      <div className="cv-actions panel">
        <span role="status">
          {working ? (
            <>
              <LoaderCircle size={16} className="animate-spin" />
              {working}…
            </>
          ) : state.dirty ? (
            'Unsaved changes'
          ) : state.revision ? (
            <>
              <BadgeCheck size={16} />
              Private draft saved
            </>
          ) : (
            'New private draft'
          )}
        </span>
        <button className="secondary" onClick={() => save()}>
          <Save size={16} />
          Save draft
        </button>
        <button className="secondary" onClick={download}>
          <Download size={16} />
          Download PDF
        </button>
        <button className="primary" onClick={() => save(true)}>
          <ArrowUpFromLine size={16} />
          Use on profile
        </button>
      </div>
      {error && (
        <p className="cv-warning" role="alert">
          {error}
        </p>
      )}
      {source && (
        <p className="cv-warning">
          Imported text from {source}. Check the order and headings. Images, columns and original
          styling may change.
        </p>
      )}
      <div className="cv-switch cv-mobile" role="group" aria-label="Résumé view">
        {(['Editor', 'Preview', 'ATS check'] as View[]).map(tab)}
      </div>
      <div className="cv-columns" data-view={view}>
        <section className="panel cv-edit">
          <h2>
            <FilePenLine size={19} /> Edit résumé
          </h2>
          <p>
            Start with a template or import a text PDF up to 2 MB. Only “Use on profile” replaces
            your current résumé.
          </p>
          <Tools draft={draft} change={change} />
          {state.dirty && (
            <button className="primary cv-end" onClick={() => save()}>
              <Save size={16} />
              Save private draft
            </button>
          )}
        </section>
        <section className="panel cv-side">
          <div className="cv-switch cv-desktop" role="group" aria-label="Résumé view">
            <button
              aria-pressed={!review}
              onClick={() => {
                setReview(false);
                setView('Preview');
              }}
            >
              <FileText size={16} />
              Preview
            </button>
            <button
              aria-pressed={review}
              onClick={() => {
                setReview(true);
                setView('ATS check');
              }}
            >
              <ScanText size={17} />
              ATS check <b>{report.score}</b>
            </button>
          </div>
          {review ? <Score report={report} job={job} setJob={setJob} /> : <Preview draft={draft} />}
        </section>
      </div>
    </fieldset>
  );
}
