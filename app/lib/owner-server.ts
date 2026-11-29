import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createAuthClient } from './auth-server';
import { getDashboardAccess } from './admin-access';

export const requireOwner = cache(async () => {
  const db = await createAuthClient({ writable: false });
  const access = await getDashboardAccess(db);

  if (access.status === 'unavailable') throw new Error('تعذّر التحقق من صلاحيات حساب المالك مؤقتًا.');
  if (access.status === 'signed-out') redirect('/owner/login');
  if (access.role === 'admin') redirect('/admin');
  if (access.role !== 'owner') redirect('/owner/login?error=forbidden');
  return { db, ownerId: access.user.id };
});
