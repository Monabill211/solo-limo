import { requireOwner } from '@/app/lib/owner-server';
import PasswordForm from './PasswordForm';

export default async function PasswordPage() {
  await requireOwner();
  return <PasswordForm />;
}
