import { ChartPie, Clock3, GraduationCap, MessagesSquare, Star, Target } from 'lucide-react';
import type { Booking } from '@/lib/model';

function average(values: number[]) {
  if (!values.length) return null;
  return (values.reduce((sum, n) => sum + n, 0) / values.length).toFixed(1);
}

export function BookingBreakdown({ bookings }: { bookings: Booking[] }) {
  if (!bookings.length) return null;
  const counts = [0, 0, 0, 0];
  for (const { state } of bookings) {
    if (state === 'completed') counts[0]++;
    else if (state === 'scheduled') counts[1]++;
    else if (['requested', 'accepted', 'checking'].includes(state)) counts[2]++;
    else counts[3]++;
  }
  const labels = ['Completed', 'Scheduled', 'Pending', 'Closed'];
  const colors = ['#14b896', '#3474ef', '#f59e27', '#94a3b8'];
  let end = 0;
  const arcs = counts.map((n, i) => {
    const start = end;
    end += (n / bookings.length) * 100;
    return colors[i] + ' ' + start + '% ' + end + '%';
  });
  return (
    <section className="panel breakdown">
      <h2>
        <ChartPie size={18} /> Booking breakdown
      </h2>
      <div className="breakdown-body">
        <div
          className="booking-ring"
          style={{ background: 'conic-gradient(' + arcs.join(',') + ')' }}
        >
          <div>
            <strong>{bookings.length}</strong>
            <small>Total</small>
          </div>
        </div>
        <dl>
          {labels.map((label, i) => (
            <div key={label}>
              <dt>
                <i style={{ background: colors[i] }} />
                {label}
              </dt>
              <dd>{counts[i]}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function ResultsStrip({ bookings, tab }: { bookings: Booking[]; tab: string }) {
  const sessions = bookings.filter((b) => b.state === 'completed');
  if (!sessions.length) return null;
  const minutes = sessions.reduce((sum, b) => sum + b.minutes, 0);
  const scores = sessions
    .filter((b) => !!b.feedback && b.score != null)
    .map((b) => Number(b.score));
  const ratings = sessions.filter((b) => b.rating > 0).map((b) => Number(b.rating));
  const reviews = tab === 'reviews';
  const mean = average(reviews ? ratings : scores);
  const metrics = [
    {
      Icon: reviews ? MessagesSquare : GraduationCap,
      label: reviews ? 'Reviews' : 'Completed',
      value: reviews ? ratings.length : sessions.length,
    },
    {
      Icon: reviews ? Star : Target,
      label: reviews ? 'Avg. rating' : 'Avg. score',
      value: mean ? mean + (reviews ? ' / 5' : ' / 10') : '—',
    },
    {
      Icon: Clock3,
      label: 'Session time',
      value:
        minutes < 60
          ? minutes + ' min'
          : Math.floor(minutes / 60) + 'h' + (minutes % 60 ? ' ' + (minutes % 60) + 'm' : ''),
    },
  ];
  return (
    <dl className="panel results-strip" aria-label="Summary of matching interviews">
      {metrics.map(({ Icon, label, value }) => (
        <div key={label}>
          <dt>
            <Icon size={19} />
            {label}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
