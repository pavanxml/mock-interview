import { topics } from '@/lib/model';
import { requireWorkspace } from '@/lib/session';
import Workspace from '@/components/Workspace';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const params = await searchParams;
  const topic = params.topic && topics.includes(params.topic) ? params.topic : undefined;
  const data = await requireWorkspace('student', { topic });
  return <Workspace initial={data} tab="book" topic={topic} />;
}
