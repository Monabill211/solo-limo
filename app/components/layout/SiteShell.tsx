'use client';

// لوحات التحكم لها قوائم خاصة بها.

import { usePathname } from 'next/navigation';
import FollowButton from './FollowButton';

export default function SiteShell({
  header,
  footer,
  children,
}: {
  header: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isDashboard = /^\/(admin|owner)(\/|$)/.test(pathname);

  if (isDashboard) return <>{children}</>;

  return (
    <>
      {header}
      <main className="flex-1">{children}</main>
      {footer}
      <FollowButton key={pathname} booking={pathname === '/booking'} />
    </>
  );
}