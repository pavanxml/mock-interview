import SignIn, { type AuthParams } from './sign-up-login-screen/page';
import Landing from '@/components/Landing';

export default async function Home({ searchParams }: { searchParams: Promise<AuthParams> }) {
  const { role, setup, register, book } = await searchParams;
  if (role || setup || register || book) return <SignIn searchParams={searchParams} />;
  return <Landing />;
}
