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
import { request } from '@/lib/api';
import { type Role, homes } from '@/lib/model';
import { Email, Password } from '@/components/Fields';
import Registration from './Registration';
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
      if (reset) {
        if (f.get('password') !== f.get('confirm')) throw new Error('Passwords must match.');
        const result = await request<{ recoveryCode: string }>('reset', {
          role,
          email: f.get('email'),
          password: f.get('password'),
          code: f.get('code'),
        });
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
          ) : signup ? (
            <Registration role={role} onBack={() => change(role)} onComplete={setCode} />
          ) : (
            <>
              {reset ? (
                <>
                  <button className="text-link mb-3" onClick={() => change(role)} disabled={busy}>
                    <ArrowLeft size={16} /> Back to sign in
                  </button>
                  <h1>Reset your password</h1>
                  <p>
                    Enter the private code you saved for your {role} account. You can replace it
                    under Account if you still know your password.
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
                key={role + String(reset)}
                onSubmit={submit}
                className={reset ? 'stack' : 'stack signin'}
              >
                <Email adminLogin={admin} />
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
                <Password create={reset} label={reset ? 'New password' : 'Password'} />
                {reset && <Password create name="confirm" label="Confirm password" />}
                {!reset && (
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
                      {reset ? 'Reset password' : 'Log in'}
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
              {!reset && !admin && (
                <div className="signup">
                  {student ? 'New to Rock Interviews?' : 'Want to interview students?'}{' '}
                  <button disabled={busy} className="text-link" onClick={() => change(role, true)}>
                    {student ? 'Create an account' : 'Apply now'}
                  </button>
                </div>
              )}
              {!reset && admin && (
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
