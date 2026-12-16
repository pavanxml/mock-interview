import { topics } from '@/lib/model';
import AuthScreen from './components/AuthScreen';

export type AuthParams = {
  role?: string;
  setup?: string;
  register?: string;
  book?: string;
  topic?: string;
};
export default async function SignIn({ searchParams }: { searchParams: Promise<AuthParams> }) {
  const { role, setup, register, book, topic } = await searchParams;
  return (
    <AuthScreen
      initial={role === 'admin' || role === 'interviewer' ? role : 'student'}
      create={role === 'admin' ? setup === '1' : register === '1'}
      booking={book === '1' ? (topic && topics.includes(topic) ? topic : '') : undefined}
    />
  );
}
