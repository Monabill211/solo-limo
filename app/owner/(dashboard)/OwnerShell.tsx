'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/app/lib/supabase/client';
import { button, buttonSpacing, DataError } from '@/app/components/owners/OwnerData';

const links = [
  ['/owner', 'نظرة عامة'],
  ['/owner/apartments', 'الشقق'],
  ['/owner/bookings', 'الحجوزات'],
  ['/owner/payouts', 'الدفعات'],
  ['/owner/password', 'كلمة المرور'],
];

export default function OwnerShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [error, setError] = useState('');

  async function logout() {
    const { error } = await createClient().auth.signOut({ scope: 'local' });
    if (error) setError('تعذّر تسجيل الخروج. ' + error.message);
    else window.location.replace('/owner/login');
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 border-b border-line bg-navy-light lg:border-b-0 lg:border-e" style={{ padding: '1.25rem' }}>
        <div className="font-extrabold text-gold">سولو ليمو | لوحة المالك</div>
        <nav aria-label="لوحة المالك" className="flex flex-wrap gap-1 lg:flex-col">
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined} prefetch={false}
              className={pathname === href ? 'rounded-xl bg-gold/15 font-bold text-gold-light' : 'rounded-xl text-muted hover:bg-navy hover:text-white'}
              style={buttonSpacing}>{label}</Link>
          ))}
        </nav>
        <button type="button" className={button} style={buttonSpacing} onClick={logout}>تسجيل الخروج</button>
        {error && <DataError message={error} />}
      </aside>
      <main className="min-w-0" style={{ padding: 'clamp(1rem, 3vw, 2rem)' }}>{children}</main>
    </div>
  );
}
