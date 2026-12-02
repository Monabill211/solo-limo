import PageHero from '@/app/components/PageHero';
import { getTranslations } from 'next-intl/server';
import JsonLd from '@/app/components/JsonLd';
import { getCatalogList } from '@/app/lib/public-catalog';
import { breadcrumbs, staticMetadata } from '@/app/lib/seo';
import { publicPages } from '@/app/lib/site';
import CarsList from './CarsList';

export const generateMetadata = () => staticMetadata('cars');

export default async function Page() {
  const [t, initial] = await Promise.all([getTranslations('Seo'), getCatalogList('car')]);
  return <>
    <JsonLd data={breadcrumbs([
      { name: t('homeLabel'), path: '/' },
      { name: t('pages.cars.title'), path: publicPages.cars.path },
    ])} />
    <PageHero page="cars" />
    <CarsList initial={initial} />
  </>;
}
