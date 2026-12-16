'use client';

import Link from 'next/link';
import '@/styles/practice.css';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';

// Keep the topic names identical to the public booking options.
const rounds = [
  {
    topic: 'React',
    prompt: 'How would you speed up a slow product list?',
    tips: [
      'Reproduce the slowdown and measure rendering time with the React Profiler.',
      'Explain which rows update and why. Check keys and avoid unnecessary work.',
      'Compare pagination with rendering just the visible rows, then measure again.',
    ],
  },
  {
    topic: 'Python',
    prompt: 'How would you find the ten most frequent words in a file too large for memory?',
    tips: [
      'Clarify how to treat punctuation, case and repeated words.',
      'Read one line at a time and update a Counter. Use most_common(10) at the end.',
      'Explain when the vocabulary itself might exceed memory and how you could split it across files.',
    ],
  },
  {
    topic: 'System Design',
    prompt: 'How would you design a URL shortener?',
    tips: [
      'Estimate the number of new links and redirects per day.',
      'Describe how to generate a short code, store its destination and handle collisions.',
      'Explain how to cache popular links and invalidate expired ones.',
    ],
  },
  {
    topic: 'SQL',
    prompt: 'How would you find customers who have never placed an order?',
    tips: [
      'Identify the customer key and how it relates to the orders table.',
      'Use NOT EXISTS or a left join and check for a missing order ID.',
      'Test customers with zero, one and multiple orders. Consider how to handle cancellations.',
    ],
  },
  {
    topic: 'Java Full Stack',
    prompt: 'A customer clicks “Place order” twice. How would you prevent a duplicate order?',
    tips: [
      'Disable the button while the request is pending and explain how retries can still occur.',
      'Send one unique key per checkout attempt and enforce uniqueness in the database.',
      'Explain how a repeated request receives the original result. Test simultaneous requests.',
    ],
  },
  {
    topic: 'HR Interview',
    prompt: 'Tell me about a time you disagreed with a teammate.',
    tips: [
      'Set the scene and explain the shared goal.',
      'Describe each point of view and what you did to reach a decision.',
      'Share the outcome and what you would do differently next time.',
    ],
  },
];
const duration = 90;

function Countdown() {
  const [remaining, setRemaining] = useState(duration * 1000);
  const [deadline, setDeadline] = useState<number | null>(null);
  const seconds = Math.ceil(remaining / 1000);

  useEffect(() => {
    if (deadline === null) return;
    // Recalculate from elapsed time even if the browser throttled a background tab.
    const tick = window.setInterval(() => {
      const left = Math.max(0, deadline - Date.now());
      setRemaining(left);
      if (!left) setDeadline(null);
    }, 200);
    return () => window.clearInterval(tick);
  }, [deadline]);

  function toggle() {
    if (deadline !== null) {
      setRemaining(Math.max(0, deadline - Date.now()));
      setDeadline(null);
    } else {
      const ms = remaining || duration * 1000;
      setRemaining(ms);
      setDeadline(Date.now() + ms);
    }
  }
  return (
    <div className="practice-clock">
      <div className="timer-row">
        <span role="timer" aria-label="Time remaining">
          <Timer size={20} />
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </span>
        <button onClick={toggle}>
          {deadline !== null ? <Pause size={15} /> : <Play size={15} />}
          {deadline !== null
            ? 'Pause'
            : !seconds
              ? 'Try again'
              : remaining < duration * 1000
                ? 'Resume'
                : 'Start timer'}
        </button>
        <button
          aria-label="Reset timer"
          title="Reset timer"
          onClick={() => {
            setDeadline(null);
            setRemaining(duration * 1000);
          }}
        >
          <RotateCcw size={17} />
        </button>
      </div>
      <progress max={duration} value={seconds} aria-label="Seconds left" />
      <p role="status">
        {seconds
          ? 'Answer out loud at your own pace. Nothing is recorded.'
          : 'Time’s up. Compare your answer with the tips below.'}
      </p>
    </div>
  );
}

export default function PracticeRound() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const round = active === null ? null : rounds[active];
  return (
    <>
      <button
        className="try-round"
        aria-haspopup="dialog"
        onClick={() => {
          setActive(0);
          dialog.current?.showModal();
        }}
      >
        <span>
          <Play size={13} fill="currentColor" />
        </span>
        Try a question
      </button>
      <dialog
        className="practice-round"
        ref={dialog}
        aria-labelledby="practice-title"
        onClose={() => setActive(null)}
      >
        <header>
          <h2 id="practice-title">Practice round</h2>
          <button aria-label="Close practice" onClick={() => dialog.current?.close()}>
            <X size={22} />
          </button>
        </header>
        {round && (
          <div className="practice-body">
            <label>
              <select
                aria-label="Practice topic"
                value={active ?? 0}
                onChange={(e) => setActive(Number(e.target.value))}
              >
                {rounds.map(({ topic }, i) => (
                  <option key={topic} value={i}>
                    {topic}
                  </option>
                ))}
              </select>
              <ChevronDown size={18} />
            </label>
            <h3 aria-live="polite">{round.prompt}</h3>
            <Countdown key={round.topic} />
            <details key={'tips-' + round.topic}>
              <summary>
                <Lightbulb size={18} />
                Answer tips
                <ChevronDown size={18} />
              </summary>
              <ul>
                {round.tips.map((tip) => (
                  <li key={tip}>
                    <Check size={17} />
                    {tip}
                  </li>
                ))}
              </ul>
            </details>
            <Link
              prefetch={false}
              className="sea-button"
              href={'/student-interview-booking?topic=' + encodeURIComponent(round.topic)}
              onClick={() => dialog.current?.close()}
            >
              Book a live interview <ArrowRight size={18} />
            </Link>
          </div>
        )}
      </dialog>
    </>
  );
}
