export const homes = {
  student: '/student-dashboard',
  interviewer: '/interviewer-portal',
  admin: '/admin-dashboard',
} as const;
export type Role = keyof typeof homes;
export const topics = [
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
  'DevOps',
  'AWS',
  'Azure',
  'Docker',
  'Kubernetes',
  'Cyber Security',
  'Ethical Hacking',
  'Networking',
  'SQL',
  'Oracle',
  'MongoDB',
  'Data Science',
  'Machine Learning',
  'AI',
  'Testing',
  'Automation Testing',
  'HR Interview',
  'Behavioral Interview',
  'Communication Skills',
  'System Design',
  'DSA',
];
export const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const hours = Array.from({ length: 13 }, (_, i) => 8 + i);
export const durations = [10, 20, 30, 40, 50, 60];
export const hourLabel = (h: number) => (h % 12 || 12) + ':00 ' + (h >= 12 ? 'PM' : 'AM');
export const dateLabel = (time: string) =>
  new Date(time).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }) + ' IST';
export const money = (rupees: number) => (rupees ? '₹' + rupees.toLocaleString('en-IN') : 'Free');
export type Person = {
  id: string;
  role: Role;
  demo: boolean;
  name: string;
  email: string;
  org: string;
  phone?: string;
  designation: string;
  experience: string;
  linkedin: string;
  bio: string;
  topics: string[];
  days: number[];
  hours: number[];
  year: string;
  status: string;
  resume: boolean;
};
export type Plan = { enabled: boolean; upi: string; payee: string; price: number };
export type Booking = {
  id: string;
  student: string;
  interviewer: string;
  candidate: string;
  mentor: string;
  topic: string;
  starts: string;
  minutes: number;
  state: string;
  amount: number;
  upi: string;
  payee: string;
  reference: string;
  paid: boolean;
  meeting: string;
  feedback: string;
  score: number;
  rating: number;
  review: string;
  resume: boolean;
};
export type Notice = { id: string; body: string; seen: boolean; created: string };
export type Summary = {
  user: Person;
  bookings: Booking[];
  notices: Notice[];
  people: Person[];
  plan: Plan;
  slots: Record<string, string[]>;
  audit: { body: string; created: string }[];
};
export const statusLabels: Record<string, string> = {
  requested: 'Awaiting interviewer',
  accepted: 'Payment due',
  checking: 'Verifying transfer',
  scheduled: 'Scheduled',
  completed: 'Completed',
  declined: 'Declined',
  cancelled: 'Cancelled',
  expired: 'Expired',
};
export const slotKey = (date: string, hour: number) =>
  new Date(date + 'T' + String(hour).padStart(2, '0') + ':00:00+05:30').toISOString();
export function dates() {
  const first = new Date(Date.now() + 330 * 60000);
  return Array.from({ length: 14 }, (_, i) =>
    new Date(first.getTime() + (i + 1) * 86400000).toISOString().slice(0, 10)
  );
}
