'use client';

import { useState, useRef, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, LoaderCircle } from 'lucide-react';
import { request, pdf } from '@/lib/api';
import { type Role, topics } from '@/lib/model';
import {
  Email,
  Password,
  ContactFields,
  OrganizationFields,
  ResumeField,
  Availability,
  availability,
} from '@/components/Fields';

const processSteps = {
  student: ['contact', 'education', 'password'],
  interviewer: ['contact', 'work', 'profile', 'topics', 'availability', 'password'],
  admin: ['contact', 'password'],
} as const;

function TopicPicker() {
  const [search, setSearch] = useState('');
  const matches = topics.filter((topic) =>
    topic.toLowerCase().includes(search.trim().toLowerCase())
  );
  return (
    <>
      <input
        type="search"
        placeholder="Find a topic"
        aria-label="Find a topic"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="chips topic-picker" role="group" aria-label="Choose interview topics">
        {topics.map((topic) => (
          <label key={topic} hidden={!matches.includes(topic)}>
            <input type="checkbox" name="topics" value={topic} />
            <span>{topic}</span>
          </label>
        ))}
        {!matches.length && <small role="status">No matches. Try a different topic.</small>}
      </div>
    </>
  );
}

export default function Registration({
  role,
  onBack,
  onComplete,
}: {
  role: Role;
  onBack: () => void;
  onComplete: (code: string) => void;
}) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const steps = processSteps[role];
  const current = steps[step];
  const admin = role === 'admin';
  const interviewer = role === 'interviewer';
  const titles = {
    contact: admin
      ? 'Set up administrator'
      : interviewer
        ? 'Interviewer application'
        : 'Create student account',
    education: 'Education & résumé',
    work: 'Work experience',
    profile: 'Bio & résumé',
    topics: 'Interview topics',
    availability: 'Your availability',
    password: 'Create a password',
  };
  function moveTo(index: number) {
    setError('');
    setStep(index);
    window.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(() => title.current?.focus({ preventScroll: true }));
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    // Keep inactive fields mounted so the selected PDF and other answers survive Back.
    const active = form.querySelector<HTMLElement>('.registration-step:not([hidden])')!;
    setError('');
    for (const field of active.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >('input, textarea, select')) {
      if (!field.reportValidity()) return;
      if (
        'minLength' in field &&
        field.minLength > 0 &&
        field.type !== 'password' &&
        field.value.trim().length < field.minLength
      ) {
        setError(
          'Enter at least ' +
            field.minLength +
            ' characters for ' +
            (field.labels?.[0]?.textContent?.trim() || 'this field') +
            '.'
        );
        field.focus();
        return;
      }
    }
    const f = new FormData(form);
    try {
      if (
        current === 'work' &&
        !/^https:\/\/(www\.)?linkedin\.com\/in\/[a-zA-Z0-9%_-]+\/?$/.test(
          String(f.get('linkedin')).trim()
        )
      )
        throw new Error('Enter a LinkedIn profile starting with https://www.linkedin.com/in/');
      if (current === 'topics' && !f.getAll('topics').length)
        throw new Error('Select at least one interview topic.');
      if (current === 'availability') availability(f);
      if (current === 'profile' || current === 'education') {
        const file = f.get('resume');
        if (
          !(file instanceof File) ||
          !file.size ||
          file.type !== 'application/pdf' ||
          file.size > 2097152
        )
          throw new Error('Choose a PDF up to 2 MB.');
      }
      if (current !== 'password') {
        moveTo(step + 1);
        return;
      }
      if (f.get('password') !== f.get('confirm')) throw new Error('Passwords must match.');
      setBusy(true);
      f.delete('confirm');
      const result = await request<{ recoveryCode: string }>('register', {
        ...Object.fromEntries(f.entries()),
        role,
        resume: await pdf(f.get('resume')),
        ...(interviewer ? { topics: f.getAll('topics'), ...availability(f) } : {}),
      });
      onComplete(result.recoveryCode);
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (ex) {
      setError((ex as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <div className="between step-nav">
        <button
          className="text-link"
          type="button"
          disabled={busy}
          onClick={() => (step ? moveTo(step - 1) : onBack())}
        >
          <ArrowLeft size={16} />
          {step ? 'Back' : 'Back to sign in'}
        </button>
        <span>
          Step {step + 1} of {steps.length}
        </span>
      </div>
      <div className="step-progress" aria-hidden="true">
        {steps.map((key, i) => (
          <span key={key} className={i <= step ? 'filled' : ''} />
        ))}
      </div>
      <h1 ref={title} id="step-heading" tabIndex={-1}>
        {titles[current]}
      </h1>
      <form
        noValidate
        onSubmit={submit}
        onChange={() => {
          if (error) setError('');
        }}
        className="stack registration"
        aria-labelledby="step-heading"
      >
        <fieldset className="registration-step" hidden={current !== 'contact'}>
          <Email />
          {admin ? (
            <>
              <label>
                Your name
                <input name="name" autoComplete="name" minLength={2} maxLength={100} required />
              </label>
              <label>
                One-time setup code
                <input type="password" name="setup" required maxLength={150} autoComplete="off" />
              </label>
            </>
          ) : (
            <ContactFields />
          )}
        </fieldset>
        {role === 'student' && (
          <fieldset className="registration-step" hidden={current !== 'education'}>
            <OrganizationFields student />
            <ResumeField />
          </fieldset>
        )}
        {interviewer && (
          <>
            <fieldset className="registration-step" hidden={current !== 'work'}>
              <OrganizationFields student={false} />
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
                  {['1–2 years', '3–5 years', '6–8 years', '9–12 years', '12+ years'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                LinkedIn profile
                <input
                  type="url"
                  name="linkedin"
                  maxLength={250}
                  placeholder="https://www.linkedin.com/in/…"
                  required
                />
              </label>
            </fieldset>
            <fieldset className="registration-step" hidden={current !== 'profile'}>
              <label>
                Professional bio
                <textarea
                  name="bio"
                  required
                  minLength={20}
                  maxLength={1200}
                  rows={3}
                  placeholder="Describe your experience in at least 20 characters."
                />
              </label>
              <ResumeField />
            </fieldset>
            <fieldset className="registration-step" hidden={current !== 'topics'}>
              <TopicPicker />
            </fieldset>
            <fieldset
              className="registration-step registration-times"
              hidden={current !== 'availability'}
            >
              <Availability />
            </fieldset>
          </>
        )}
        <fieldset className="registration-step" hidden={current !== 'password'}>
          <Password create />
          <Password create name="confirm" label="Confirm password" />
        </fieldset>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        <button type="submit" className="primary" disabled={busy}>
          {busy ? (
            <LoaderCircle className="animate-spin" size={19} />
          ) : (
            <>
              {current !== 'password'
                ? 'Continue'
                : interviewer
                  ? 'Submit application'
                  : 'Create account'}
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>
    </>
  );
}
