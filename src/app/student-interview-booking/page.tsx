import { requireWorkspace } from '@/lib/session';
import Workspace from '@/components/Workspace';
export default async function Page() {
  const data = await requireWorkspace('student');
  return <Workspace initial={data} tab={'book'} />;
}
