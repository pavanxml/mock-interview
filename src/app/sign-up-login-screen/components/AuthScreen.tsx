'use client';
import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  BriefcaseBusiness,
  GraduationCap,
  ShieldCheck,
  CheckCircle2,
  LoaderCircle,
} from 'lucide-react';
import { request, pdf } from '@/lib/api';
import { type Role, homes, topics } from '@/lib/model';
import { Email, Password, Details, Availability, availability } from '@/components/Fields';
import ThemeToggle from '@/components/ui/ThemeToggle';
import Brand from '@/components/Brand';
import Image from 'next/image';
const roles = [
  { id: 'student', name: 'Student', Icon: GraduationCap },
  { id: 'interviewer', name: 'Interviewer', Icon: BriefcaseBusiness },
  { id: 'admin', name: 'Admin', Icon: ShieldCheck },
] as const;
export default function AuthScreen({ initial, setup }: { initial: Role; setup: boolean }) {
  const [role, setRole] = useState<Role>(initial),
    [signup, setSignup] = useState(setup),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false);
  const student = role === 'student',
    admin = role === 'admin';
  function change(next: Role, create = false) {
    setError('');
    setRole(next);
    setSignup(create);
    setDone(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    setError('');
    setBusy(true);
    try {
      if (signup) {
        if (f.get('password') !== f.get('confirm')) throw new Error('Passwords must match.');
        const data = Object.fromEntries(f.entries());
        delete data.confirm;
        if (role === 'interviewer' && !f.getAll('topics').length)
          throw new Error('Select at least one interview topic.');
        await request('register', {
          ...data,
          role,
          resume: await pdf(f.get('resume')),
          ...(role === 'interviewer' ? { topics: f.getAll('topics'), ...availability(f) } : {}),
        });
        setDone(true);
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else {
        await request('login', { email: f.get('email'), password: f.get('password'), role });
        localStorage.removeItem('interviewhub_auth');
        location.replace(homes[role]);
        return;
      }
    } catch (ex) {
      setError((ex as Error).message);
    }
    setBusy(false);
  }
  return (
    <main className="auth">
      <aside className="splash">
        <Brand />
        <div className="pitch">
          <h1>
            Practice today.
            <br />
            <em>Own the interview.</em>
          </h1>
          <p>
            Meet one-on-one with industry professionals and learn what to improve with personal
            feedback.
          </p>
          <Image priority src="/interview.svg" alt="" width={540} height={345} />
        </div>
        <div className="splash-foot">
          Rock Interviews <span /> One-on-one mock interviews
        </div>
      </aside>
      <section className="entry">
        <header>
          <div className="mobile-brand">
            <Brand />
          </div>
          <ThemeToggle />
        </header>
        <div className={'auth-panel' + (signup ? ' create' : '')}>
          {done ? (
            <div className="stack">
              <CheckCircle2 className="text-primary" size={42} />
              <h2>{role === 'interviewer' ? 'Application received' : 'Account created'}</h2>
              <p>
                {role === 'interviewer'
                  ? 'An admin will review your application. You can sign in once approved.'
                  : 'Sign in with your new password to get started.'}
              </p>
              <button className="primary" onClick={() => change(role)}>
                Back to sign in <ArrowRight size={18} />
              </button>
            </div>
          ) : (
            <>
              {signup ? (
                <>
                  <button className="text-link mb-5" onClick={() => change(role)} disabled={busy}>
                    <ArrowLeft size={16} /> Back to sign in
                  </button>
                  <h2>
                    {admin
                      ? 'Set up administrator'
                      : student
                        ? 'Create student account'
                        : 'Apply as an interviewer'}
                  </h2>
                  <p>
                    {admin
                      ? 'Use your one-time setup code.'
                      : student
                        ? 'Tell us a little about yourself.'
                        : 'Share your experience and availability for review.'}
                  </p>
                </>
              ) : (
                <>
                  <h2>Welcome back</h2>
                  <p>
                    {student
                      ? 'Sign in to book and manage your interviews.'
                      : admin
                        ? 'Sign in to manage Rock Interviews.'
                        : 'Sign in to manage requests and give feedback.'}
                  </p>
                  <div className="roles" role="group" aria-label="Sign in as">
                    {roles.map(({ id, name, Icon }) => (
                      <button
                        type="button"
                        key={id}
                        aria-pressed={role === id}
                        disabled={busy}
                        onClick={() => change(id)}
                      >
                        <Icon size={17} />
                        {name}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <form key={role + String(signup)} onSubmit={submit} className="stack">
                <Email />
                {signup &&
                  (admin ? (
                    <>
                      <label>
                        Your name
                        <input name="name" minLength={2} maxLength={100} required />
                      </label>
                      <label>
                        One-time setup code
                        <input type="password" name="setup" required autoComplete="off" />
                      </label>
                    </>
                  ) : (
                    <Details student={student} />
                  ))}
                {signup && role === 'interviewer' && (
                  <>
                    <label>
                      Job title
                      <input name="designation" required minLength={2} maxLength={100} />
                    </label>
                    <label>
                      Experience
                      <select name="experience" required defaultValue="">
                        <option value="" disabled>
                          Choose experience
                        </option>
                        {['1–2 years', '3–5 years', '6–8 years', '9–12 years', '12+ years'].map(
                          (x) => (
                            <option key={x}>{x}</option>
                          )
                        )}
                      </select>
                    </label>
                    <label>
                      LinkedIn profile
                      <input
                        type="url"
                        name="linkedin"
                        placeholder="https://www.linkedin.com/in/…"
                        required
                      />
                    </label>
                    <label>
                      Professional bio
                      <textarea
                        name="bio"
                        required
                        minLength={20}
                        maxLength={1200}
                        rows={3}
                        placeholder="Briefly describe your background and interests."
                      />
                    </label>
                    <fieldset>
                      <legend>Interview topics</legend>
                      <div className="chips">
                        {topics.map((t) => (
                          <label key={t}>
                            <input type="checkbox" name="topics" value={t} />
                            <span>{t}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <Availability />
                  </>
                )}
                <Password create={signup} />
                {signup && <Password create name="confirm" label="Confirm password" />}
                {error && (
                  <div className="error" role="alert">
                    {error}
                  </div>
                )}
                <button type="submit" className="primary" disabled={busy}>
                  {busy ? (
                    <LoaderCircle className="animate-spin" size={19} />
                  ) : (
                    <>
                      {signup
                        ? role === 'interviewer'
                          ? 'Submit application'
                          : 'Create account'
                        : 'Sign in'}
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
              {!signup && !admin && (
                <div className="signup">
                  {student ? 'New to Rock Interviews?' : 'Want to interview students?'}{' '}
                  <button disabled={busy} className="text-link" onClick={() => change(role, true)}>
                    {student ? 'Create account' : 'Apply now'}
                  </button>
                </div>
              )}
              {!signup && admin && (
                <div className="signup">
                  <ShieldCheck size={16} /> Restricted to administrators
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
