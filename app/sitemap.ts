import type { MetadataRoute } from 'next';
import { cacheLife } from 'next/cache';
import { connection } from 'next/server';
import { BLOG_POSTS } from './lib/blog';
import { getCatalogSitemapRows } from './lib/public-catalog';
import { absoluteUrl, publicPages } from './lib/site';

async function activeCarDetails(): Promise<MetadataRoute.Sitemap> {
  'use cache';
  cacheLife({ revalidate: 3600, expire: 86400 });
  return detailEntries(publicPages.cars.path, await getCatalogSitemapRows('car'));
}

function detailEntries(path: string, rows: Awaited<ReturnType<typeof getCatalogSitemapRows>>): MetadataRoute.Sitemap {
  return rows.map(({ id, updated_at }) => ({
    url: absoluteUrl(`${path}/${id}`), lastModified: updated_at, changeFrequency: 'weekly', priority: 0.8,
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [cars, apartments] = await Promise.all([activeCarDetails(), getCatalogSitemapRows('apartment')]);
  return [
    ...Object.values(publicPages).filter(({ path }) => path !== publicPages.apartments.path || apartments.length > 0).map(({ path, priority, changeFrequency }) => ({ url: absoluteUrl(path), priority, changeFrequency })),
    ...BLOG_POSTS.map(({ slug }) => ({ url: absoluteUrl(`/blog/${slug}`), priority: 0.5, changeFrequency: 'monthly' as const })),
    ...cars,
    ...detailEntries(publicPages.apartments.path, apartments),
  ];
}
