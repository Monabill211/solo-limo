import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'سولو ليمو | لوحة المالك',
  robots: { index: false, follow: false },
};

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return <div dir="rtl" lang="ar" className="min-h-screen bg-navy text-white">{children}</div>;
}
