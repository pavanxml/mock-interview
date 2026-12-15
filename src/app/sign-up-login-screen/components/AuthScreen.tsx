'use client';
import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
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
const slides = [
  [
    'Practice today.',
    'Own the interview.',
    'Meet one-on-one with an interviewer and get specific feedback on your answers.',
  ],
  [
    'Your next session.',
    'On your schedule.',
    'Choose a topic, find an interviewer and pick a time that fits your day.',
  ],
  [
    'See your progress.',
    'Know what’s next.',
    'Review your scores and revisit past feedback before your next interview.',
  ],
] as const;

function Welcome() {
  const [slide, select] = useState(0);
  const [lead, accent, detail] = slides[slide];
  return (
    <aside className="splash" aria-label="About Rock Interviews">
      <Brand />
      <div className="pitch" aria-live="polite" aria-atomic="true">
        <div key={slide}>
          <p>
            {lead}
            <em>{accent}</em>
          </p>
          <div className="intro">{detail}</div>
        </div>
      </div>
      <div className="scene-controls" role="group" aria-label="Interview highlights">
        <div className="scene-dots">
          {slides.map(([title], i) => (
            <button
              key={title}
              aria-label={title}
              aria-pressed={i === slide}
              onClick={() => select(i)}
            />
          ))}
        </div>
        <button
          type="button"
          aria-label="Previous highlight"
          onClick={() => select((slide + slides.length - 1) % slides.length)}
        >
          <ChevronLeft size={19} />
        </button>
        <button
          type="button"
          aria-label="Next highlight"
          onClick={() => select((slide + 1) % slides.length)}
        >
          <ChevronRight size={19} />
        </button>
      </div>
    </aside>
  );
}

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
      <Welcome />
      <section className="entry">
        <div className={'auth-panel' + (signup ? ' create' : '')}>
          <ThemeToggle />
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
                  <p>Enter the recovery code you saved for your {role} account.</p>
                </>
              ) : (
                <>
                  <h1>Welcome back</h1>
                  <p>
                    {student
                      ? 'Sign in to your student workspace.'
                      : admin
                        ? 'Sign in to your admin workspace.'
                        : 'Sign in to your interviewer workspace.'}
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
                      {reset ? 'Reset password' : 'Sign in'}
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
