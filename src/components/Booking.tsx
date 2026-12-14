'use client';
import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  CalendarClock,
  CalendarX,
  Download,
  Video,
  Star,
  CheckCircle2,
} from 'lucide-react';
import {
  type Booking,
  type Summary,
  dates,
  slotKey,
  dateLabel,
  durations,
  hourLabel,
  statusLabels,
  money,
} from '@/lib/model';
export type Act = (path: string, data: object, message: string) => Promise<boolean>;

export function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="panel empty">
      <CalendarX size={36} />
      <h2>{title}</h2>
      <p>{detail}</p>
    </div>
  );
}
export function Scheduler({ data, act }: { data: Summary; act: Act }) {
  const [topic, choose] = useState(''),
    [id, select] = useState(''),
    [minutes, duration] = useState(30),
    [date, day] = useState(''),
    [hour, time] = useState(0);
  const [done, setDone] = useState(false);
  const options = [...new Set(data.people.flatMap((p) => p.topics))].sort();
  const mentors = data.people.filter((p) => p.topics.includes(topic));
  const person = mentors.find((p) => p.id === id);
  const amount = data.plan.enabled ? (data.plan.price * minutes) / 10 : 0;
  function slots(d: string) {
    return (
      person?.hours.filter((h) => {
        const t = slotKey(d, h);
        return (
          Date.parse(t) > Date.now() + 3600000 &&
          !data.slots[id]?.includes(t) &&
          !data.slots.mine?.includes(t)
        );
      }) || []
    );
  }
  const days = dates().filter(
    (d) => person?.days.includes(new Date(d).getUTCDay()) && slots(d).length
  );
  if (done)
    return (
      <div className="panel narrow stack">
        <CheckCircle2 size={34} className="text-success" />
        <h2>Request sent</h2>
        <p>
          You’ll see a notification here when the interviewer responds.{' '}
          {amount ? 'Pay only after acceptance.' : 'There is no payment for this booking.'}
        </p>
        <a className="primary" href="/student-dashboard?tab=upcoming">
          View my bookings
        </a>
      </div>
    );
  if (!options.length)
    return (
      <Empty
        title="No interviewers available yet"
        detail="Interview topics and times appear here once an admin approves an interviewer."
      />
    );
  return (
    <form
      className="panel narrow stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await act('book', { id, topic, date, hour, minutes, amount }, 'Interview requested'))
          setDone(true);
      }}
    >
      <h2>Choose your interview</h2>
      <label>
        Topic
        <select
          value={topic}
          required
          onChange={(e) => {
            choose(e.target.value);
            select('');
            day('');
            time(0);
          }}
        >
          <option value="">Select a topic</option>
          {options.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      {topic && (
        <label>
          Interviewer
          <select
            required
            value={id}
            onChange={(e) => {
              select(e.target.value);
              day('');
              time(0);
            }}
          >
            <option value="">Select an interviewer</option>
            {mentors.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.org}
              </option>
            ))}
          </select>
        </label>
      )}
      {person && (
        <>
          <div className="panel">
            <h3>
              {person.designation} at {person.org}
            </h3>
            <p>
              {person.experience} experience · {person.bio}
            </p>
          </div>
          <label>
            Duration
            <select value={minutes} onChange={(e) => duration(Number(e.target.value))}>
              {durations.map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </select>
          </label>
          {days.length ? (
            <label>
              Available dates · India time
              <select
                value={date}
                required
                onChange={(e) => {
                  day(e.target.value);
                  time(0);
                }}
              >
                <option value="">Select a date</option>
                {days.map((d) => (
                  <option value={d} key={d}>
                    {new Date(d).toLocaleDateString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      weekday: 'long',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>No open times in the next 14 days. Try a different interviewer.</p>
          )}
          {date && days.includes(date) && (
            <fieldset>
              <legend>Start time · IST</legend>
              <div className="chips">
                {slots(date).map((h) => (
                  <label key={h}>
                    <input
                      type="radio"
                      name="hour"
                      required
                      checked={h === hour}
                      onChange={() => time(h)}
                    />
                    <span>{hourLabel(h)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {date && hour > 0 && days.includes(date) && slots(date).includes(hour) && (
            <>
              <div className="panel">
                <div className="between">
                  <strong>
                    {topic} · {minutes} min
                  </strong>
                  <strong>{money(amount)}</strong>
                </div>
                <p>{dateLabel(slotKey(date, hour))}</p>
                <p>
                  Your résumé will be shared with {person.name}.{' '}
                  {amount
                    ? 'Pay via UPI after acceptance. An admin will verify your transfer.'
                    : 'No payment required.'}
                </p>
              </div>
              <button className="primary">
                Request interview <ArrowRight size={17} />
              </button>
            </>
          )}
        </>
      )}
    </form>
  );
}

function Transfer({ b, submit }: { b: Booking; submit: (form: FormData) => void }) {
  const url =
    'upi://pay?' +
    new URLSearchParams({
      pa: b.upi,
      pn: b.payee,
      am: String(b.amount),
      cu: 'INR',
      tn: 'Rock Interviews ' + b.id.slice(0, 8),
    })
      .toString()
      .replaceAll('+', '%20');
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      <h3>Pay {money(b.amount)} via UPI</h3>
      <div className="row">
        <div className="bg-white rounded-xl p-3">
          <QRCodeSVG value={url} size={138} />
        </div>
        <div>
          <strong>{b.payee}</strong>
          <p>{b.upi}</p>
        </div>
      </div>
      <a className="primary" href={url}>
        Open UPI app
      </a>
      <small>
        Check the recipient in your UPI app. If you already paid, submit the reference only. Never
        share your UPI PIN.
      </small>
      <label>
        UPI reference (UTR)
        <input
          required
          name="reference"
          inputMode="numeric"
          pattern="[0-9]{12}"
          maxLength={12}
          placeholder="12 digits"
        />
      </label>
      <button className="secondary">Submit for verification</button>
    </form>
  );
}
export function Interview({ b, data, act }: { b: Booking; data: Summary; act: Act }) {
  const student = data.user.role === 'student',
    mentor = data.user.role === 'interviewer',
    admin = data.user.role === 'admin';
  const [open, toggle] = useState(false);
  const change = (action: string, more: object = {}) =>
    act('booking', { id: b.id, action, ...more }, 'Booking updated');
  return (
    <article className="panel stack session">
      <div className="interview-row">
        <div className="row">
          <div className="date-tile">
            <small>
              {new Date(b.starts).toLocaleDateString('en-IN', {
                timeZone: 'Asia/Kolkata',
                month: 'short',
              })}
            </small>
            <strong>
              {new Date(b.starts).toLocaleDateString('en-IN', {
                timeZone: 'Asia/Kolkata',
                day: 'numeric',
              })}
            </strong>
          </div>
          <div>
            <h2>{b.topic}</h2>
            <p>
              {admin
                ? b.candidate + ' with ' + b.mentor
                : student
                  ? 'With ' + b.mentor
                  : 'With ' + b.candidate}
            </p>
          </div>
        </div>
        <div className="session-time">
          <div className="row">
            <CalendarClock size={16} />
            <strong>
              {new Date(b.starts).toLocaleTimeString('en-IN', {
                timeZone: 'Asia/Kolkata',
                hour: 'numeric',
                minute: '2-digit',
              })}{' '}
              IST · {b.minutes} min
            </strong>
          </div>
          <small>
            {new Date(b.starts).toLocaleDateString('en-IN', {
              timeZone: 'Asia/Kolkata',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}{' '}
            · #{b.id.slice(0, 8)}
          </small>
        </div>
        <div className="session-state">
          <span className={'pill ' + b.state}>{statusLabels[b.state]}</span>
          <strong>
            {money(b.amount)} {b.paid ? '· Paid' : ''}
          </strong>
        </div>
        {student && b.state === 'requested' && (
          <button
            className="secondary"
            onClick={() => {
              if (confirm('Cancel this interview request?')) change('cancel');
            }}
          >
            Cancel request
          </button>
        )}
        {b.state === 'scheduled' && b.meeting && (
          <a className="primary" href={b.meeting} target="_blank" rel="noopener noreferrer">
            <Video size={18} />
            Join meeting
          </a>
        )}
      </div>
      {mentor &&
        b.resume &&
        ['requested', 'accepted', 'checking', 'scheduled'].includes(b.state) && (
          <a href={'/api/v1/resume/' + b.student} className="row text-sm">
            <Download size={15} />
            Candidate résumé
          </a>
        )}
      {b.state === 'requested' && mentor && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            change('accept', { meeting: new FormData(e.currentTarget).get('meeting') });
          }}
        >
          <label>
            Meeting link
            <input type="url" name="meeting" required placeholder="Google Meet, Zoom or Teams" />
          </label>
          <div className="row">
            <button className="primary">Accept request</button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                if (confirm('Decline this request?')) change('decline');
              }}
            >
              Decline
            </button>
          </div>
        </form>
      )}
      {b.state === 'accepted' && student && (
        <Transfer b={b} submit={(f) => change('pay', { reference: f.get('reference') })} />
      )}
      {b.state === 'checking' && student && (
        <p>Reference {b.reference} is under review. Please don’t pay again.</p>
      )}
      {b.state === 'checking' && admin && (
        <div className="panel stack">
          <h3>Check your bank statement first</h3>
          <p>
            {b.payee} · {b.upi} · {money(b.amount)}
          </p>
          <strong>Reference {b.reference}</strong>
          <div className="row">
            <button
              className="primary"
              onClick={() => {
                if (
                  confirm(
                    'Did you confirm receipt of ' +
                      money(b.amount) +
                      ' for reference ' +
                      b.reference +
                      ' in your bank statement?'
                  )
                )
                  change('verify');
              }}
            >
              Confirm receipt
            </button>
            <button
              className="danger"
              onClick={() => {
                if (confirm('Reject this reference and let the student correct it?'))
                  change('reject');
              }}
            >
              Reject reference
            </button>
          </div>
        </div>
      )}
      {student && b.state === 'accepted' && (
        <div>
          <button
            className="secondary"
            onClick={() => {
              if (
                confirm('Cancel this interview? If you already paid, submit the reference instead.')
              )
                change('cancel');
            }}
          >
            Cancel request
          </button>
        </div>
      )}

      {mentor &&
        b.state === 'scheduled' &&
        (Date.now() >= Date.parse(b.starts) + b.minutes * 60000 ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              change('finish', { score: Number(f.get('score')), feedback: f.get('feedback') });
            }}
          >
            <label>
              Readiness score out of 10
              <input required type="number" min={1} max={10} name="score" />
            </label>
            <label>
              Feedback
              <textarea
                required
                minLength={20}
                maxLength={5000}
                name="feedback"
                placeholder="Strengths, areas to improve and next steps"
                rows={4}
              />
            </label>
            <button className="primary">Complete interview and send feedback</button>
          </form>
        ) : (
          <small>Feedback opens after the session ends.</small>
        ))}
      {b.feedback && (
        <div className="panel">
          <h3>Feedback · {b.score}/10</h3>
          <p>{b.feedback}</p>
          <a
            className="text-link"
            download={'Feedback-' + b.id.slice(0, 8) + '.txt'}
            href={
              'data:text/plain;charset=utf-8,' +
              encodeURIComponent(
                [b.topic, b.mentor, dateLabel(b.starts), b.score + '/10', b.feedback].join('\n')
              )
            }
          >
            Download report
          </a>
        </div>
      )}
      {b.rating ? (
        <div>
          <h3 className="row">
            <Star size={16} /> Review · {b.rating}/5
          </h3>
          <p>{b.review}</p>
        </div>
      ) : (
        student &&
        b.state === 'completed' &&
        (open ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              change('review', { rating: Number(f.get('rating')), review: f.get('review') });
            }}
          >
            <label>
              Rating
              <select name="rating">
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5
                  </option>
                ))}
              </select>
            </label>
            <label>
              Your review
              <textarea name="review" required minLength={2} maxLength={1500} />
            </label>
            <button className="primary">Submit review</button>
          </form>
        ) : (
          <button className="secondary" onClick={() => toggle(true)}>
            Leave a review
          </button>
        ))
      )}
    </article>
  );
}
