'use client';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { useState } from 'react';
import { weekdays, hourLabel, hours, type Person } from '@/lib/model';
export function Password({
  label = 'Password',
  name = 'password',
  create = false,
}: {
  label?: string;
  name?: string;
  create?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={name}>{label}</label>
      <div className="with-icon">
        <LockKeyhole size={18} />
        <input
          name={name}
          id={name}
          type={show ? 'text' : 'password'}
          required
          autoComplete={create ? 'new-password' : 'current-password'}
          minLength={create ? 10 : 1}
          maxLength={160}
          placeholder={create ? 'At least 10 characters' : 'Enter your password'}
        />
        <button
          type="button"
          aria-label={show ? 'Hide ' + label.toLowerCase() : 'Show ' + label.toLowerCase()}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
    </div>
  );
}
export function Email({ adminLogin = false }: { adminLogin?: boolean }) {
  return (
    <div>
      <label htmlFor="email">{adminLogin ? 'Admin username or email' : 'Email address'}</label>
      <div className="with-icon">
        <Mail size={18} />
        <input
          id="email"
          name="email"
          type={adminLogin ? 'text' : 'email'}
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={254}
          placeholder={adminLogin ? 'Admin username or email' : 'Enter your email'}
          autoComplete="username"
        />
      </div>
    </div>
  );
}
export function Availability({ user }: { user?: Person }) {
  return (
    <>
      <fieldset>
        <legend>Available days</legend>
        <div className="chips">
          {weekdays.map((d, i) => (
            <label key={d}>
              <input
                name="days"
                type="checkbox"
                defaultChecked={user?.days.includes(i)}
                value={i}
              />
              <span>{d}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Start times · India time (IST)</legend>
        <div className="chips">
          {hours.map((h) => (
            <label key={h}>
              <input
                type="checkbox"
                name="hours"
                value={h}
                defaultChecked={user?.hours.includes(h)}
              />
              <span>{hourLabel(h)}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
export function availability(f: FormData) {
  const days = f.getAll('days').map(Number),
    hours = f.getAll('hours').map(Number);
  if (!days.length || !hours.length) throw new Error('Select at least one day and one start time.');
  return { days, hours };
}
type ProfileFields = { student: boolean; user?: Person };

export function ContactFields({ user }: { user?: Person }) {
  const verified = user?.role === 'interviewer';
  return (
    <>
      <label>
        Full name
        <input
          required
          name="name"
          autoComplete="name"
          defaultValue={user?.name}
          readOnly={verified}
          minLength={2}
          maxLength={100}
        />
      </label>
      <label>
        Mobile number
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="Include country code"
          defaultValue={user?.phone}
          required
          pattern="[+]?[0-9]{10,15}"
          title="Use 10 to 15 digits, for example +91 followed by your mobile number."
        />
      </label>
    </>
  );
}

export function OrganizationFields({ student, user }: ProfileFields) {
  const verified = user?.role === 'interviewer';
  return (
    <>
      <label>
        {student ? 'College or university' : 'Company'}
        <input
          name="org"
          required
          defaultValue={user?.org}
          readOnly={verified}
          minLength={2}
          maxLength={100}
        />
      </label>
      {student && (
        <label>
          Graduation year
          <input
            name="year"
            type="number"
            min="1950"
            max={new Date().getFullYear() + 10}
            defaultValue={user?.year}
            required
          />
        </label>
      )}
    </>
  );
}

export function ResumeField({ user }: { user?: Person }) {
  return (
    <>
      <label>
        {user ? 'Replace résumé' : 'Résumé'} <small>PDF up to 2 MB</small>
        <input name="resume" type="file" required={!user} accept="application/pdf" />
      </label>
      <small>Admins and interviewers assigned to your requests can download your résumé.</small>
    </>
  );
}

export function Details({ student, user }: ProfileFields) {
  return (
    <>
      <ContactFields user={user} />
      <OrganizationFields student={student} user={user} />
      <ResumeField user={user} />
    </>
  );
}
