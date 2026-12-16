'use client';
import Link from 'next/link';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUp,
  CalendarDays,
  ChartNoAxesCombined,
  AudioLines,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Clock3,
  CodeXml,
  Database,
  FileChartColumn,
  Layers3,
  Menu,
  MessagesSquare,
  Network,
  Plus,
  Search,
  UserRoundCheck,
  Video,
  X,
  Braces,
  Server,
  Cloud,
  BrainCircuit,
  Blocks,
  ShieldCheck,
} from 'lucide-react';
import { topics, durations } from '@/lib/model';
import Brand from './Brand';
import PracticeRound from './PracticeRound';
import ThemeToggle from './ui/ThemeToggle';
import '@/styles/landing.css';

const links = [
  ['Topics', 'topics'],
  ['How it works', 'how'],
  ['Feedback', 'feedback'],
  ['For interviewers', 'interviewers'],
  ['FAQ', 'faq'],
];
const signup = '/?role=student&register=1';
const book = '/student-interview-booking';
const featured = ['React', 'Python', 'System Design', 'SQL', 'Java Full Stack', 'HR Interview'];
const ordered = [...featured, ...topics.filter((t) => !featured.includes(t))];
const categories = [
  [
    'Development',
    [
      'React',
      'Angular',
      'Java Full Stack',
      'Python Full Stack',
      'MERN Stack',
      'MEAN Stack',
      'Spring Boot',
      'Node.js',
      'Django',
      'FastAPI',
      'Python',
    ],
  ],
  ['Cloud & infrastructure', ['DevOps', 'AWS', 'Azure', 'Docker', 'Kubernetes', 'Networking']],
  ['Data & AI', ['SQL', 'Oracle', 'MongoDB', 'Data Science', 'Machine Learning', 'AI']],
  ['Testing & security', ['Cyber Security', 'Ethical Hacking', 'Testing', 'Automation Testing']],
  ['Interview skills', ['HR Interview', 'Behavioral Interview', 'Communication Skills']],
  ['Design & algorithms', ['System Design', 'DSA']],
] as const;
const aliases: Record<string, string> = {
  DSA: 'data structures algorithms',
  AI: 'artificial intelligence',
  AWS: 'amazon web services',
  'HR Interview': 'human resources',
  'Behavioral Interview': 'behavioural',
  React: 'reactjs',
};
function normalize(term: string) {
  return term.toLowerCase().replace(/[\s.-]+/g, '');
}
const tracks = [
  {
    title: 'Pick your interviewer',
    text: 'Choose a topic and compare approved profiles by skills and experience.',
    Icon: UserRoundCheck,
  },
  {
    title: 'Meet one-on-one',
    text: 'Choose a time and session length. Once confirmed, join the video call from your bookings.',
    Icon: Video,
  },
  {
    title: 'Plan your next round',
    text: 'Download your score and written feedback. Use the suggestions to guide your next practice session.',
    Icon: ChartNoAxesCombined,
  },
];
const reports = [
  {
    name: 'System Design',
    score: 8,
    question: 'How would you design a URL shortener?',
    note: 'You estimated traffic before choosing a database. That made your case for caching clear.',
    next: 'Explain what happens when two links get the same short code. Sketch the retry path.',
  },
  {
    name: 'HR Interview',
    score: 7,
    question: 'Tell me about a time you disagreed with a teammate.',
    note: 'You explained both points of view and described how you tested each approach.',
    next: 'End with the outcome. Describe what the team chose and one measurable change that followed.',
  },
  {
    name: 'React',
    score: 9,
    question: 'How would you speed up a slow product list?',
    note: 'You used the profiler to find an expensive render and explained why stable keys matter.',
    next: 'Compare pagination with windowing for a list of 10,000 rows. Include keyboard navigation in your answer.',
  },
];
const questions = [
  [
    'Who will I practice with?',
    'You choose an interviewer from the approved profiles available for your topic. Check their background, experience and open times before you send a request.',
  ],
  [
    'How long does an interview take?',
    'Choose a session of ' +
      durations.join(', ').replace(/, (\d+)$/, ' or $1') +
      ' minutes. The calendar shows times in India Standard Time (IST).',
  ],
  [
    'What does a session cost?',
    'The booking summary shows the price for your chosen session before you request it. If a payment is required, wait for the interviewer to accept and follow the instructions in your workspace.',
  ],
  [
    'What should I have ready?',
    'For student registration, prepare your education details and a PDF résumé up to 2 MB. For the interview, use a device with a working microphone and a reliable internet connection.',
  ],
  [
    'Can I review my feedback later?',
    'Yes. When your interviewer submits feedback, you can read it in the Feedback section of your workspace and download a copy.',
  ],
];
function TopicIcon({ topic }: { topic: string }) {
  const Icon =
    topic === 'React'
      ? null
      : topic === 'Python'
        ? CodeXml
        : topic === 'System Design'
          ? Network
          : /SQL|Mongo|Oracle/.test(topic)
            ? Database
            : /Stack/.test(topic)
              ? Layers3
              : /Interview|Communication/.test(topic)
                ? MessagesSquare
                : /AWS|Azure/.test(topic)
                  ? Cloud
                  : /DevOps|Docker|Kubernetes/.test(topic)
                    ? Server
                    : /Data Science|Machine|AI/.test(topic)
                      ? BrainCircuit
                      : /Security|Hacking/.test(topic)
                        ? ShieldCheck
                        : topic === 'DSA'
                          ? Blocks
                          : Braces;
  return Icon ? (
    <Icon />
  ) : (
    <svg viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="1.65">
      <circle cx="15" cy="15" r="2.4" fill="currentColor" stroke="none" />
      {[0, 60, 120].map((n) => (
        <ellipse key={n} cx="15" cy="15" rx="14" ry="5.4" transform={'rotate(' + n + ' 15 15)'} />
      ))}
    </svg>
  );
}
function TopicBrowser() {
  const [expanded, setExpanded] = useState(false),
    [term, setTerm] = useState('');
  const [category, setCategory] = useState('All');
  const search = useRef<HTMLInputElement>(null);
  const group: readonly string[] | undefined = categories.find(
    ([label]) => category === label
  )?.[1];
  const results = expanded
    ? ordered.filter(
        (t) =>
          (!group || group.includes(t)) &&
          [t, aliases[t] || ''].some((value) => normalize(value).includes(normalize(term)))
      )
    : featured;
  function clear() {
    setTerm('');
    setCategory('All');
  }
  return (
    <section className="market-wrap topic-block" id="topics" aria-labelledby="topic-title">
      <div className="market-heading">
        <h2 id="topic-title">Explore interview topics</h2>
        <button
          className="market-link"
          aria-expanded={expanded}
          aria-controls="topic-list"
          onClick={() => {
            setExpanded(!expanded);
            clear();
            if (!expanded)
              requestAnimationFrame(() => search.current?.focus({ preventScroll: true }));
          }}
        >
          {expanded ? 'Show fewer topics' : 'View all ' + topics.length + ' topics'}{' '}
          {expanded ? <ChevronDown className="flip" /> : <ArrowRight />}
        </button>
      </div>
      {expanded && (
        <div className="topic-controls">
          <div className="topic-search">
            <Search size={20} />
            <input
              ref={search}
              type="search"
              value={term}
              aria-label="Search interview topics"
              placeholder="Search topics"
              onChange={(e) => setTerm(e.target.value)}
            />
            <span aria-live="polite">
              {results.length} of {topics.length}
            </span>
          </div>
          <div className="topic-categories" role="group" aria-label="Filter by category">
            {['All', ...categories.map(([name]) => name)].map((label) => (
              <button
                key={label}
                aria-pressed={label === category}
                onClick={() => setCategory(label)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="topic-list" id="topic-list">
        {results.map((topic) => (
          <Link
            prefetch={false}
            key={topic}
            href={book + '?topic=' + encodeURIComponent(topic)}
            data-tone={ordered.indexOf(topic) % 6}
          >
            <span aria-hidden="true">
              <TopicIcon topic={topic} />
            </span>
            {topic}
            <ChevronRight size={15} />
          </Link>
        ))}
      </div>
      {results.length === 0 && (
        <p role="status">
          No topics match these filters.{' '}
          <button
            className="market-link"
            onClick={() => {
              clear();
              search.current?.focus();
            }}
          >
            Clear search
          </button>
        </p>
      )}
      <p className="topic-foot">
        <CalendarDays size={16} /> Select a topic, then sign in to see available times.
      </p>
    </section>
  );
}
function ExampleCall() {
  return (
    <figure className="call-scene" aria-label="Example of a one-on-one interview">
      <div className="call-frame">
        <Image
          src="/interviewer.webp"
          className="coach"
          alt="Interviewer smiling on a video call"
          width={1120}
          height={696}
          priority
          unoptimized
        />
        <div className="call-label">
          <i />
          Live mock interview
        </div>
        <span className="call-time">
          <Clock3 /> 24:18
        </span>
        <div className="call-name">
          <span className="audio-wave" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>{' '}
          Interviewer
        </div>
        <div className="call-guest">
          <Image
            src="/candidate.webp"
            width={512}
            height={318}
            alt="Candidate wearing headphones"
            priority
            unoptimized
          />
          <span>You</span>
        </div>
      </div>
      <a className="score-float" href="#feedback">
        <span className="score-dial">
          8<small>/10</small>
        </span>
        <span>
          <strong>Interview score</strong>See sample feedback <ArrowUpRight size={14} />
        </span>
      </a>
    </figure>
  );
}
function Report() {
  const [active, select] = useState(0);
  const report = reports[active];
  return (
    <section id="feedback" className="market-wrap report-block" aria-labelledby="feedback-title">
      <div className="report-intro">
        <span className="market-kicker">Personal feedback</span>
        <h2 id="feedback-title">Know what to practice next.</h2>
        <p>
          Pick a sample interview to see what the candidate did well and how they could improve
          their answer.
        </p>
        <div className="report-options" role="group" aria-label="Choose a sample report">
          {reports.map(({ name }, i) => (
            <button key={name} aria-pressed={i === active} onClick={() => select(i)}>
              {name}
            </button>
          ))}
        </div>
        <Link
          prefetch={false}
          className="market-link report-link"
          href={book + '?topic=' + encodeURIComponent(report.name)}
        >
          Book a session on this topic <ArrowRight />
        </Link>
      </div>
      <article className="report-paper" aria-live="polite">
        <header>
          <span>
            <FileChartColumn />
            Sample feedback
          </span>
          <strong>
            <span className="sample-meter" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => (
                <i key={i} data-filled={i < report.score} />
              ))}
            </span>
            {report.score}
            <small>/10</small>
          </strong>
        </header>
        <div key={report.name}>
          <span>{report.name}</span>
          <h3>{report.question}</h3>
          <h4>
            <CircleCheck />
            What worked
          </h4>
          <p>{report.note}</p>
          <h4>
            <ArrowUpRight />
            Try this next
          </h4>
          <p>{report.next}</p>
        </div>
      </article>
    </section>
  );
}
export default function Landing() {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState('');
  const toggle = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  useEffect(() => {
    const sections = links.map(([, id]) => document.getElementById(id));
    function update() {
      const nearEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
      // Tall screens can show several complete sections at the last scroll position.
      if (nearEnd) {
        const target = sections.find((el) => el?.id === window.location.hash.slice(1));
        setSection(target && target.getBoundingClientRect().top >= 78 ? target.id : 'faq');
        return;
      }
      const visible = sections.find((el) => el && el.getBoundingClientRect().bottom > 100);
      setSection(visible && visible.getBoundingClientRect().top <= 100 ? visible.id : '');
    }
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.addEventListener('hashchange', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('hashchange', update);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    navigation.current?.querySelector('a')?.focus({ preventScroll: true });
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open]);
  return (
    <div className="market" id="top">
      <a href="#main" className="market-skip">
        Skip to content
      </a>
      <header
        className="market-header"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
        }}
      >
        <div className="market-wrap">
          <Link prefetch={false} href="/" aria-label="Rock Interviews home">
            <Brand />
          </Link>
          <nav ref={navigation} aria-label="Main" id="site-links" data-open={open}>
            {links.map(([name, id]) => (
              <a
                key={id}
                aria-current={section === id ? 'location' : undefined}
                onClick={() => setOpen(false)}
                href={'#' + id}
              >
                {name}
              </a>
            ))}
            <Link prefetch={false} className="mobile-register" href={signup}>
              Create an account <ArrowUpRight size={17} />
            </Link>
          </nav>
          <div className="market-actions">
            <ThemeToggle />
            <Link prefetch={false} href="/?role=student">
              Sign in
            </Link>
            <Link prefetch={false} className="sea-button" href={signup}>
              Get started <ArrowUpRight size={17} />
            </Link>
            <button
              ref={toggle}
              className="market-menu"
              aria-controls="site-links"
              aria-expanded={open}
              aria-label={open ? 'Close navigation' : 'Open navigation'}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main id="main">
        <section className="market-hero" aria-labelledby="intro-title">
          <div className="market-wrap">
            <div className="market-copy">
              <div className="market-kicker">
                <AudioLines /> One-on-one mock interviews
              </div>
              <h1 id="intro-title">
                Ace your next{' '}
                <em>
                  interview.
                  <svg viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M1 17Q121 -8 298 9Q155 4 9 20Z" fill="currentColor" />
                  </svg>
                </em>
              </h1>
              <p>
                Practice with an industry professional. Get a score out of 10, written feedback and
                a plan for your next round.
              </p>
              <div className="hero-actions">
                <Link prefetch={false} className="sea-button" href={book}>
                  Book a mock interview <ArrowRight size={19} />
                </Link>
                <PracticeRound />
              </div>
              <ul>
                <li>
                  <Check />
                  Live video
                </li>
                <li>
                  <Check />
                  {durations[0]}–{durations[durations.length - 1]} min
                </li>
                <li>
                  <Check />
                  Written feedback
                </li>
              </ul>
            </div>
            <ExampleCall />
          </div>
        </section>
        <TopicBrowser />
        <section className="market-steps" id="how" aria-labelledby="steps-title">
          <div className="market-wrap">
            <span className="market-kicker">How it works</span>
            <h2 id="steps-title">From booking to feedback</h2>
            <ol>
              {tracks.map(({ title, text, Icon }, i) => (
                <li key={title}>
                  <div>
                    <span className="step-icon">
                      <Icon />
                    </span>
                    <span className="step-number">0{i + 1}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <Report />
        <section className="market-wrap" id="interviewers" aria-labelledby="apply-title">
          <div className="mentor-band">
            <div>
              <span className="market-kicker">For interviewers</span>
              <h2 id="apply-title">Share your experience.</h2>
              <p>
                Choose your topics, set weekly hours and help candidates practice real interview
                questions.
              </p>
            </div>
            <Link prefetch={false} className="sea-button" href="/?role=interviewer&register=1">
              Apply to interview <ArrowUpRight size={19} />
            </Link>
          </div>
        </section>
        <section id="faq" className="market-wrap questions-block" aria-labelledby="faq-title">
          <div>
            <span className="market-kicker">FAQ</span>
            <h2 id="faq-title">Common questions</h2>
            <a className="market-link" href="#topics">
              Find your topic <ArrowRight />
            </a>
          </div>
          <div>
            {questions.map(([title, answer]) => (
              <details key={title}>
                <summary>
                  {title}
                  <Plus size={21} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <div className="market-wrap">
          <Link prefetch={false} href="/" aria-label="Rock Interviews home">
            <Brand />
          </Link>
          <nav aria-label="Workspace sign-in">
            <Link prefetch={false} href="/?role=student">
              Student sign-in
            </Link>
            <Link prefetch={false} href="/?role=interviewer">
              Interviewer sign-in
            </Link>
            <Link prefetch={false} href="/?role=admin">
              Admin sign-in
            </Link>
          </nav>
          <a className="back-top" href="#top" aria-label="Back to top">
            <ArrowUp size={19} />
          </a>
        </div>
      </footer>
    </div>
  );
}
