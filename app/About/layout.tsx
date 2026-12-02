import PageHero from '@/app/components/PageHero';
import { staticMetadata } from '@/app/lib/seo';

export const generateMetadata = () => staticMetadata('about');

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return <><PageHero page="about" />{children}</>;
}
