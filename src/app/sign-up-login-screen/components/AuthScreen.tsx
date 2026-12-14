'use client';
import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Sparkles,
  Check,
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
import { RecoveryCode } from '@/components/Recovery';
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
    [recoveryCode, setCode] = useState(''),
    [reset, setReset] = useState(false);
  const student = role === 'student',
    admin = role === 'admin';
  function change(next: Role, create = false, recovery = false) {
    setError('');
    setRole(next);
    setSignup(create);
    setCode('');
    setReset(recovery);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    setError('');
    setBusy(true);
    try {
      if (signup || reset) {
        if (f.get('password') !== f.get('confirm')) throw new Error('Passwords must match.');
        const data = Object.fromEntries(f.entries());
        delete data.confirm;
        if (signup && role === 'interviewer' && !f.getAll('topics').length)
          throw new Error('Select at least one interview topic.');
        const result = await request<{ recoveryCode: string }>(
          reset ? 'reset' : 'register',
          reset
            ? { ...data, role }
            : {
                ...data,
                role,
                resume: await pdf(f.get('resume')),
                ...(role === 'interviewer'
                  ? { topics: f.getAll('topics'), ...availability(f) }
                  : {}),
              }
        );
        setCode(result.recoveryCode);
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else {
        await request('login', {
          email: f.get('email'),
          password: f.get('password'),
          remember: f.has('remember'),
          role,
        });
        try {
          localStorage.removeItem('interviewhub_auth');
        } catch {
          /* Storage can be restricted. */
        }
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
      <aside className="splash" aria-label="About Rock Interviews">
        <Brand />
        <div className="pitch">
          <span className="eyebrow">
            <Sparkles size={18} />
            Live mock interviews
          </span>
          <p>
            Prepare. Practice.
            <br />
            <em>
              Get hired.
              <svg aria-hidden="true" viewBox="0 0 200 16" fill="currentColor">
                <path d="M3 11Q95 -7 198 8Q109 4 9 15Q-3 16 3 11Z" />
              </svg>
            </em>
          </p>
          <div className="intro">
            Meet an interviewer one-on-one and get personal feedback on your answers.
          </div>
          <ul>
            {[
              'Choose your interview topic',
              'Book a time that works for you',
              'Review your scores and feedback',
            ].map((line) => (
              <li key={line}>
                <Check strokeWidth={3} />
                {line}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <section className="entry">
        <div className={'auth-panel' + (signup ? ' create' : '')}>
          <header>
            <Brand />
            <ThemeToggle />
          </header>
          {recoveryCode ? (
            <div className="stack">
              <CheckCircle2 className="text-primary" size={42} />
              <h1>
                {reset
                  ? 'Password reset'
                  : role === 'interviewer'
                    ? 'Application received'
                    : 'Account created'}
              </h1>
              <p>
                {!reset && role === 'interviewer'
                  ? 'An admin will review your application. You can sign in once approved.'
                  : 'Sign in with your new password to get started.'}
              </p>
              <RecoveryCode code={recoveryCode} />
              <button className="primary" onClick={() => change(role)}>
                Back to sign in <ArrowRight size={18} />
              </button>
            </div>
          ) : (
            <>
              {signup || reset ? (
                <>
                  <button className="text-link mb-3" onClick={() => change(role)} disabled={busy}>
                    <ArrowLeft size={16} /> Back to sign in
                  </button>
                  <h1>
                    {reset
                      ? 'Reset your password'
                      : admin
                        ? 'Set up administrator'
                        : student
                          ? 'Create student account'
                          : 'Apply as an interviewer'}
                  </h1>
                  <p>
                    {reset
                      ? 'Enter the private code you saved for your ' +
                        role +
                        ' account. You can replace it under Account if you still know your password.'
                      : admin
                        ? 'Use your one-time setup code.'
                        : student
                          ? 'Tell us a little about yourself.'
                          : 'Share your experience and availability for review.'}
                  </p>
                </>
              ) : (
                <>
                  <h1>
                    Welcome back <span aria-hidden="true">👋</span>
                  </h1>
                  <p>
                    {student
                      ? 'Log in to continue your interview practice.'
                      : admin
                        ? 'Log in to your admin workspace.'
                        : 'Log in to your interviewer workspace.'}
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
              <form
                key={role + String(signup) + String(reset)}
                onSubmit={submit}
                className={
                  signup && !admin
                    ? 'stack registration'
                    : !reset && !signup
                      ? 'stack signin'
                      : 'stack'
                }
              >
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
                {reset && (
                  <label>
                    Recovery code
                    <input
                      name="code"
                      type="password"
                      autoComplete="off"
                      placeholder="Enter your saved code"
                      required
                      maxLength={80}
                    />
                  </label>
                )}
                <Password create={signup || reset} label={reset ? 'New password' : 'Password'} />
                {(signup || reset) && <Password create name="confirm" label="Confirm password" />}
                {!signup && !reset && (
                  <div className="login-options between">
                    <label title="Stay signed in for up to 12 hours">
                      <input name="remember" type="checkbox" />
                      Remember me
                    </label>
                    <button
                      type="button"
                      disabled={busy}
                      className="text-link"
                      onClick={() => change(role, false, true)}
                    >
                      Forgot password?
                    </button>
                  </div>
                )}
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
                        : reset
                          ? 'Reset password'
                          : 'Log in'}
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
              {!reset && !signup && !admin && (
                <div className="signup">
                  {student ? 'New to Rock Interviews?' : 'Want to interview students?'}{' '}
                  <button disabled={busy} className="text-link" onClick={() => change(role, true)}>
                    {student ? 'Create an account' : 'Apply now'}
                  </button>
                </div>
              )}
              {!reset && !signup && admin && (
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
