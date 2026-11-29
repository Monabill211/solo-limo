import { staticMetadata } from '@/app/lib/seo';

export const generateMetadata = () => staticMetadata('about');

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
