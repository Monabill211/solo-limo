import type { MetadataRoute } from 'next';
import { cacheLife } from 'next/cache';
import { connection } from 'next/server';
import { BLOG_POSTS } from './lib/blog';
import { getCatalogSitemapRows } from './lib/public-catalog';
import { absoluteUrl, publicPages } from './lib/site';

async function activeDetails(): Promise<MetadataRoute.Sitemap> {
  'use cache';
  cacheLife({ revalidate: 3600, expire: 86400 });
  const [cars, apartments] = await Promise.all([getCatalogSitemapRows('car'), getCatalogSitemapRows('apartment')]);
  const groups = [[publicPages.cars.path, cars], [publicPages.apartments.path, apartments]] as const;
  return groups.flatMap(([path, rows]) => rows.map(({ id, updated_at }) => ({
    url: absoluteUrl(`${path}/${id}`), lastModified: updated_at, changeFrequency: 'weekly' as const, priority: 0.8,
  })));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  return [
    ...Object.values(publicPages).map(({ path, priority, changeFrequency }) => ({ url: absoluteUrl(path), priority, changeFrequency })),
    ...BLOG_POSTS.map(({ slug }) => ({ url: absoluteUrl(`/blog/${slug}`), priority: 0.5, changeFrequency: 'monthly' as const })),
    ...await activeDetails(),
  ];
}
