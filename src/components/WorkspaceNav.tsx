'use client';
import {
  Fragment,
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  type ReactNode,
} from 'react';
import {
  PanelLeft,
  ChevronDown,
  CalendarPlus,
  CheckCheck,
  ArrowUpRight,
  Bell,
  Search,
  LogOut,
  RefreshCw,
  UserRound,
  LayoutDashboard,
  GraduationCap,
  FileUser,
  CalendarCheck,
  MessageSquareText,
  Star,
  Clock3,
  Wallet,
  BadgeCheck,
  BriefcaseBusiness,
  SlidersHorizontal,
  Activity,
  CalendarDays,
  Inbox,
  Menu,
  Ellipsis,
  X,
  type LucideIcon,
} from 'lucide-react';

import { homes, dateLabel, type Summary, type Role } from '@/lib/model';
import ThemeToggle from './ui/ThemeToggle';
import Brand from './Brand';
import type { Act } from './Booking';
import { dayLabel, indiaDate } from './Calendar';

export const labels: Record<string, string> = {
  overview: 'Overview',
  upcoming: 'Bookings',
  history: 'History',
  feedback: 'Feedback',
  resume: 'Résumé studio',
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
export const icons: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  book: CalendarPlus,
  upcoming: CalendarCheck,
  history: Clock3,
  feedback: MessageSquareText,
  resume: FileUser,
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
const shortcuts = {
  student: ['overview', 'upcoming', 'book', 'feedback'],
  interviewer: ['overview', 'requests', 'upcoming', 'availability'],
  admin: ['overview', 'approvals', 'upcoming', 'security'],
} satisfies Record<Role, string[]>;
const mobileLabels: Record<string, string> = {
  overview: 'Home',
  book: 'Book',
  availability: 'Hours',
  approvals: 'Applicants',
};
const sections = {
  student: [
    'overview',
    'book',
    'upcoming',
    'resume',
    'history',
    'feedback',
    'payments',
    'reviews',
    'profile',
  ],
  interviewer: [
    'overview',
    'requests',
    'upcoming',
    'availability',
    'history',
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

export function workspaceTab(role: Role, tab: string) {
  return sections[role].includes(tab) || tab === 'notifications' ? tab : 'overview';
}
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n.charAt(0))
    .join('')
    .toUpperCase();
}
type Result = { tab: string; title: string; hint: string; filter?: string };
function findResults(data: Summary, query: string) {
  const { role } = data.user;
  const word = query.trim().toLowerCase();
  const matches = (...strings: string[]) => strings.join(' ').toLowerCase().includes(word);
  const items: Result[] = [...sections[role], 'notifications']
    .filter((k) => matches(labels[k], k, k === 'resume' ? 'ats cv templates' : ''))
    .map((tab) => ({ tab, title: labels[tab], hint: 'Page' }));
  if (!word) return items.slice(0, 5);
  for (const b of data.bookings) {
    if (!matches(b.topic, b.candidate, b.mentor, b.id, dateLabel(b.starts))) continue;
    const historical = ['completed', 'cancelled', 'declined', 'expired'].includes(b.state);
    items.push({
      tab: role !== 'admin' && historical ? 'history' : 'upcoming',
      title: b.topic + ' · ' + (role === 'student' ? b.mentor : b.candidate),
      hint: dateLabel(b.starts),
      filter: '#' + b.id.slice(0, 8),
    });
    if (items.length >= 10) break;
  }
  if (role === 'admin') {
    for (const person of data.people) {
      if (matches(person.name, person.email, person.org, ...person.topics)) {
        items.push({
          tab: person.status === 'pending' ? 'approvals' : person.role + 's',
          title: person.name,
          hint: person.email,
          filter: person.email,
        });
        if (items.length >= 12) break;
      }
    }
  } else if (role === 'student') {
    for (const p of data.people) {
      if (matches(p.name, p.org, ...p.topics)) {
        const topic = p.topics.find((t) => matches(t)) || p.topics[0];
        items.push({
          tab: 'book',
          title: p.name,
          hint: p.topics.join(' · '),
          filter: p.id + ':' + topic,
        });
      }
      if (items.length >= 12) break;
    }
  }
  return items.slice(0, 12);
}
type Popup = 'search' | 'notices' | 'account' | null;
export default function WorkspaceNav({
  data,
  selected,
  go,
  act,
  load,
  refreshing,
  children,
}: {
  data: Summary;
  selected: string;
  go: (tab: string, filter?: string) => void;
  act: Act;
  load: () => void;
  refreshing: boolean;
  children: ReactNode;
}) {
  const { user, notices } = data;
  const role = user.role,
    home = homes[role];
  const [compact, collapse] = useState(false);
  const lastToggle = useRef(-Infinity);
  useLayoutEffect(() => {
    collapse(document.documentElement.classList.contains('rock-compact'));
  }, []);
  function toggleSidebar() {
    const now = performance.now();
    if (now - lastToggle.current < 300) return;
    lastToggle.current = now;
    const next = !compact;
    document.documentElement.classList.toggle('rock-compact', next);
    collapse(next);
    try {
      sessionStorage.setItem('rock_sidebar', next ? 'compact' : 'expanded');
    } catch {
      // The sidebar still works when storage is disabled.
    }
  }
  const [popup, setPopup] = useState<Popup>(null);
  const [query, setQuery] = useState('');
  const [index, highlight] = useState(0);
  const menu = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const header = useRef<HTMLElement>(null);
  const results = useMemo(
    () => (popup === 'search' ? findResults(data, query) : []),
    [data, query, popup]
  );
  const unread = notices.filter((n) => !n.seen).length;
  const toggle = (next: Popup) => setPopup((p) => (p === next ? null : next));
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const trigger = header.current?.querySelector<HTMLButtonElement>(
          'button[aria-expanded=true]'
        );
        if (trigger) trigger.focus();
        else if (document.activeElement === search.current) search.current?.blur();
        setPopup(null);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !menu.current?.open) {
        e.preventDefault();
        search.current?.focus();
        setPopup('search');
      }
    };
    const outside = (e: Event) => {
      if (e.target instanceof Element && !e.target.closest('.popup-holder')) setPopup(null);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('pointerdown', outside);
    };
  }, []);
  useEffect(() => {
    if (popup === 'search')
      document.getElementById('match-' + index)?.scrollIntoView({ block: 'nearest' });
  }, [popup, index]);
  useEffect(() => {
    setPopup(null);
    menu.current?.close();
  }, [selected]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 971px)');
    const closeMenu = () => {
      if (desktop.matches) menu.current?.close();
    };
    desktop.addEventListener('change', closeMenu);
    return () => desktop.removeEventListener('change', closeMenu);
  }, []);
  function visit(tab: string, filter = '') {
    setPopup(null);
    menu.current?.close();
    search.current?.blur();
    setQuery('');
    highlight(0);
    go(tab, filter);
  }
  const count = (tab: string) =>
    tab === 'requests'
      ? data.bookings.filter((b) => b.state === 'requested').length
      : tab === 'approvals'
        ? data.people.filter((p) => p.status === 'pending').length
        : 0;
  const links = (
    <nav aria-label="Workspace">
      {sections[role].map((k) => {
        const group =
          role === 'admin'
            ? k === 'upcoming'
              ? 'Interviews'
              : k === 'settings'
                ? 'Management'
                : ''
            : k === 'history'
              ? 'My activity'
              : k === 'profile'
                ? 'Settings'
                : '';
        const Icon = icons[k];
        return (
          <Fragment key={k}>
            {group && <span className="nav-group">{group}</span>}
            <a
              href={home + '?tab=' + k}
              aria-label={labels[k]}
              title={labels[k]}
              aria-current={selected === k ? 'page' : undefined}
            >
              <Icon size={18} />
              <span>{labels[k]}</span>
              {count(k) > 0 && <b>{count(k)}</b>}
            </a>
          </Fragment>
        );
      })}
    </nav>
  );
  const signOut = (
    <button
      aria-label="Sign out"
      title="Sign out"
      className="logout"
      onClick={() => {
        setPopup(null);
        menu.current?.close();
        act('logout', {}, '');
      }}
    >
      <LogOut size={18} />
      <span>Sign out</span>
    </button>
  );
  return (
    <div
      className="shell"
      onClick={(e) => {
        if (
          e.button !== 0 ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.altKey ||
          e.defaultPrevented
        )
          return;
        const link = e.target instanceof Element ? e.target.closest('a') : null;
        if (
          !link ||
          link.target ||
          link.hasAttribute('download') ||
          link.origin !== location.origin
        )
          return;
        const path = link.pathname;
        if (
          path === home ||
          path === '/notifications' ||
          (role === 'student' && path === '/student-interview-booking')
        ) {
          e.preventDefault();
          const params = new URL(link.href).searchParams;
          const topic = path === '/student-interview-booking' ? params.get('topic') : null;
          visit(
            path === '/notifications'
              ? 'notifications'
              : path === '/student-interview-booking'
                ? 'book'
                : params.get('tab') || 'overview',
            topic ? ':' + topic : ''
          );
        }
      }}
    >
      <aside className="sidebar" id="workspace-sidebar">
        <a className="nav-brand" href={home} aria-label="Rock Interviews">
          <Brand />
        </a>
        <small>{role} workspace</small>
        {links}
        {signOut}
      </aside>
      <dialog
        className="menu"
        ref={menu}
        aria-label="Navigation"
        onClick={(e) => {
          if (e.target === menu.current) menu.current.close();
        }}
      >
        <div className="between">
          <a href={home}>
            <Brand />
          </a>
          <button className="close" aria-label="Close menu" onClick={() => menu.current?.close()}>
            <X size={19} />
          </button>
        </div>
        <small>{role} workspace</small>
        {links}
        {signOut}
      </dialog>
      <div className="workspace-column">
        <header className="topbar" ref={header}>
          <div className="bar-start">
            <button
              className="icon-action collapse-nav"
              type="button"
              aria-controls="workspace-sidebar"
              aria-expanded={!compact}
              title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={toggleSidebar}
            >
              <PanelLeft size={19} />
            </button>
            <button
              className="icon-action mobile-menu"
              aria-label="Open menu"
              onClick={() => menu.current?.showModal()}
            >
              <Menu size={21} />
            </button>
            <a className="phone-brand" href={home} aria-label="Rock Interviews home">
              <Brand />
            </a>
            <span>
              <CalendarDays size={16} />
              {dayLabel(indiaDate())}
            </span>
          </div>
          <div className="popup-holder global-search">
            <Search size={17} />
            <input
              ref={search}
              aria-label="Search workspace"
              placeholder="Search workspace"
              role="combobox"
              aria-controls="matches"
              aria-expanded={popup === 'search'}
              aria-autocomplete="list"
              aria-activedescendant={
                popup === 'search' && results[index] ? 'match-' + index : undefined
              }
              value={query}
              onFocus={() => setPopup('search')}
              onClick={() => setPopup('search')}
              onChange={(e) => {
                setQuery(e.target.value);
                highlight(0);
                setPopup('search');
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  if (results.length)
                    highlight(
                      (index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
                    );
                } else if (e.key === 'Enter' && results[index]) {
                  e.preventDefault();
                  visit(results[index].tab, results[index].filter);
                }
              }}
            />
            {query ? (
              <button
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  highlight(0);
                  search.current?.focus();
                }}
              >
                <X size={16} />
              </button>
            ) : (
              <kbd>Ctrl K</kbd>
            )}
            {popup === 'search' && (
              <div
                className="popover search-results"
                id="matches"
                role="listbox"
                aria-label="Search results"
              >
                {!results.length && <p>No matches in this workspace.</p>}
                {results.map((r, i) => {
                  const Icon = icons[r.tab];
                  return (
                    <button
                      role="option"
                      type="button"
                      aria-selected={index === i}
                      id={'match-' + i}
                      key={i}
                      tabIndex={-1}
                      onClick={() => visit(r.tab, r.filter)}
                    >
                      <Icon size={17} />
                      <span>
                        {r.title}
                        <small>{r.hint}</small>
                      </span>
                      <ArrowUpRight size={15} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="bar-actions">
            <button
              className="icon-action"
              title="Refresh"
              aria-label="Refresh"
              disabled={refreshing}
              onClick={load}
            >
              <RefreshCw className={refreshing ? 'animate-spin' : ''} size={17} />
            </button>
            <ThemeToggle />
            <div className="popup-holder">
              <button
                className="icon-action bell"
                aria-label="Notifications"
                aria-expanded={popup === 'notices'}
                onClick={() => toggle('notices')}
              >
                <Bell size={19} />
                {unread > 0 && <b>{unread > 9 ? '9+' : unread}</b>}
              </button>
              {popup === 'notices' && (
                <section className="popover alerts" aria-label="Recent notifications">
                  <div className="between">
                    <strong>Notifications</strong>
                    {!!unread && (
                      <button
                        className="text-link"
                        onClick={() => act('notifications', {}, 'Notifications marked read')}
                      >
                        <CheckCheck size={16} />
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notices.slice(0, 5).map((n) => (
                    <div key={n.id} className={'alert-row' + (n.seen ? '' : ' unread')}>
                      <span>
                        {n.body}
                        <small>{dateLabel(n.created)}</small>
                      </span>
                      {!n.seen && (
                        <button
                          title="Mark read"
                          aria-label="Mark read"
                          className="icon-action"
                          onClick={() => act('notifications', { id: n.id }, 'Marked read')}
                        >
                          <CheckCheck size={17} />
                        </button>
                      )}
                    </div>
                  ))}
                  {!notices.length && (
                    <p className="all-read">
                      <CheckCheck size={22} />
                      You’re all caught up.
                    </p>
                  )}
                  <a className="text-link" href="/notifications">
                    View all notifications
                  </a>
                </section>
              )}
            </div>
            <div className="popup-holder user-actions">
              <button
                className="profile-trigger"
                aria-label="Account menu"
                aria-expanded={popup === 'account'}
                onClick={() => toggle('account')}
              >
                <span className="portrait">{initials(user.name)}</span>
                <span>
                  {user.name}
                  <small>{role}</small>
                </span>
                <ChevronDown size={15} />
              </button>
              {popup === 'account' && (
                <section className="popover personal" aria-label="Profile actions">
                  <div className="profile-overview">
                    <span className="portrait">{initials(user.name)}</span>
                    <div>
                      <strong>{user.name}</strong>
                      <small>{user.email}</small>
                    </div>
                  </div>
                  <a href={home + '?tab=profile'}>
                    <UserRound size={17} /> My account
                  </a>
                  {role === 'student' && (
                    <a href={home + '?tab=resume'}>
                      <FileUser size={17} /> Résumé studio
                    </a>
                  )}
                  {role === 'student' ? (
                    <a href="/student-interview-booking">
                      <CalendarPlus size={17} /> Book an interview
                    </a>
                  ) : role === 'interviewer' ? (
                    <a href={home + '?tab=availability'}>
                      <CalendarDays size={17} /> Availability
                    </a>
                  ) : (
                    <a href={home + '?tab=security'}>
                      <Activity size={17} /> Activity
                    </a>
                  )}
                  {signOut}
                </section>
              )}
            </div>
          </div>
        </header>
        {children}
        <nav className="quick-nav" aria-label="Quick navigation">
          {shortcuts[role].map((tab) => {
            const Icon = icons[tab],
              pending = count(tab);
            return (
              <a
                key={tab}
                href={home + '?tab=' + tab}
                aria-label={labels[tab] + (pending ? ', ' + pending + ' pending' : '')}
                aria-current={selected === tab ? 'page' : undefined}
              >
                <span>
                  <Icon size={20} aria-hidden="true" />
                  {pending > 0 && <i />}
                </span>
                {mobileLabels[tab] || labels[tab]}
              </a>
            );
          })}
          <button
            type="button"
            aria-label="Open menu"
            aria-haspopup="dialog"
            data-active={!shortcuts[role].includes(selected)}
            onClick={() => menu.current?.showModal()}
          >
            <span>
              <Ellipsis size={21} aria-hidden="true" />
            </span>
            More
          </button>
        </nav>
      </div>
    </div>
  );
}
