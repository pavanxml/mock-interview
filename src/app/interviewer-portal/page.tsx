import { requireSession } from '@/lib/session';
import Workspace from '@/components/Workspace';
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireSession('interviewer');
  return <Workspace role={user.role} tab={(await searchParams).tab || 'overview'} />;
}
