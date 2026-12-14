import AuthScreen from './components/AuthScreen';
export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; setup?: string }>;
}) {
  const { role, setup } = await searchParams;
  return (
    <AuthScreen
      initial={role === 'admin' || role === 'interviewer' ? role : 'student'}
      setup={role === 'admin' && setup === '1'}
    />
  );
}
