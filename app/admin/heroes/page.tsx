'use client';

import { useEffect, useRef, useState } from 'react';
import SingleImageField, { singleImageError } from '@/app/components/admin/SingleImageField';
import { t } from '@/app/components/admin/ar';
import { sectionHeroPages, type SectionHeroPage } from '@/app/lib/page-heroes';
import { createClient } from '@/app/lib/supabase/client';
import { catalogError, uploadCatalogImages } from '@/app/lib/supabase/admin-catalog';
import { saveHeroImage } from './actions';

const labels = {
  cars: 'heroCars', apartments: 'heroApartments', airport: 'heroAirport',
} as const;

function HeroEditor({ page, initial }: { page: SectionHeroPage; initial: string | null }) {
  const [url, setUrl] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pending = useRef(false);
  const name = t(labels[page]);

  async function save(file: File | null) {
    if (pending.current) return;
    setNotice('');
    const validationError = file ? singleImageError(file) : '';
    setError(validationError);
    if (validationError) return;

    pending.current = true;
    setBusy(true);
    try {
      let imageUrl: string | null = null;
      if (file) {
        const uploadError = await uploadCatalogImages('heroes', [file], 1, (url) => { imageUrl = url; },
          () => `${page}-${Date.now()}`);
        if (uploadError) throw new Error(uploadError);
      }
      const message = await saveHeroImage(page, imageUrl);
      if (message) throw new Error(message);
      setUrl(imageUrl);
      setNotice(t(file ? 'imageSaved' : 'imageRemoved'));
    } catch (error) {
      setError(catalogError(error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-navy-light" style={{ padding: '1rem' }}>
      <h2 className="text-lg font-bold">{name}</h2>
      <SingleImageField url={url} alt={name} disabled={busy} onSelect={save} onRemove={() => void save(null)} />
      {busy && <p role="status" className="text-sm text-muted">{t('imageSaving')}</p>}
      {notice && <p role="status" className="text-sm text-gold-light">{notice}</p>}
      {error && <p role="alert" className="break-words text-sm text-gold-light">{error}</p>}
    </article>
  );
}

export default function AdminHeroesPage() {
  const [images, setImages] = useState<Partial<Record<SectionHeroPage, string>>>();
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, error } = await createClient().from('page_heroes').select('page_key,image_url')
          .in('page_key', sectionHeroPages);
        if (error) throw error;
        if (active) setImages(Object.fromEntries(data.map(({ page_key, image_url }) => [page_key, image_url])));
      } catch (error) {
        if (active) setError(catalogError(error));
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  return (
    <section dir="rtl" className="grid gap-4">
      <h1 className="text-3xl font-extrabold">{t('heroes')}</h1>
      <p className="text-sm text-muted">{t('heroHint')}</p>
      {error ? <p role="alert" className="break-words text-gold-light">{error}</p> : !images ? (
        <p role="status" className="text-muted">{t('imageLoading')}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sectionHeroPages.map((page) => <HeroEditor key={page} page={page} initial={images[page] ?? null} />)}
        </div>
      )}
    </section>
  );
}
