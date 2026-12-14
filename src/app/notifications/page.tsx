import { requireSession } from '@/lib/session';
import Workspace from '@/components/Workspace';
export default async function Page() {
  const user = await requireSession();
  return <Workspace role={user.role} tab={'notifications'} />;
}
