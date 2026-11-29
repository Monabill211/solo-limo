import { requireOwner } from '@/app/lib/owner-server';
import OwnerShell from './OwnerShell';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return <OwnerShell>{children}</OwnerShell>;
}
