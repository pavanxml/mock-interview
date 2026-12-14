import { requireWorkspace } from '@/lib/session';
import Workspace from '@/components/Workspace';
export default async function Page() {
  const data = await requireWorkspace();
  return <Workspace initial={data} tab={'notifications'} />;
}
