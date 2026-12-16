'use client';
import { Calendar, dayLabel, indiaDate } from './Calendar';
import { useRef, useState, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  ArrowLeft,
  Clock3,
  CalendarDays,
  CalendarX,
  type LucideIcon,
  CircleCheck,
  Sparkle,
  UsersRound,
  ClipboardList,
  Timer,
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

export function Empty({
  title,
  detail,
  icon: Icon = CalendarX,
  children,
}: {
  title: string;
  detail: string;
  icon?: LucideIcon;
  children?: ReactNode;
}) {
  return (
    <div className="panel empty">
      <div className="empty-art" aria-hidden="true">
        <span>
          <Icon size={28} />
        </span>
        <Sparkle size={14} />
        <Sparkle size={10} />
      </div>
      <div>
        <h2>{title}</h2>
        <p>{detail}</p>
      </div>
      {children}
    </div>
  );
}
export function Scheduler({ data, act, mentorId }: { data: Summary; act: Act; mentorId: string }) {
  const [requestedId, requestedTopic] = mentorId.split(':');
  const match = data.people.find((p) => p.id === requestedId);
  const matching = data.people.filter((p) => p.topics.includes(requestedTopic));
  const chosenTopic =
    matching.length && !requestedId
      ? requestedTopic
      : match?.topics.includes(requestedTopic)
        ? requestedTopic
        : match?.topics[0] || '';
  const [topic, choose] = useState(chosenTopic),
    [id, select] = useState(
      match?.id || (chosenTopic && matching.length === 1 ? matching[0].id : '')
    ),
    [minutes, duration] = useState(30),
    [date, day] = useState(''),
    [hour, time] = useState(0);
  const [done, setDone] = useState(false);
  const [step, setStep] = useState(1);
  const progress = useRef<HTMLDivElement>(null);
  function advance(next: number) {
    setStep(next);
    requestAnimationFrame(() => {
      const nav = progress.current;
      nav?.closest('.workspace')?.scrollTo(0, 0);
      nav
        ?.querySelector<HTMLButtonElement>('[aria-current="step"]')
        ?.focus({ preventScroll: true });
    });
  }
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
  const range = dates();
  const days = range.filter(
    (d) => person?.days.includes(new Date(d).getUTCDay()) && slots(d).length
  );
  if (done)
    return (
      <div className="panel stack booking-sent">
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
        icon={UsersRound}
        title="No interviewers available yet"
        detail="Interview topics and times appear here once an admin approves an interviewer."
      />
    );
  const current = days.includes(date) ? date : days[0] || '';
  const ready = !!person && !!current && current === date && slots(current).includes(hour);
  // If a refresh took a selected slot, return to the earliest step that needs attention.
  const currentStep = !person ? 1 : step === 3 && !ready ? 2 : step;
  return (
    <form
      className="schedule-grid"
      data-step={currentStep}
      onSubmit={async (e) => {
        e.preventDefault();
        if (progress.current?.getClientRects().length && currentStep !== 3) {
          if (currentStep === 1 && person) advance(2);
          else if (currentStep === 2 && ready) advance(3);
          return;
        }
        if (
          ready &&
          (await act('book', { id, topic, date, hour, minutes, amount }, 'Interview requested'))
        ) {
          progress.current?.closest('.workspace')?.scrollTo(0, 0);
          setDone(true);
        }
      }}
    >
      <div className="booking-progress" role="group" aria-label="Booking steps" ref={progress}>
        {['Details', 'Date & time', 'Review'].map((name, i) => (
          <button
            key={name}
            type="button"
            disabled={i === 1 ? !person : i === 2 && !ready}
            aria-current={currentStep === i + 1 ? 'step' : undefined}
            onClick={() => advance(i + 1)}
          >
            <span>{i < currentStep - 1 ? <CircleCheck size={16} /> : i + 1}</span>
            {name}
          </button>
        ))}
      </div>
      <section className="panel stack booking-details">
        <h2>
          <span className={'step' + (person ? ' complete' : '')}>
            {person ? <CircleCheck size={18} /> : 1}
          </span>{' '}
          Interview details
        </h2>
        <label>
          Topic
          {requestedTopic && !requestedId && !matching.length && !topic && (
            <span className="topic-notice" role="status">
              No interviewer currently offers {requestedTopic}. Choose another topic below.
            </span>
          )}
          <select
            value={topic}
            required
            onChange={(e) => {
              const next = e.target.value;
              choose(next);
              const choices = data.people.filter((p) => p.topics.includes(next));
              select(
                choices.some((p) => p.id === id) ? id : choices.length === 1 ? choices[0].id : ''
              );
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
        <label>
          Interviewer
          <select
            required
            value={id}
            disabled={!topic}
            onChange={(e) => {
              select(e.target.value);
              day('');
              time(0);
            }}
          >
            <option value="">{topic ? 'Select an interviewer' : 'Choose a topic first'}</option>
            {mentors.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.org}
              </option>
            ))}
          </select>
        </label>
        {person && (
          <div className="mentor-bio">
            <h3>
              <span className="portrait">{person.name.slice(0, 1).toUpperCase()}</span>
              <span>
                {person.name}
                <small>
                  {person.designation} at {person.org}
                </small>
              </span>
            </h3>
            <p>
              {person.experience} experience · {person.bio}
            </p>
          </div>
        )}
        <fieldset>
          <legend>
            <Timer size={16} />
            Duration
          </legend>
          <div className="chips duration">
            {durations.map((m) => (
              <label key={m}>
                <input
                  type="radio"
                  name="minutes"
                  checked={minutes === m}
                  onChange={() => duration(m)}
                />
                <span>{m} min</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="booking-next">
          <div className="between">
            <span>Session price</span>
            <strong>{money(amount)}</strong>
          </div>
          <button className="primary" type="button" disabled={!person} onClick={() => advance(2)}>
            Choose date &amp; time <ArrowRight size={17} />
          </button>
        </div>
      </section>
      <section className="panel stack booking-time">
        <h2>
          <span className={'step' + (ready ? ' complete' : '')}>
            {ready ? <CircleCheck size={18} /> : 2}
          </span>{' '}
          Date &amp; time
        </h2>
        <div className="booking-next">
          <button type="button" className="text-link" onClick={() => advance(1)}>
            <ArrowLeft size={16} />
            {topic} · {person?.name} · {minutes} min
          </button>
        </div>
        <Calendar
          key={id + ':' + days[0]}
          selected={current}
          onSelect={(d) => {
            day(d);
            time(0);
          }}
          marked={days}
          enabled={days}
          range={range}
        />
        {!person ? (
          <p>Select an interviewer to see available dates.</p>
        ) : days.length ? (
          <fieldset>
            <legend>{dayLabel(current)} · IST</legend>
            <div className="chips slot-options">
              {slots(current).map((h) => (
                <label key={h}>
                  <input
                    name="hour"
                    type="radio"
                    required
                    checked={ready && hour === h}
                    onChange={() => {
                      day(current);
                      time(h);
                    }}
                  />
                  <span>{hourLabel(h)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <p>No open times in the next 14 days. Try another interviewer.</p>
        )}
        <div className="booking-next">
          <button type="button" disabled={!ready} className="primary" onClick={() => advance(3)}>
            Review request <ArrowRight size={17} />
          </button>
        </div>
      </section>
      <section className="panel stack request-summary" aria-label="Interview summary">
        <h2>
          <ClipboardList size={19} /> Review request
        </h2>
        <dl>
          <div>
            <dt>Topic</dt>
            <dd>{topic || '—'}</dd>
          </div>
          <div>
            <dt>Interviewer</dt>
            <dd>{person?.name || '—'}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{current ? dayLabel(current) : '—'}</dd>
          </div>
          <div>
            <dt>Start time</dt>
            <dd>{ready ? hourLabel(hour) + ' IST' : '—'}</dd>
          </div>
          <div>
            <dt>Duration</dt>
            <dd>{minutes} min</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{money(amount)}</dd>
          </div>
        </dl>
        <p>
          {person && data.user.resume
            ? 'Your résumé will be shared with ' + person.name + '. '
            : ''}
          {amount
            ? 'Pay via UPI after acceptance. An admin will verify your transfer.'
            : 'No payment required.'}
        </p>
        <div className="booking-next">
          <button type="button" className="text-link" onClick={() => advance(2)}>
            <ArrowLeft size={16} /> Change date or time
          </button>
        </div>
        <button type="submit" disabled={!ready} className="primary">
          Request interview <ArrowRight size={17} />
        </button>
      </section>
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
    <article className="panel stack session" data-state={b.state}>
      <div className="session-head">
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
              : 'With ' + (student ? b.mentor : b.candidate)}
          </p>
        </div>
        <div className="session-label">
          <span className={'pill ' + b.state}>{statusLabels[b.state]}</span>
          <small>#{b.id.slice(0, 8)}</small>
        </div>
      </div>
      <div className="session-meta">
        <span>
          <CalendarDays size={16} />
          {dayLabel(indiaDate(Date.parse(b.starts)))}
        </span>
        <span>
          <Clock3 size={16} />
          {new Date(b.starts).toLocaleTimeString('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: 'numeric',
            minute: '2-digit',
          })}{' '}
          IST · {b.minutes} min
        </span>
        <strong>
          {money(b.amount)} {b.paid ? '· Paid' : ''}
        </strong>
      </div>
      <div className="session-buttons">
        {mentor &&
          b.resume &&
          ['requested', 'accepted', 'checking', 'scheduled'].includes(b.state) && (
            <a href={'/api/v1/resume/' + b.student} className="secondary">
              <Download size={15} />
              Candidate résumé
            </a>
          )}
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
            <Video size={17} /> Join meeting
          </a>
        )}
      </div>
      {b.state === 'requested' && mentor && (
        <form
          className="stack accept-request"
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
        <div className="report">
          <h3>
            Feedback <span>{b.score}/10</span>
          </h3>
          {b.score != null && (
            <div aria-hidden="true" className="score-meter">
              {Array.from({ length: 10 }, (_, n) => (
                <i key={n} className={n < Number(b.score) ? 'filled' : ''} />
              ))}
            </div>
          )}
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
            <Download size={15} /> Download report
          </a>
        </div>
      )}
      {b.rating ? (
        <div>
          <h3 className="row rating">
            Student review
            <span className="rating-stars" aria-label={b.rating + ' out of 5'}>
              {Array.from({ length: 5 }, (_, i) => (
                <Star
                  key={i}
                  aria-hidden="true"
                  size={15}
                  fill={i < b.rating ? 'currentColor' : 'none'}
                />
              ))}
            </span>
            <small>{b.rating}/5</small>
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
