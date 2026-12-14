'use client';
import { useState, useEffect, useCallback, useRef, type FormEvent } from 'react';
import {
  Bell,
  Search,
  LogOut,
  RefreshCw,
  Plus,
  Download,
  Trash2,
  LoaderCircle,
  UserRound,
  LayoutDashboard,
  GraduationCap,
  CalendarCheck,
  MessageSquareText,
  Star,
  Clock3,
  Wallet,
  BadgeCheck,
  Users,
  BriefcaseBusiness,
  SlidersHorizontal,
  Activity,
  CalendarDays,
  Inbox,
  Menu,
  X,
  type LucideIcon,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { request, pdf } from '@/lib/api';
import {
  homes,
  type Role,
  type Person,
  type Summary,
  dateLabel,
  money,
  statusLabels,
} from '@/lib/model';
import { Availability, availability, Details, Password } from './Fields';
import { type Act, Empty, Interview, Scheduler } from './Booking';
import ThemeToggle from './ui/ThemeToggle';
import Brand from './Brand';
import { RecoverySettings } from './Recovery';

const labels: Record<string, string> = {
  overview: 'Overview',
  upcoming: 'Bookings',
  history: 'History',
  feedback: 'Feedback',
  payments: 'Payments',
  reviews: 'Reviews',
  profile: 'Account',
  availability: 'Availability',
  requests: 'Requests',
  approvals: 'Applications',
  students: 'Students',
  interviewers: 'Interviewers',
  settings: 'UPI settings',
  security: 'Activity',
  notifications: 'Notifications',
  book: 'Book an interview',
};
const icons: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  upcoming: CalendarCheck,
  history: Clock3,
  feedback: MessageSquareText,
  payments: Wallet,
  reviews: Star,
  profile: UserRound,
  availability: CalendarDays,
  requests: Inbox,
  approvals: BadgeCheck,
  students: GraduationCap,
  interviewers: BriefcaseBusiness,
  settings: SlidersHorizontal,
  security: Activity,
  notifications: Bell,
};
const sections = {
  student: ['overview', 'upcoming', 'history', 'feedback', 'payments', 'reviews', 'profile'],
  interviewer: [
    'overview',
    'requests',
    'upcoming',
    'availability',
    'feedback',
    'payments',
    'reviews',
    'profile',
  ],
  admin: [
    'overview',
    'approvals',
    'interviewers',
    'students',
    'upcoming',
    'payments',
    'reviews',
    'settings',
    'security',
    'profile',
  ],
};
function Applicant({ p, act }: { p: Person; act: Act }) {
  return (
    <article className="panel stack">
      <div className="between">
        <h2>{p.name}</h2>
        <span className="pill">{p.status}</span>
      </div>
      <div>
        <h3>{[p.designation, p.org, p.experience, p.year].filter(Boolean).join(' · ')}</h3>
        <p>{p.email}</p>
        {p.bio && <p>{p.bio}</p>}
        <p>{p.topics.join(' · ')}</p>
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
    <div className="stack narrow">
      <div className="panel">
        <h2>{user.name}</h2>
        <p>{user.email}</p>
      </div>
      {user.role !== 'admin' && (
        <form onSubmit={save} className="panel stack">
          <h2>Profile</h2>
          <Details student={user.role === 'student'} user={user} />
          {user.resume && <a href={'/api/v1/resume/' + user.id}>Download my résumé</a>}
          <button className="primary">Save profile</button>
        </form>
      )}
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          if (f.get('password') !== f.get('confirm')) return toast.error('Passwords must match.');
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
        <h2>Change password</h2>
        <Password name="current" label="Current password" />
        <Password create label="New password" />
        <Password name="confirm" create label="Confirm password" />
        <button className="secondary">Change password</button>
      </form>
      <RecoverySettings />
    </div>
  );
}
function Payments({ data, act }: { data: Summary; act: Act }) {
  const [enabled, enable] = useState(data.plan.enabled);
  return (
    <form
      className="panel narrow stack"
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
      <h2>Payment preferences</h2>
      <p>
        New bookings are {data.plan.enabled ? 'paid via UPI' : 'free'}. Existing requests keep their
        original price and recipient.
      </p>
      <label>
        <input
          type="checkbox"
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
  matches,
  total,
  filter,
}: {
  placeholder: string;
  query: string;
  changeQuery: (text: string) => void;
  matches: number;
  total: number;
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
          className="text-link"
          onClick={() => {
            changeQuery('');
            filter?.select('');
          }}
        >
          Reset
        </button>
      )}
      <small aria-live="polite">
        {filtering ? matches + ' of ' : ''}
        {total} {total === 1 ? 'result' : 'results'}
      </small>
    </div>
  );
}

