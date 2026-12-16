'use client';
import { useState } from 'react';
import { ChevronDown, CalendarDays, ChevronLeft, ChevronRight, Clock3, Save } from 'lucide-react';
import { toast } from 'sonner';
import { dates, hourLabel, slotKey, weekdays, type Summary, type Booking } from '@/lib/model';
import { Availability, availability } from './Fields';
import type { Act } from './Booking';

export function indiaDate(instant = Date.now()) {
  return new Date(instant + 330 * 60000).toISOString().slice(0, 10);
}
export function dayLabel(day: string) {
  return new Date(day).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// Date keys represent calendar days in India. Keep arithmetic independent of the browser zone.
export function Calendar({
  selected,
  onSelect,
  marked,
  enabled,
  range,
}: {
  selected: string;
  onSelect: (day: string) => void;
  marked: string[];
  enabled?: string[];
  range?: string[];
}) {
  const today = indiaDate();
  const [chosenMonth, setMonth] = useState((selected || range?.[0] || today).slice(0, 7));
  const month = range && chosenMonth < range[0].slice(0, 7) ? range[0].slice(0, 7) : chosenMonth;
  const [year, m] = month.split('-').map(Number);
  const offset = new Date(Date.UTC(year, m - 1, 1)).getUTCDay();
  const length = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const move = (direction: number) =>
    new Date(Date.UTC(year, m - 1 + direction, 1)).toISOString().slice(0, 7);
  const previous = move(-1),
    next = move(1);
  const name = new Date(month + '-01').toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  });
  return (
    <div className="month-view">
      <div className="between">
        <strong aria-live="polite">{name}</strong>
        <div className="row">
          {!range && (
            <button
              className="text-link"
              type="button"
              onClick={() => {
                setMonth(today.slice(0, 7));
                onSelect(today);
              }}
            >
              Today
            </button>
          )}
          <button
            type="button"
            aria-label="Previous month"
            disabled={!!range && previous < range[0].slice(0, 7)}
            onClick={() => setMonth(previous)}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            aria-label="Next month"
            disabled={!!range && next > range[range.length - 1].slice(0, 7)}
            onClick={() => setMonth(next)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
      <div className="month-grid">
        {weekdays.map((d) => (
          <span key={d}>{d}</span>
        ))}
        {Array.from({ length }, (_, i) => {
          const key = month + '-' + String(i + 1).padStart(2, '0');
          return (
            <button
              type="button"
              key={key}
              style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              aria-label={dayLabel(key)}
              aria-pressed={key === selected}
              aria-current={key === today ? 'date' : undefined}
              disabled={enabled && !enabled.includes(key)}
              className={marked.includes(key) ? 'marked' : ''}
              onClick={() => onSelect(key)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Keep the next seven dates in reach when the side calendar stacks below the list.
export function CompactAgenda({
  bookings,
  filter,
  onSelect,
}: {
  bookings: Booking[];
  filter: string;
  onSelect: (day: string) => void;
}) {
  const [expanded, expand] = useState(false);
  const today = indiaDate();
  const anchor = filter || today;
  const start =
    filter && (filter < today || Date.parse(filter) - Date.parse(today) >= 7 * 86400000)
      ? filter
      : today;
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.parse(start) + i * 86400000).toISOString().slice(0, 10)
  );
  const marked = bookings.map((b) => indiaDate(Date.parse(b.starts)));
  const select = (day: string) => {
    onSelect(filter === day ? '' : day);
    expand(false);
  };
  return (
    <section className="compact-agenda panel" aria-label="Interview calendar">
      <div className="between">
        <button type="button" aria-expanded={expanded} onClick={() => expand(!expanded)}>
          <CalendarDays size={16} />
          {expanded
            ? 'Back to week'
            : new Date(anchor).toLocaleDateString('en-GB', {
                timeZone: 'UTC',
                month: 'long',
                year: 'numeric',
              })}
          <ChevronDown size={15} />
        </button>
        {filter ? (
          <button onClick={() => select(filter)} className="text-link" type="button">
            Clear date
          </button>
        ) : (
          <small>India time</small>
        )}
      </div>
      {expanded ? (
        <Calendar selected={filter} marked={marked} onSelect={select} />
      ) : (
        <div className="week-strip">
          {days.map((day) => {
            const n = marked.filter((d) => d === day).length;
            return (
              <button
                key={day}
                type="button"
                aria-pressed={day === filter}
                aria-current={day === today ? 'date' : undefined}
                aria-label={dayLabel(day) + ', ' + n + (n === 1 ? ' interview' : ' interviews')}
                onClick={() => select(day)}
              >
                <small>{weekdays[new Date(day).getUTCDay()]}</small>
                <strong>{Number(day.slice(-2))}</strong>
                {n > 0 && <i />}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function Agenda({
  bookings,
  filter,
  onSelect,
}: {
  bookings: Booking[];
  filter: string;
  onSelect: (s: string) => void;
}) {
  const marked = bookings.map((b) => indiaDate(Date.parse(b.starts)));
  return (
    <aside className="panel agenda stack">
      <div className="between">
        <h2>
          <CalendarDays size={19} /> Calendar
        </h2>
        <small className="zone">
          <Clock3 size={13} /> IST
        </small>
      </div>
      <Calendar selected={filter} onSelect={onSelect} marked={marked} />
      <div className="between calendar-key">
        <small>
          <i /> Active bookings
        </small>
        {filter && (
          <button className="text-link" onClick={() => onSelect('')}>
            Clear date
          </button>
        )}
      </div>
    </aside>
  );
}

export function AvailabilityEditor({ data, act }: { data: Summary; act: Act }) {
  const { user, bookings } = data;
  const [days, setDays] = useState(user.days);
  const [hours, setHours] = useState(user.hours);
  const range = dates();
  const reserved = new Set(
    bookings
      .filter((b) => !['declined', 'cancelled', 'expired'].includes(b.state))
      .map((b) => b.starts)
  );
  const offered = (date: string) =>
    days.includes(new Date(date).getUTCDay())
      ? hours.filter((h) => !reserved.has(slotKey(date, h)))
      : [];
  const available = range.filter((d) => offered(d).length);
  const [selected, pick] = useState(available[0] || range[0]);
  const day = range.includes(selected) ? selected : range[0];
  const times = offered(day);
  return (
    <div className="weekly-grid">
      <form
        className="panel stack weekly-form"
        onChange={(e) => {
          const form = new FormData(e.currentTarget);
          setDays(form.getAll('days').map(Number));
          setHours(form.getAll('hours').map(Number));
        }}
        onSubmit={(e) => {
          e.preventDefault();
          try {
            act('availability', availability(new FormData(e.currentTarget)), 'Availability saved');
          } catch (ex) {
            toast.error((ex as Error).message);
          }
        }}
      >
        <div>
          <h2>
            <Clock3 size={19} /> Weekly availability
          </h2>
          <p>Choose recurring one-hour slots. Existing bookings stay in place.</p>
        </div>
        <Availability user={user} />
        <div className="between save-row">
          <small>
            {days.length} days per week · {available.reduce((sum, d) => sum + offered(d).length, 0)}{' '}
            open slots in 14 days
          </small>
          <button className="primary">
            <Save size={16} /> Save availability
          </button>
        </div>
      </form>
      <div className="panel stack preview">
        <div className="between">
          <h2>
            <CalendarDays size={19} /> Schedule preview
          </h2>
          <small className="zone">Next 14 days</small>
        </div>
        <Calendar range={range} selected={day} onSelect={pick} marked={available} enabled={range} />
        <div className="calendar-key">
          <small>
            <i /> Open dates · India time
          </small>
        </div>
        <div>
          <h3>{dayLabel(day)}</h3>
          {times.length ? (
            <div className="row open-times">
              {times.map((h) => (
                <span key={h}>{hourLabel(h)}</span>
              ))}
            </div>
          ) : (
            <p>No open slots on this date.</p>
          )}
        </div>
      </div>
    </div>
  );
}
