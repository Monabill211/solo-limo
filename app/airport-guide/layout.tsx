import PageHero from '@/app/components/PageHero';
import { getTranslations } from 'next-intl/server';
import JsonLd from '@/app/components/JsonLd';
import { breadcrumbs, staticMetadata } from '@/app/lib/seo';
import { publicPages } from '@/app/lib/site';

export const generateMetadata = () => staticMetadata('airport');

export default async function AirportLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('Seo');
  return <>
    <JsonLd data={breadcrumbs([
      { name: t('homeLabel'), path: '/' },
      { name: t('pages.airport.title'), path: publicPages.airport.path },
    ])} />
    <PageHero page="airport" />
    {children}
  </>;
}
