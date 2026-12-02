import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { anonCatalog } from './public-catalog';
import { heroImageTag, type HeroPageKey } from './page-heroes';

export async function getHeroImage(page: HeroPageKey) {
  'use cache';
  cacheTag(heroImageTag(page));
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  const { data, error } = await anonCatalog().from('page_heroes')
    .select('image_url').eq('page_key', page).maybeSingle();
  if (error) console.error('Could not load page hero:', error.message);
  return data?.image_url ?? null;
}