function Content({ tab, data, act }: { tab: string; data: Summary; act: Act }) {
  const { user, bookings, notices, people } = data;
  const [query, changeQuery] = useState('');
  const [selected, select] = useState('');
  const keyword = query.trim().toLowerCase();
  const matches = (...values: string[]) => values.join(' ').toLowerCase().includes(keyword);
  const admin = user.role === 'admin',
    student = user.role === 'student';
  const active = bookings.filter((b) =>
    ['requested', 'scheduled', 'accepted', 'checking'].includes(b.state)
  );
  const pending = people.filter((p) => p.status === 'pending');
  if (tab === 'profile') return <Account user={user} act={act} />;
  if (tab === 'book' && student) return <Scheduler data={data} act={act} />;
  if (tab === 'settings' && admin) return <Payments data={data} act={act} />;
  if (tab === 'availability' && user.role === 'interviewer')
    return (
      <form
        className="panel narrow stack"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            act('availability', availability(new FormData(e.currentTarget)), 'Availability saved');
          } catch (ex) {
            toast.error((ex as Error).message);
          }
        }}
      >
        <h2>Weekly availability</h2>
        <p>
          Choose recurring one-hour slots for the next 14 days. Existing bookings stay in place.
        </p>
        <Availability user={user} />
        <button className="primary">Save availability</button>
      </form>
    );
  if (tab === 'notifications')
    return notices.length ? (
      <div className="stack">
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
          <article key={n.id} className="panel between">
            <div>
              <h3>{n.body}</h3>
              <small>{dateLabel(n.created)}</small>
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
      <Empty title="You’re all caught up" detail="New activity will appear here." />
    );
  if (admin && tab === 'security')
    return (
      <div className="stack">
        {data.audit.map((a, i) => (
          <div key={i} className="panel between">
            <strong>{a.body}</strong>
            <small>{dateLabel(a.created)}</small>
          </div>
        ))}
      </div>
    );
  if (admin && ['approvals', 'interviewers', 'students'].includes(tab)) {
    const rows =
      tab === 'approvals'
        ? pending
        : people.filter((p) => p.role + 's' === tab && p.status !== 'pending');
    const found = rows.filter((p) => matches(p.name, p.email, p.org, ...p.topics));
    return rows.length ? (
      <div className="stack">
        <ListTools
          placeholder="Search by name, email or organization"
          query={query}
          changeQuery={changeQuery}
          matches={found.length}
          total={rows.length}
        />
        {found.length ? (
          <div className="grid-cards">
            {found.map((p) => (
              <Applicant key={p.id} p={p} act={act} />
            ))}
          </div>
        ) : (
          <Empty
            title="No matching profiles"
            detail="Try a different name, email or organization."
          />
        )}
      </div>
    ) : (
      <Empty
        title={tab === 'approvals' ? 'No pending applications' : 'No ' + tab + ' yet'}
        detail="Profiles appear here after registration and review."
      />
    );
  }
  const list =
    tab === 'overview'
      ? active.slice(0, 5)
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
  const stats = admin
    ? [
        ['Applications', pending.length, 'approvals'],
        ['To verify', bookings.filter((b) => b.state === 'checking').length, 'payments'],
        ['Verified', money(total), 'payments'],
      ]
    : [
        ['Active', active.length, 'upcoming'],
        ['Completed', bookings.filter((b) => b.feedback).length, 'feedback'],
        ['Unread', notices.filter((n) => !n.seen).length, 'notifications'],
      ];
  return (
    <div className="stack">
      {tab === 'overview' && (
        <>
          <div className="stats">
            {stats.map(([label, count, path]) => (
              <a
                key={label}
                className="panel stat"
                href={
                  path === 'notifications' ? '/notifications' : homes[user.role] + '?tab=' + path
                }
              >
                <span className="stat-icon">
                  {path === 'notifications' ? (
                    <Bell />
                  ) : path === 'approvals' ? (
                    <Users />
                  ) : path === 'payments' ? (
                    <Wallet />
                  ) : path === 'feedback' ? (
                    <BadgeCheck />
                  ) : (
                    <CalendarDays />
                  )}
                </span>
                <div>
                  <small>{label}</small>
                  <h2 className="mt-2">{label === 'Verified' && !total ? '₹0' : count}</h2>
                </div>
                <ChevronRight className="text-primary" size={19} />
              </a>
            ))}
          </div>
          <div className="between mt-3">
            <h2>Recent bookings</h2>
            <a className="text-link" href={homes[user.role] + '?tab=upcoming'}>
              View all <ChevronRight size={16} />
            </a>
          </div>
        </>
      )}
      {tab === 'payments' && (
        <div className="panel">
          <h2>Verified transfers · ₹{total.toLocaleString('en-IN')}</h2>
          <p>
            {admin
              ? 'Match each pending transfer with your bank records.'
              : student
                ? 'Only transfers confirmed by the admin count toward your total.'
                : 'This shows verified student payments for your sessions. Payouts are handled separately.'}
          </p>
        </div>
      )}
      {searchable && list.length > 0 && (
        <ListTools
          placeholder="Search by topic, name, date or ID"
          query={query}
          changeQuery={changeQuery}
          matches={filtered.length}
          total={list.length}
          filter={{
            states: [...new Set([...list.map((b) => b.state), ...(selected ? [selected] : [])])],
            selected,
            select,
          }}
        />
      )}
      {filtered.length ? (
        filtered.map((b) => <Interview key={b.id} b={b} data={data} act={act} />)
      ) : list.length ? (
        <Empty
          title="No matching interviews"
          detail="Change the search or reset the filters to see all results."
        />
      ) : (
        <Empty
          title={
            tab === 'overview' ? 'No active bookings' : 'No ' + labels[tab].toLowerCase() + ' yet'
          }
          detail={
            student && tab === 'overview'
              ? 'Book your first mock interview to get started.'
              : 'Updates will appear here as interviews progress.'
          }
        />
      )}
    </div>
  );
}
export default function Workspace({ role, tab }: { role: Role; tab: string }) {
  const [data, update] = useState<Summary | null>(null),
    [error, fail] = useState(''),
    [busy, loading] = useState(false);
  const lock = useRef(false);
  const latest = useRef(0);
  const load = useCallback(async () => {
    const own = ++latest.current;
    try {
      const next = await request('overview');
      if (own !== latest.current) return;
      if (next.user.role !== role) {
        location.replace(homes[next.user.role]);
        return;
      }
      update(next);
      fail('');
    } catch (e) {
      if (own === latest.current) fail((e as Error).message);
    }
  }, [role]);
  useEffect(() => {
    load();
    const refresh = () => {
      if (!lock.current && document.visibilityState === 'visible') load();
    };
    const timer = setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [load]);
  useEffect(() => {
    if (!error) return;
    const id = setTimeout(load, 6000);
    return () => clearTimeout(id);
  }, [error, load]);
  const act: Act = async (path, payload, message) => {
    if (lock.current) return false;
    lock.current = true;
    loading(true);
    try {
      await request(path, payload);
      if (path === 'logout') {
        location.replace('/');
        return true;
      }
      toast.success(message);
      await load();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      loading(false);
      lock.current = false;
    }
  };
  const selected =
    sections[role].includes(tab) ||
    tab === 'notifications' ||
    (role === 'student' && tab === 'book')
      ? tab
      : 'overview';
  const home = homes[role];
  const menu = useRef<HTMLDialogElement>(null);
  const links = (
    <nav aria-label="Workspace">
      {sections[role].map((k) => {
        const Icon = icons[k];
        return (
          <a
            key={k}
            className={selected === k ? 'active' : ''}
            href={home + '?tab=' + k}
            aria-current={selected === k ? 'page' : undefined}
          >
            <Icon size={19} />
            {labels[k]}
            {k === 'requests' && data?.bookings.some((b) => b.state === 'requested') && (
              <span className="ml-auto rounded-full w-2 h-2 bg-orange-400" />
            )}
          </a>
        );
      })}
    </nav>
  );
  const signOut = (
    <button className="logout" onClick={() => act('logout', {}, '')}>
      <LogOut size={19} />
      Sign out
    </button>
  );
  const portrait = (
    <a className="avatar" aria-label="My account" href={home + '?tab=profile'}>
      {data?.user.name.slice(0, 1).toUpperCase() || <UserRound size={16} />}
    </a>
  );
  return (
    <div className="shell">
      <aside className="sidebar">
        <a href={home}>
          <Brand />
        </a>
        <small>{role} workspace</small>
        {links}
        {signOut}
      </aside>
      <dialog className="menu" ref={menu}>
        <div className="between">
          <Brand />
          <button className="close" aria-label="Close menu" onClick={() => menu.current?.close()}>
            <X size={17} />
          </button>
        </div>
        {links}
        {signOut}
      </dialog>
      <div className="min-w-0">
        <header className="topbar">
          <div>
            <div className="phone-title">
              <button aria-label="Open menu" onClick={() => menu.current?.showModal()}>
                <Menu size={21} />
              </button>
              <a href={home}>Rock Interviews</a>
            </div>
            <div className="trail">
              <span className="capitalize">{role} workspace</span>
              <ChevronRight size={16} />
              <strong>{labels[selected]}</strong>
            </div>
            <div className="row">
              <button title="Refresh" aria-label="Refresh" onClick={load}>
                <RefreshCw size={17} />
              </button>
              <ThemeToggle />
              <a className="relative" href="/notifications" aria-label="Notifications">
                <Bell size={20} />
                {data?.notices.some((n) => !n.seen) && (
                  <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-500" />
                )}
              </a>
              {portrait}
            </div>
          </div>
        </header>
        <main className="workspace">
          <div className="between page-heading">
            <div>
              <h1>
                {selected === 'overview' && data
                  ? 'Hello, ' + data.user.name.split(' ')[0]
                  : labels[selected]}
              </h1>
              {selected === 'overview' && (
                <p>
                  {role === 'admin'
                    ? 'Review applications, bookings and payments.'
                    : role === 'student'
                      ? 'Keep track of your interviews and feedback.'
                      : 'Manage your requests and upcoming sessions.'}
                </p>
              )}
            </div>
            {role === 'student' && selected !== 'book' && (
              <a className="primary" href="/student-interview-booking">
                <Plus size={17} />
                Book interview
              </a>
            )}
            {role === 'interviewer' && selected === 'overview' && (
              <a className="primary" href={home + '?tab=availability'}>
                <CalendarDays size={17} />
                Edit availability
              </a>
            )}
          </div>
          {error && (
            <div role="alert" className="sync-note">
              {data ? 'Reconnecting… Showing your last update.' : error}{' '}
              <button className="text-link" onClick={load}>
                Retry
              </button>
            </div>
          )}
          {data ? (
            <fieldset disabled={busy} className="min-w-0">
              <Content key={selected} tab={selected} data={data} act={act} />
            </fieldset>
          ) : (
            !error && <LoaderCircle aria-label="Loading" className="animate-spin mx-auto mt-12" />
          )}
        </main>
      </div>
    </div>
  );
}
