import { getTranslations } from 'next-intl/server';
import JsonLd from '@/app/components/JsonLd';
import { getCatalogList } from '@/app/lib/public-catalog';
import { breadcrumbs, staticMetadata } from '@/app/lib/seo';
import { publicPages } from '@/app/lib/site';
import ApartmentsList from './ApartmentsList';

export const generateMetadata = () => staticMetadata('apartments');

export default async function Page() {
  const [t, initial] = await Promise.all([getTranslations('Seo'), getCatalogList('apartment')]);
  return <>
    <JsonLd data={breadcrumbs([
      { name: t('homeLabel'), path: '/' },
      { name: t('pages.apartments.title'), path: publicPages.apartments.path },
    ])} />
    <ApartmentsList initial={initial} />
  </>;
}
