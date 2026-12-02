import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { getHeroImage } from '@/app/lib/public-heroes';
import { hasSectionHero, type SectionHeroPage } from '@/app/lib/page-heroes';

type SectionPage = SectionHeroPage | 'about' | 'contact' | 'faq' | 'privacy';

const sectionPhotos: Record<SectionHeroPage, string> = {
  cars: 'cars.jpg',
  apartments: 'apartments.jpg',
  airport: 'airport-guide.jpg',
};

export default async function PageHero({ page }: { page: SectionPage }) {
  const [uploadedImage, t] = await Promise.all([
    hasSectionHero(page) ? getHeroImage(page) : null,
    getTranslations(`PageHero.${page}`),
  ]);
  const photo = hasSectionHero(page) ? sectionPhotos[page] : null;
  const staticImage = photo && existsSync(join(process.cwd(), 'public', photo)) ? `/${photo}` : null;
  const image = uploadedImage || staticImage;

  return (
    <section className="relative isolate grid min-h-[260px] place-items-center overflow-hidden border-b border-gold/30 bg-navy md:min-h-[360px]">
      {image ? <>
        <Image src={image} alt={t('imageAlt')} fill preload unoptimized={Boolean(uploadedImage)} sizes="100vw" className="-z-20 object-cover" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-navy/75" />
      </> : (
        <div className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-[min(90%,36rem)] -translate-x-1/2">
          <Image src="/logo.png" alt="Solo Limo" fill sizes="(max-width: 640px) 90vw, 576px"
            className="object-contain opacity-15" />
        </div>
      )}
      <div className="flex w-full max-w-3xl flex-col items-center gap-3 text-center" style={{ padding: '2rem 1rem' }}>
        <span className={`rounded-full border border-gold/50 text-sm font-bold ${image ? 'text-gold-light' : 'text-gold'}`} style={{ padding: '0.3rem 1rem' }}>
          {t('badge')}
        </span>
        <h1 className="text-3xl font-extrabold leading-tight text-white md:text-5xl">
          {t('titleStart')} <span className={image ? 'text-gold-light' : 'text-gold'}>{t('titleEnd')}</span>
        </h1>
        <p className={`max-w-xl text-base leading-relaxed md:text-lg ${image ? 'text-white' : 'text-muted'}`}>{t('subtitle')}</p>
        {t.has('extra') && <p className={`text-sm font-bold ${image ? 'text-gold-light' : 'text-gold'}`}>{t('extra')}</p>}
      </div>
    </section>
  );
}
