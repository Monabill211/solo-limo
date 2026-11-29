import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { absoluteUrl, publicPages, site } from './site';

export const noIndex: Metadata = { robots: { index: false, follow: false } };
export type PageKey = keyof typeof publicPages | 'login';

export async function pageMetadata(path: string, title: string, description: string, image = site.logo, index = true): Promise<Metadata> {
  const lang = (await getLocale()) === 'en' ? 'en' : 'ar';
  const socialTitle = path === '/' ? title : `${title} | ${site.name[lang]}`;
  const url = absoluteUrl(path);
  const imageUrl = absoluteUrl(image);
  return {
    title: path === '/' ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: site.name[lang], locale: lang === 'ar' ? 'ar_EG' : 'en_US',
      url, title: socialTitle, description, images: [{ url: imageUrl }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [imageUrl] },
    ...(index ? {} : noIndex),
  };
}

export async function staticMetadata(key: PageKey): Promise<Metadata> {
  const t = await getTranslations('Seo');
  const path = key === 'login' ? '/login' : publicPages[key].path;
  const title = key === 'home' ? t('defaultTitle') : t(`pages.${key}.title`);
  const description = key === 'home' ? t('defaultDescription') : t(`pages.${key}.description`);
  return pageMetadata(path, title, description, site.logo, key !== 'login');
}

export function trimDescription(text: string, max = 155) {
  const plain = text.replace(/\s+/g, ' ').trim();
  if (plain.length <= max) return plain;
  const shortened = plain.slice(0, max - 1);
  const boundary = shortened.lastIndexOf(' ');
  return (boundary > max * 0.7 ? shortened.slice(0, boundary) : shortened).trimEnd() + '…';
}

export function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, path }, index) => ({
      '@type': 'ListItem', position: index + 1, name, item: absoluteUrl(path),
    })),
  };
}
