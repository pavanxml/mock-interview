import { requireWorkspace } from '@/lib/session';
import Workspace from '@/components/Workspace';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const data = await requireWorkspace('student');
  const { topic } = await searchParams;
  return <Workspace initial={data} tab="book" topic={topic} />;
}
