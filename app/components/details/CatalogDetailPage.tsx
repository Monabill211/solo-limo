import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import JsonLd from '@/app/components/JsonLd';
import { getCatalogItem, type CatalogType } from '@/app/lib/public-catalog';
import { breadcrumbs, noIndex, pageMetadata, trimDescription } from '@/app/lib/seo';
import { absoluteUrl, publicPages, site } from '@/app/lib/site';
import ItemDetails from './ItemDetails';

const routes = { car: publicPages.cars.path, apartment: publicPages.apartments.path } as const;

function imageUrl(image: string) {
  try {
    const url = new URL(image, site.url);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch {
    return null;
  }
  return null;
}

async function getDetail(type: CatalogType, id: string) {
  const [row, locale, t] = await Promise.all([getCatalogItem(type, id), getLocale(), getTranslations('Seo')]);
  if (!row) return null;
  const isAr = locale === 'ar';
  const name = (isAr ? row.name_ar : row.name_en) || (isAr ? row.name_en : row.name_ar);
  const localizedDescription = isAr ? row.description_ar : row.description_en;
  const description = trimDescription(localizedDescription?.trim() || t(type === 'car' ? 'carDescription' : 'apartmentDescription', { name }));
  const images = (row.images ?? []).flatMap((image) => imageUrl(image) ?? []);
  return { row, name, description, images, path: `${routes[type]}/${row.id}`, t };
}

export async function catalogMetadata(type: CatalogType, id: string) {
  const detail = await getDetail(type, id);
  return detail ? pageMetadata(detail.path, detail.name, detail.description, detail.images[0]) : noIndex;
}

export default async function CatalogDetailPage({ type, id }: { type: CatalogType; id: string }) {
  const detail = await getDetail(type, id);
  if (!detail) notFound();
  const { t, path, row, name, description, images } = detail;
  const url = absoluteUrl(path);
  const product = {
    '@context': 'https://schema.org', '@type': type === 'car' ? 'Product' : ['Product', 'Accommodation'],
    name, description, url, image: images.length ? images : [absoluteUrl(site.logo)],
    ...(type === 'car' && row.brand ? { brand: { '@type': 'Brand', name: row.brand } } : {}),
    offers: { '@type': 'Offer', url, price: row.price_egp, priceCurrency: 'EGP', availability: 'https://schema.org/InStock' },
  };
  return <>
    <JsonLd data={product} />
    <JsonLd data={breadcrumbs([
      { name: t('homeLabel'), path: '/' },
      { name: t(type === 'car' ? 'pages.cars.title' : 'pages.apartments.title'), path: routes[type] },
      { name, path },
    ])} />
    <ItemDetails key={row.id} type={type} row={row} />
  </>;
}
