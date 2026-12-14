import { requireWorkspace } from '@/lib/session';
import Workspace from '@/components/Workspace';
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const data = await requireWorkspace('student');
  return <Workspace initial={data} tab={(await searchParams).tab || 'overview'} />;
}
