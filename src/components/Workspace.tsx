'use client';
import { useState, useEffect, useCallback, useRef, type ReactNode, type FormEvent } from 'react';
import {
  Bell,
  Activity,
  RotateCcw,
  Search,
  Plus,
  Download,
  Trash2,
  LoaderCircle,
  ArrowUpRight,
  Wallet,
  CalendarDays,
  ChevronRight,
  UserRound,
  LockKeyhole,
  BellRing,
  CheckCheck,
  ShieldCheck,
  Building2,
  CalendarClock,
  ArrowRight,
  CircleCheck,
  SearchX,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import dynamic from 'next/dynamic';
import type { ResumeCache } from './ResumeStudio';
import { request, pdf } from '@/lib/api';
import { homes, type Person, type Summary, dateLabel, statusLabels } from '@/lib/model';
import { Details, Password } from './Fields';
import { type Act, Empty, Interview, Scheduler } from './Booking';
import WorkspaceNav, { icons, labels, workspaceTab, initials } from './WorkspaceNav';
import { Agenda, CompactAgenda, AvailabilityEditor, dayLabel, indiaDate } from './Calendar';
import { BookingBreakdown, ResultsStrip } from './InterviewInsights';
import { RecoverySettings } from './Recovery';

const ResumeStudio = dynamic(() => import('./ResumeStudio'), {
  loading: () => (
    <div className="panel" role="status">
      Opening résumé studio…
    </div>
  ),
});

function Applicant({ p, act }: { p: Person; act: Act }) {
  return (
    <article className="panel stack directory-entry">
      <div className="identity">
        <span className="portrait">{initials(p.name)}</span>
        <div>
          <h2>{p.name}</h2>
          <p>{p.email}</p>
        </div>
        <span className={'pill capitalize ' + p.status}>{p.status}</span>
      </div>
      <div>
        <h3>
          <Building2 size={16} />
          {[p.designation, p.org, p.experience, p.year].filter(Boolean).join(' · ')}
        </h3>
        {p.bio && <p>{p.bio}</p>}
        {!!p.topics.length && (
          <div className="row open-times">
            {p.topics.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        )}
      </div>
      <div className="row">
        {p.linkedin && (
          <a className="secondary" href={p.linkedin} target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
        )}
        {p.resume && (
          <a className="secondary" href={'/api/v1/resume/' + p.id}>
            <Download size={16} />
            Résumé
          </a>
        )}
      </div>
      {p.status === 'pending' && (
        <div className="row">
          {['active', 'rejected'].map((status) => (
            <button
              key={status}
              className={status === 'active' ? 'primary' : 'danger'}
              onClick={() => {
                if (
                  confirm(
                    (status === 'active' ? 'Approve ' : 'Decline ') +
                      p.name +
                      ' after reviewing their profile?'
                  )
                )
                  act('application', { id: p.id, status }, 'Application reviewed');
              }}
            >
              {status === 'active' ? 'Approve' : 'Decline'}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
function Account({ user, act }: { user: Person; act: Act }) {
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await act(
        'profile',
        { ...Object.fromEntries(f), resume: await pdf(f.get('resume')) },
        'Profile saved'
      );
    } catch (ex) {
      toast.error((ex as Error).message);
    }
  }
  return (
    <div className="stack">
      <div className="panel identity account-identity">
        <span className="portrait">{initials(user.name)}</span>
        <div>
          <h2>{user.name}</h2>
          <p>{user.email}</p>
        </div>
        <span className="pill capitalize">
          <ShieldCheck size={15} />
          {user.role}
        </span>
      </div>
      <div className="account-grid">
        {user.role !== 'admin' && (
          <form onSubmit={save} className="panel stack">
            <h2>
              <UserRound size={18} />
              Profile
            </h2>
            <Details student={user.role === 'student'} user={user} />
            {user.resume && <a href={'/api/v1/resume/' + user.id}>Download my résumé</a>}
            {user.role === 'student' && (
              <a href="/student-dashboard?tab=resume">
                Edit résumé, choose a template or check ATS score
              </a>
            )}
            <button className="primary">Save profile</button>
          </form>
        )}
        <div className={user.role === 'admin' ? 'contents' : 'stack'}>
          <form
            className="panel stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const f = new FormData(form);
              if (f.get('password') !== f.get('confirm'))
                return toast.error('Passwords must match.');
              if (
                await act(
                  'password',
                  { current: f.get('current'), password: f.get('password') },
                  'Password changed. Other sessions signed out.'
                )
              )
                form.reset();
            }}
          >
            <h2>
              <LockKeyhole size={18} />
              Change password
            </h2>
            <Password name="current" label="Current password" />
            <Password create label="New password" />
            <Password name="confirm" create label="Confirm password" />
            <button className="secondary">Change password</button>
          </form>
          <RecoverySettings />
        </div>
      </div>
    </div>
  );
}
function Payments({ data, act }: { data: Summary; act: Act }) {
  const [enabled, enable] = useState(data.plan.enabled);
  return (
    <form
      className="panel stack payment-settings"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        if (
          !confirm(
            enabled
              ? 'Enable direct payments to ' + f.get('upi') + ' for new bookings?'
              : 'Allow new bookings for free?'
          )
        )
          return;
        if (
          await act(
            'settings',
            {
              enabled,
              price: Number(f.get('price')),
              upi: f.get('upi'),
              payee: f.get('payee'),
              current: f.get('current'),
            },
            'Settings saved'
          )
        )
          (form.elements.namedItem('current') as HTMLInputElement).value = '';
      }}
    >
      <h2>
        <Wallet size={19} />
        Payment preferences
      </h2>
      <p>
        New bookings are {data.plan.enabled ? 'paid via UPI' : 'free'}. Existing requests keep their
        original price and recipient.
      </p>
      <label className="payment-mode">
        <input
          type="checkbox"
          role="switch"
          checked={enabled}
          onChange={(e) => enable(e.target.checked)}
          className="mr-2"
        />{' '}
        Enable direct UPI payments
      </label>
      <label>
        Payee name
        <input name="payee" defaultValue={data.plan.payee} maxLength={80} required={enabled} />
      </label>
      <label>
        Public UPI ID
        <input
          name="upi"
          placeholder="name@bank"
          defaultValue={data.plan.upi}
          maxLength={100}
          required={enabled}
        />
      </label>
      <label>
        Total price per 10 minutes (₹)
        <input
          type="number"
          min={1}
          max={10000}
          name="price"
          required
          defaultValue={data.plan.price}
        />
      </label>
      <small>
        Students pay this recipient directly after the interviewer accepts. Verify the reference,
        recipient and actual credit in your bank statement before confirming. No taxes or fees are
        added automatically.
      </small>
      <Password name="current" label="Confirm admin password" />
      <button className="primary">Save payment settings</button>
    </form>
  );
}
function ListTools({
  placeholder,
  query,
  changeQuery,
  filter,
}: {
  placeholder: string;
  query: string;
  changeQuery: (text: string) => void;
  filter?: { states: string[]; selected: string; select: (status: string) => void };
}) {
  const filtering = query || filter?.selected;
  return (
    <div className="toolbar">
      <div className="with-icon">
        <Search size={17} />
        <input
          type="search"
          aria-label={placeholder}
          placeholder={placeholder}
          value={query}
          onChange={(event) => changeQuery(event.target.value)}
        />
      </div>
      {filter && (filter.states.length > 1 || filter.selected) && (
        <select
          aria-label="Filter by status"
          value={filter.selected}
          onChange={(event) => filter.select(event.target.value)}
        >
          <option value="">All statuses</option>
          {filter.states.map((state) => (
            <option key={state} value={state}>
              {statusLabels[state]}
            </option>
          ))}
        </select>
      )}
      {filtering && (
        <button
          type="button"
          className="secondary reset-filters"
          onClick={() => {
            changeQuery('');
            filter?.select('');
          }}
        >
          <RotateCcw size={16} /> Reset
        </button>
      )}
    </div>
  );
}

function OverviewLinks({ data }: { data: Summary }) {
  const { user, people } = data;
  const home = homes[user.role];
  if (user.role === 'student') {
    const topics = [...new Set(people.flatMap((person) => person.topics))].sort().slice(0, 6);
    if (!topics.length) return null;
    return (
      <section className="panel shortcuts">
        <h2>Explore topics</h2>
        <div className="row">
          {topics.map((topic) => (
            <a key={topic} href={'/student-interview-booking?topic=' + encodeURIComponent(topic)}>
              {topic}
              <ArrowUpRight size={14} />
            </a>
          ))}
        </div>
      </section>
    );
  }
  const admin = user.role === 'admin';
  return (
    <section className="panel shortcuts">
      <h2>{admin ? 'People' : 'Your weekly schedule'}</h2>
      <div className="row">
        {admin ? (
          ['students', 'interviewers'].map((k) => {
            const Icon = icons[k];
            return (
              <a key={k} href={home + '?tab=' + k}>
                <Icon size={16} />
                {labels[k]}{' '}
                <b>{people.filter((p) => p.role + 's' === k && p.status !== 'pending').length}</b>
                <ArrowUpRight size={14} />
              </a>
            );
          })
        ) : (
          <a href={home + '?tab=availability'}>
            <CalendarClock size={16} />
            {user.days.length} {user.days.length === 1 ? 'day' : 'days'} ·{' '}
            {user.days.length * user.hours.length} weekly slots
            <ArrowUpRight size={14} />
          </a>
        )}
      </div>
    </section>
  );
}

function Content({
  tab,
  data,
  act,
  filter,
  resumeCache,
}: {
  resumeCache: ResumeCache;
  tab: string;
  data: Summary;
  act: Act;
  filter: string;
}) {
  const { user, bookings, notices, people } = data;
  const [query, changeQuery] = useState(filter);
  const results = useRef<HTMLDivElement>(null);
  const [date, pick] = useState('');
  const [selected, select] = useState('');
  const keyword = query.trim().toLowerCase();
  const matches = (...values: string[]) => values.join(' ').toLowerCase().includes(keyword);
  const admin = user.role === 'admin',
    student = user.role === 'student';
  const active = bookings.filter((b) =>
    ['requested', 'scheduled', 'accepted', 'checking'].includes(b.state)
  );
  const pending = people.filter((p) => p.status === 'pending');
  const today = indiaDate();
  const todayCount = active.filter((b) => indiaDate(Date.parse(b.starts)) === today).length;
  const nextDay = active
    .map((b) => indiaDate(Date.parse(b.starts)))
    .filter((d) => d > today)
    .sort()[0];
  const scheduleNote = todayCount
    ? todayCount + (todayCount === 1 ? ' interview today' : ' interviews today')
    : nextDay
      ? 'Next interview · ' + dayLabel(nextDay)
      : '';
  const requests = active.filter((b) => b.state === 'requested').length;
  const summary =
    admin && pending.length
      ? pending.length +
        (pending.length === 1 ? ' application awaits review' : ' applications await review')
      : user.role === 'interviewer' && requests
        ? requests + (requests === 1 ? ' new request' : ' new requests') + ' to review'
        : scheduleNote;
  function page(children: ReactNode, total?: number, found = total) {
    const role = user.role,
      home = homes[role],
      Icon = icons[tab];
    const hints: Record<string, string> = {
      overview: admin
        ? 'Review applications, bookings and payments.'
        : student
          ? 'Keep track of your interviews and feedback.'
          : 'Manage your requests and upcoming sessions.',
      book: 'Choose a topic, interviewer and time. All times are in IST.',
      availability: 'Set your weekly hours and preview the next 14 days.',
      requests: 'Review student requests and add a meeting link when you accept.',
      upcoming: admin
        ? 'Track interview requests, schedules and outcomes.'
        : 'Manage your requests and scheduled interviews.',
      history: 'Review previous interviews and cancelled requests.',
      payments: admin
        ? 'Check transfer references against your bank records.'
        : 'Track payment status for your interviews.',
      feedback: student
        ? 'Review your scores and download interviewer feedback.'
        : 'Share scores and feedback after each interview.',
      reviews: student
        ? 'Rate your completed interviews and share your experience.'
        : 'Read student ratings and comments.',
      approvals: 'Review interviewer profiles before approving access.',
      students: 'Find registered students and view their profiles.',
      interviewers: 'Find interviewers by name, organization or topic.',
      profile: 'Manage your profile, password and recovery code.',
      resume: 'Edit a private draft, check your ATS score and update your profile PDF.',
      settings: 'Manage pricing and the recipient for new transfers.',
      security: 'Review recent administrative actions in India time.',
      notifications: 'Review updates and manage your unread messages.',
    };
    return (
      <>
        <header
          data-page={tab}
          className={'page-heading' + (tab === 'overview' ? ' welcome-banner' : ' inner-heading')}
        >
          {tab !== 'overview' && (
            <span className="page-symbol">
              <Icon size={21} />
            </span>
          )}
          <div>
            {tab === 'overview' && <div className="role-caption">{role} workspace</div>}
            <div className="title-line">
              <h1>
                {tab === 'overview' ? 'Welcome back, ' + user.name.split(' ')[0] : labels[tab]}
              </h1>
              {total !== undefined && (
                <span className="result-count" aria-live="polite">
                  {found !== total ? found + ' of ' : ''}
                  {total} {total === 1 ? 'result' : 'results'}
                </span>
              )}
            </div>
            <p>{tab === 'overview' && summary ? summary : hints[tab]}</p>
          </div>
          {role === 'student' && tab !== 'book' && tab !== 'resume' && (
            <a className="primary" href="/student-interview-booking">
              <Plus size={17} />
              Book interview
            </a>
          )}
          {role === 'interviewer' && tab === 'overview' && (
            <a className="primary" href={home + '?tab=availability'}>
              <CalendarDays size={17} />
              Edit availability
            </a>
          )}
          {admin && tab === 'overview' && (
            <a
              className="primary"
              href={home + '?tab=' + (pending.length ? 'approvals' : 'security')}
            >
              {pending.length ? 'Review applications' : 'View activity'} <ArrowRight size={17} />
            </a>
          )}
        </header>

        {children}
      </>
    );
  }
  if (tab === 'profile') return page(<Account user={user} act={act} />);
  if (tab === 'resume' && student) return page(<ResumeStudio user={user} memory={resumeCache} />);
  if (tab === 'book' && student) return page(<Scheduler data={data} act={act} mentorId={filter} />);
  if (tab === 'settings' && admin) return page(<Payments data={data} act={act} />);
  if (tab === 'availability' && user.role === 'interviewer')
    return page(<AvailabilityEditor data={data} act={act} />);
  if (tab === 'notifications')
    return page(
      notices.length ? (
        <div className="stack notifications-list">
          {notices.some((n) => !n.seen) && (
            <div>
              <button
                className="secondary"
                onClick={() => act('notifications', {}, 'Notifications marked read')}
              >
                Mark all read
              </button>
            </div>
          )}
          {notices.map((n) => (
            <article key={n.id} className={'panel between notice-card' + (n.seen ? '' : ' new')}>
              <div className="notice-body">
                <span className="stat-icon">
                  {n.seen ? <CheckCheck size={18} /> : <BellRing size={18} />}
                </span>
                <div>
                  <h3>{n.body}</h3>
                  <small>{dateLabel(n.created)}</small>
                </div>
              </div>
              <div className="row">
                {!n.seen && (
                  <button
                    className="secondary"
                    onClick={() => act('notifications', { id: n.id }, 'Marked read')}
                  >
                    Mark read
                  </button>
                )}
                <button
                  className="secondary"
                  aria-label="Remove notification"
                  onClick={() => act('notifications', { id: n.id, remove: true }, 'Removed')}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          icon={CircleCheck}
          title="You’re all caught up"
          detail="New activity will appear here."
        />
      ),
      notices.length
    );
  if (admin && tab === 'security') {
    const found = data.audit.filter((a) => matches(a.body, dateLabel(a.created)));
    return page(
      <div className="stack">
        {data.audit.length > 0 && (
          <ListTools
            placeholder="Search activity or date"
            query={query}
            changeQuery={changeQuery}
          />
        )}
        {found.length ? (
          <ol className="panel activity-list">
            {found.map((a, i) => (
              <li key={i}>
                <Activity size={16} />
                <span>{a.body}</span>
                <time dateTime={a.created}>{dateLabel(a.created)}</time>
              </li>
            ))}
          </ol>
        ) : (
          <Empty
            icon={query ? SearchX : Activity}
            title={query ? 'No matching activity' : 'No activity yet'}
            detail={
              query ? 'Try another date or action.' : 'New administrative actions will appear here.'
            }
          />
        )}
      </div>,
      data.audit.length,
      found.length
    );
  }
  if (admin && ['approvals', 'interviewers', 'students'].includes(tab)) {
    const rows =
      tab === 'approvals'
        ? pending
        : people.filter((p) => p.role + 's' === tab && p.status !== 'pending');
    const found = rows.filter((p) => matches(p.name, p.email, p.org, ...p.topics));
    return page(
      rows.length ? (
        <div className="stack">
          <ListTools
            placeholder="Search by name, email or organization"
            query={query}
            changeQuery={changeQuery}
          />
          {found.length ? (
            <div className="grid-cards">
              {found.map((p) => (
                <Applicant key={p.id} p={p} act={act} />
              ))}
            </div>
          ) : (
            <Empty
              icon={SearchX}
              title="No matching profiles"
              detail="Try a different name, email or organization."
            />
          )}
        </div>
      ) : (
        <Empty
          icon={tab === 'approvals' ? ShieldCheck : Users}
          title={tab === 'approvals' ? 'No pending applications' : 'No ' + tab + ' yet'}
          detail="Profiles appear here after registration and review."
        />
      ),
      rows.length,
      found.length
    );
  }
  const list =
    tab === 'overview'
      ? active
          .filter((b) => !date || indiaDate(Date.parse(b.starts)) === date)
          .sort((a, b) => a.starts.localeCompare(b.starts))
          .slice(0, date ? undefined : 5)
      : tab === 'history'
        ? bookings.filter((b) => !active.includes(b))
        : tab === 'requests'
          ? active.filter((b) => b.state === 'requested')
          : tab === 'feedback'
            ? bookings.filter((b) => b.feedback || (!student && b.state === 'scheduled'))
            : tab === 'reviews'
              ? bookings.filter((b) => b.rating || (student && b.state === 'completed'))
              : tab === 'payments'
                ? bookings.filter((b) => b.amount > 0)
                : admin
                  ? bookings
                  : active;
  const searchable = tab !== 'overview';
  const filtered = searchable
    ? list.filter(
        (b) =>
          (!selected || selected === b.state) &&
          matches(b.topic, b.candidate, b.mentor, dateLabel(b.starts), '#' + b.id, b.reference)
      )
    : list;
  const total = bookings.reduce((sum, b) => sum + (b.paid ? b.amount : 0), 0);
  const stats: [string, number | string, string][] = admin
    ? [
        ['Applications', pending.length, 'approvals'],
        ['Active bookings', active.length, 'upcoming'],
        ['To verify', bookings.filter((b) => b.state === 'checking').length, 'payments'],
        ['Verified', '₹' + total.toLocaleString('en-IN'), 'payments'],
      ]
    : [
        ['Active bookings', active.length, 'upcoming'],
        ['Feedback', bookings.filter((b) => b.feedback).length, 'feedback'],
        student
          ? ['Past interviews', bookings.filter((b) => b.state === 'completed').length, 'history']
          : ['New requests', active.filter((b) => b.state === 'requested').length, 'requests'],
        ['Unread alerts', notices.filter((n) => !n.seen).length, 'notifications'],
      ];
  return page(
    <div className="stack">
      {tab === 'overview' && (
        <div className="stats">
          {stats.map(([label, count, path]) => {
            const StatIcon = icons[path];
            return (
              <a key={label} className="panel stat" href={homes[user.role] + '?tab=' + path}>
                <div>
                  <small>{label}</small>
                  <h2>{count}</h2>
                </div>
                <span className="stat-icon">
                  <StatIcon size={21} />
                </span>
                <ArrowUpRight className="stat-link" size={16} aria-hidden="true" />
              </a>
            );
          })}
        </div>
      )}
      {tab === 'overview' && <CompactAgenda bookings={active} filter={date} onSelect={pick} />}
      <div className={tab === 'overview' ? 'overview-grid' : 'contents'}>
        <div className="stack booking-list" ref={results}>
          {tab === 'overview' && (
            <div className="between section-title">
              <h2>
                <CalendarClock size={18} />
                {date ? dayLabel(date) : 'Upcoming interviews'}
              </h2>
              <a className="text-link" href={homes[user.role] + '?tab=upcoming'}>
                View all <ChevronRight size={16} />
              </a>
            </div>
          )}
          {tab === 'payments' && (
            <div className="panel transfer-total">
              <span className="stat-icon">
                <Wallet size={21} />
              </span>
              <div>
                <h2>Verified transfers · ₹{total.toLocaleString('en-IN')}</h2>
                <p>
                  {admin
                    ? 'Match each pending transfer with your bank records.'
                    : student
                      ? 'Only transfers confirmed by the admin count toward your total.'
                      : 'This shows verified student payments for your sessions. Payouts are handled separately.'}
                </p>
              </div>
            </div>
          )}
          {['history', 'feedback', 'reviews'].includes(tab) && (
            <ResultsStrip bookings={filtered} tab={tab} />
          )}
          {searchable && list.length > 0 && (
            <ListTools
              placeholder="Search by topic, name, date or ID"
              query={query}
              changeQuery={changeQuery}
              filter={{
                states: [
                  ...new Set([...list.map((b) => b.state), ...(selected ? [selected] : [])]),
                ],
                selected,
                select,
              }}
            />
          )}
          {filtered.length ? (
            <div className={tab === 'overview' ? 'stack' : 'session-cards'}>
              {filtered.map((b) => (
                <Interview key={b.id} b={b} data={data} act={act} />
              ))}
            </div>
          ) : list.length ? (
            <Empty
              icon={SearchX}
              title="No matching interviews"
              detail="Change the search or reset the filters to see all results."
            />
          ) : (
            <Empty
              icon={tab === 'overview' ? CalendarDays : icons[tab]}
              title={
                date
                  ? 'No interviews on this date'
                  : tab === 'overview'
                    ? 'No active bookings'
                    : 'No ' + labels[tab].toLowerCase() + ' yet'
              }
              detail={
                date
                  ? 'Choose a different day or clear the date filter.'
                  : tab === 'payments'
                    ? 'Paid interview requests and transfer updates will appear here.'
                    : tab === 'reviews'
                      ? 'Student ratings and comments appear after a completed interview.'
                      : tab === 'feedback'
                        ? 'Interview scores and written feedback will appear here.'
                        : tab === 'history'
                          ? 'Completed, cancelled and declined interviews will appear here.'
                          : tab === 'requests'
                            ? 'New student requests will appear here for you to review.'
                            : student
                              ? 'Choose a topic and a time for your next mock interview.'
                              : admin
                                ? 'New requests and confirmed sessions will appear here.'
                                : 'Students can request an interview during your available hours.'
              }
            >
              {date ? (
                <button className="text-link" onClick={() => pick('')}>
                  Clear date
                </button>
              ) : student && ['upcoming', 'history'].includes(tab) ? (
                <a className="text-link" href="/student-interview-booking">
                  Find an interviewer <ArrowRight size={15} />
                </a>
              ) : !admin && !student && ['requests', 'upcoming'].includes(tab) ? (
                <a className="text-link" href={homes[user.role] + '?tab=availability'}>
                  Check availability <ArrowRight size={15} />
                </a>
              ) : null}
            </Empty>
          )}
          {tab === 'overview' && <OverviewLinks data={data} />}
          {tab === 'overview' && (
            <section className="panel update-card">
              <div className="between section-title">
                <h2>
                  <Bell size={17} /> Recent updates
                </h2>
                <a className="text-link" href="/notifications">
                  View all <ChevronRight size={16} />
                </a>
              </div>
              {notices.length ? (
                notices.slice(0, 3).map((n) => (
                  <div key={n.id} className={n.seen ? 'seen' : ''}>
                    <i aria-hidden="true">
                      {n.seen ? <CheckCheck size={14} /> : <Bell size={14} />}
                    </i>
                    <span>{n.body}</span>
                    <small>{dateLabel(n.created)}</small>
                  </div>
                ))
              ) : (
                <p>Your booking and account notifications will appear here.</p>
              )}
            </section>
          )}
        </div>
        {tab === 'overview' && (
          <div className="stack overview-side">
            <Agenda
              bookings={active}
              filter={date}
              onSelect={(value) => {
                pick(value);
                if (results.current && results.current.getBoundingClientRect().top < 0)
                  results.current.scrollIntoView({ block: 'start' });
              }}
            />
            <BookingBreakdown bookings={bookings} />
          </div>
        )}
      </div>
    </div>,
    searchable ? list.length : undefined,
    filtered.length
  );
}
export default function Workspace({
  initial,
  tab,
  topic,
}: {
  initial: Summary;
  tab: string;
  topic?: string;
}) {
  const [data, update] = useState(initial);
  const { role, id } = initial.user,
    home = homes[role];
  const [view, setView] = useState({
    tab: workspaceTab(role, tab),
    filter: topic ? ':' + topic : '',
  });
  const { tab: selected, filter } = view;
  const [error, fail] = useState('');
  const [busy, loading] = useState(false),
    [refreshing, refresh] = useState(false),
    [leaving, leave] = useState(false);
  const lock = useRef(false),
    latest = useRef(0),
    fetching = useRef(false),
    checked = useRef(Date.now());
  const main = useRef<HTMLElement>(null);
  const resumeCache: ResumeCache = useRef(null);

  function go(next: string, filter = '') {
    const tab = workspaceTab(role, next);
    if (selected !== tab || filter !== view.filter) {
      const url =
        tab === 'book' && filter.startsWith(':')
          ? '/student-interview-booking?topic=' + encodeURIComponent(filter.slice(1))
          : home + '?tab=' + tab;
      window.history.pushState({ filter }, '', url);
    }
    setView({ tab, filter });
    main.current?.scrollTo(0, 0);
  }
  useEffect(() => {
    function restore(e: PopStateEvent) {
      const path = location.pathname;
      const tab =
        path === '/notifications'
          ? 'notifications'
          : path === '/student-interview-booking'
            ? 'book'
            : new URLSearchParams(location.search).get('tab') || 'overview';
      const topic =
        path === '/student-interview-booking'
          ? new URLSearchParams(location.search).get('topic')
          : null;
      setView({
        tab: workspaceTab(role, tab),
        filter: topic ? ':' + topic : typeof e.state?.filter === 'string' ? e.state.filter : '',
      });
      main.current?.scrollTo(0, 0);
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [role]);

  const fetchOverview = useCallback(async () => {
    if (fetching.current) return;
    const own = ++latest.current;
    fetching.current = true;
    refresh(true);
    try {
      const next = await request('overview');
      if (own !== latest.current) return;
      if (next.user.id !== id || next.user.role !== role) {
        location.replace(homes[next.user.role]);
        return;
      }
      update(next);
      checked.current = Date.now();
      fail('');
    } catch (e) {
      if (own === latest.current) fail((e as Error).message);
    } finally {
      if (own === latest.current) {
        refresh(false);
        fetching.current = false;
      }
    }
  }, [role, id]);
  const load = useCallback(() => {
    if (!lock.current) return fetchOverview();
  }, [fetchOverview]);
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible' && Date.now() - checked.current > 5000) load();
    };
    const resume = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    const timer = setInterval(sync, error ? 6000 : 60000);
    window.addEventListener('focus', sync);
    window.addEventListener('pageshow', resume);
    window.addEventListener('online', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', sync);
      window.removeEventListener('pageshow', resume);
      window.removeEventListener('online', load);
    };
  }, [load, error]);
  const act: Act = async (path, payload, message) => {
    if (lock.current) {
      toast.info('Please wait for the current change to finish.');
      return false;
    }
    lock.current = true;
    loading(true);
    latest.current++;
    fetching.current = false;
    refresh(false);
    if (path === 'logout') leave(true);
    try {
      await request(path, payload);
      if (path === 'logout') {
        location.replace('/?role=' + role);
        return true;
      }
      toast.success(message);
      if (path === 'notifications') {
        const { id, remove } = payload as { id?: string; remove?: boolean };
        update((prev) => ({
          ...prev,
          notices: prev.notices
            .filter((n) => !remove || n.id !== id)
            .map((n) => (!id || id === n.id ? { ...n, seen: true } : n)),
        }));
      } else {
        await fetchOverview();
      }
      return true;
    } catch (e) {
      // If someone else took a slot, immediately show the remaining choices.
      if (path === 'book') void fetchOverview();
      leave(false);
      toast.error((e as Error).message);
      return false;
    } finally {
      loading(false);
      lock.current = false;
    }
  };
  if (leaving)
    return (
      <main className="signing-out" role="status">
        <LoaderCircle className="animate-spin" size={20} /> Signing out…
      </main>
    );
  return (
    <WorkspaceNav
      data={data}
      selected={selected}
      go={go}
      act={act}
      load={load}
      refreshing={refreshing}
    >
      <main className="workspace" ref={main}>
        {error && (
          <div role="alert" className="sync-note">
            Reconnecting… Showing your last update.{' '}
            <button className="text-link" onClick={load}>
              Retry
            </button>
          </div>
        )}
        <fieldset disabled={busy} className="min-w-0">
          <Content
            key={selected + filter}
            tab={selected}
            filter={filter}
            data={data}
            act={act}
            resumeCache={resumeCache}
          />
        </fieldset>
      </main>
    </WorkspaceNav>
  );
}
