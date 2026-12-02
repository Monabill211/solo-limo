'use server';

import { updateTag } from 'next/cache';
import { requireAdmin } from '@/app/lib/admin-server';
import { createAuthClient } from '@/app/lib/auth-server';
import { hasSectionHero, heroImageTag, type SectionHeroPage } from '@/app/lib/page-heroes';

export async function saveHeroImage(page: SectionHeroPage, imageUrl: string | null) {
  await requireAdmin();
  if (!hasSectionHero(page)) throw new Error('Unknown hero page');

  const db = await createAuthClient();
  const { error } = imageUrl === null
    ? await db.from('page_heroes').delete().eq('page_key', page)
    : await db.from('page_heroes').upsert({
      page_key: page, image_url: imageUrl, updated_at: new Date().toISOString(),
    }, { onConflict: 'page_key' }).select('page_key').single();

  if (error) return error.message;

  updateTag(heroImageTag(page));
  return '';
}
