'use client';

import { useCallback, useEffect, useState } from 'react';
import { whatsAppUrl } from '@/app/lib/site';
import { WhatsAppLink } from '@/app/components/layout/SocialLinks';
import Link from 'next/link';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import type { CatalogItem } from '@/app/lib/public-catalog';
import { useCurrency } from '@/app/providers/CurrencyProvider';


type Kind = 'car' | 'apartment';

export default function ItemDetails({ type, row }: { type: Kind; row: CatalogItem }) {
  const t = useTranslations('Details');
  const booking = useTranslations('Booking');
  const seo = useTranslations('Seo');
  const am = useTranslations('ApartmentsPage');
  const isAr = useLocale() === 'ar';
  const { currency } = useCurrency();
  const isCar = type === 'car';

  const [active, setActive] = useState(0);
  const [viewer, setViewer] = useState(false);
  const backHref = isCar ? '/cars' : '/apartments';
  const backLabel = isCar ? t('backCars') : t('backApartments');

  const name = (isAr ? row.name_ar : row.name_en) || (isAr ? row.name_en : row.name_ar);
  const desc = isAr ? row.description_ar : row.description_en;
  const location = isAr ? row.location_ar : row.location_en;
  const images = row.images ?? [];
  const count = images.length;
  const price = new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(currency === 'EGP' ? row.price_egp : row.price_usd);

  const amenityLabel = (k: string) => (am.has(`am_${k}`) ? am(`am_${k}`) : k);

  const specs: { label: string; value: string }[] = isCar
    ? [
        row.brand ? { label: t('brand'), value: row.brand } : null,
        row.model ? { label: t('model'), value: row.model } : null,
        row.year ? { label: t('year'), value: String(row.year) } : null,
        row.seats != null ? { label: t('seatsLabel'), value: t('seats', { n: row.seats }) } : null,
        row.bags != null ? { label: t('bagsLabel'), value: booking('bagsCapacity', { n: row.bags }) } : null,
      ].filter(Boolean) as { label: string; value: string }[]
    : [
        location ? { label: t('location'), value: location } : null,
        row.bedrooms !== null && row.bedrooms !== undefined
          ? { label: t('bedroomsLabel'), value: row.bedrooms === 0 ? t('studio') : t('bedrooms', { n: row.bedrooms }) }
          : null,
        row.max_guests ? { label: t('guestsLabel'), value: t('guests', { n: row.max_guests }) } : null,
      ].filter(Boolean) as { label: string; value: string }[];

  const go = useCallback((n: number) => setActive((a) => (a + n + count) % count), [count]);
  useEffect(() => {
    if (!viewer) return;
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') setViewer(false); if (event.key === 'ArrowRight') go(1); if (event.key === 'ArrowLeft') go(-1); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [viewer, go]);

  const bookHref = `/booking?type=${type}&id=${row.id}`;
  const waText = `${t('waMessage')} ${name}${isCar ? ` (${t('withDriver')})` : ''}`;

  const arrow =
    'absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-xl text-white  transition hover:bg-gold hover:text-navy';

  return (
    <div className="w-full max-w-6xl" style={{ marginInline: 'auto', padding: '2.5rem 1rem 4rem' }}>
      <Link
        href={backHref}
        className="inline-block text-sm font-bold text-gold-light hover:underline"
        style={{ marginBlockEnd: '1.5rem' }}
      >
        ← {backLabel}
      </Link>

      <h1 className="sr-only">{name}</h1>
      <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
        {/* ================= المعرض ================= */}
        <div className="flex flex-col gap-3">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-line bg-navy-light" onClick={() => count > 0 && setViewer(true)} role={count ? 'button' : undefined} tabIndex={count ? 0 : undefined} onKeyDown={(e) => { if (count && (e.key === 'Enter' || e.key === ' ')) setViewer(true); }}>
            {count > 0 ? (
              <Image
                key={images[active]}
                src={images[active]}
                alt={seo('galleryAlt', { name, number: active + 1 })}
                fill unoptimized preload={active === 0} sizes="(min-width: 1024px) 58vw, 100vw"
                className="animate-[fadeIn_0.4s_ease-out] object-cover"
              />
            ) : (
              <div aria-hidden="true" className="h-full w-full bg-navy-light" />
            )}

            {count > 1 && (
              <>
                <button type="button" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label={t('prev')} className={`${arrow} start-3`}>
                  <span className="rtl:rotate-180">‹</span>
                </button>
                <button type="button" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label={t('next')} className={`${arrow} end-3`}>
                  <span className="rtl:rotate-180">›</span>
                </button>
                <span
                  className="absolute bottom-3 end-3 rounded-full bg-black/55 text-xs font-bold text-white "
                  style={{ padding: '0.25rem 0.8rem' }}
                >
                  {active + 1} / {count}
                </span>
              </>
            )}
          </div>

          {count > 1 && (
            <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1">
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`${t('photo')} ${i + 1}`}
                  className={`h-16 w-24 shrink-0 snap-start overflow-hidden rounded-xl border-2 transition ${
                    i === active ? 'border-gold' : 'border-line opacity-60 hover:opacity-100'
                  }`}
                >
                  <Image src={src} alt={seo('galleryAlt', { name, number: i + 1 })} width={96} height={64} unoptimized className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* الوصف والمرافق */}
          <div style={{ marginBlockStart: '1.25rem' }} className="flex flex-col gap-6">
            <section>
              <h2 className="text-xl font-bold text-gold" style={{ marginBlockEnd: '0.7rem' }}>
                {t('about')}
              </h2>
              <p className="leading-9 text-white/80">{desc || t('noDescription')}</p>
            </section>

            {!isCar && (row.amenities?.length ?? 0) > 0 && (
              <section>
                <h2 className="text-xl font-bold text-gold" style={{ marginBlockEnd: '0.9rem' }}>
                  {t('amenities')}
                </h2>
                <div className="flex flex-wrap gap-2.5">
                  {row.amenities!.map((k) => (
                    <span
                      key={k}
                      className="flex items-center gap-2 rounded-full border border-line bg-navy-light text-sm font-bold text-white/90"
                      style={{ padding: '0.4rem 1rem' }}
                    >
                      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                      {amenityLabel(k)}
                    </span>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

        {/* ================= كارت الحجز ================= */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-40">
          <div>
            <span
              className="inline-block rounded-full border border-gold/40 bg-gold/10 text-xs font-bold text-gold-light"
              style={{ padding: '0.25rem 0.9rem', marginBlockEnd: '0.7rem' }}
            >
              {isCar ? t('badgeCar') : t('badgeApartment')}
            </span>
            <p aria-hidden="true" className="text-3xl font-extrabold leading-snug text-white md:text-4xl">{name}</p>
            {isCar && <span className="w-fit rounded-full border border-gold/40 text-xs font-semibold text-gold-light"
              style={{ padding: '0.2rem 0.6rem' }}>{t('withDriver')}</span>}
            {isCar && <p className="text-sm text-muted" style={{ marginBlockStart: '0.65rem' }}>{booking('rentalAllowance')}</p>}
            {!isCar && location && (
              <p className="flex items-center gap-1.5 text-muted" style={{ marginBlockStart: '0.5rem' }}>
                {location}
              </p>
            )}
          </div>

          {specs.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {specs.map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-line bg-navy-light"
                  style={{ padding: '0.8rem 1rem' }}
                >
                  <p className="text-xs text-muted">{s.label}</p>
                  <p className="truncate font-bold text-white">{s.value}</p>
                </div>
              ))}
            </div>
          )}

          <div
            className="rounded-3xl border border-gold/40 bg-navy-light "
            style={{ padding: '1.5rem' }}
          >
            <p className="text-sm text-muted">{t('from')}</p>
            <p className="text-4xl font-extrabold text-gold-light" style={{ marginBlockEnd: '1.25rem' }}>
              {price}
              <span className="text-base font-normal text-muted"> / {isCar ? t('perDay') : t('perNight')}</span>
            </p>

            <Link
              href={bookHref}
              style={{ padding: '0.9rem 1.5rem' }}
              className="block rounded-xl bg-gold text-center text-lg font-bold text-navy transition   "
            >
              {t('bookNow')}
            </Link>

            <WhatsAppLink
              href={whatsAppUrl(waText)}
              style={{ padding: '0.8rem 1.5rem', marginBlockStart: '0.75rem' }}
              className="block rounded-xl border border-white/20 bg-white/5 text-center font-bold text-white transition hover:border-[#25d366] hover:bg-[#25d366]"
            >
              {t('askWhatsapp')}
            </WhatsAppLink>

            <ul className="flex flex-col gap-2 text-sm text-muted" style={{ marginBlockStart: '1.25rem' }}>
              {[t('trust1'), t('trust2'), t('trust3')].map((x) => (
                <li key={x} className="flex items-center gap-2">
                  <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" /> {x}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {viewer && count > 0 && <div role="dialog" aria-modal="true" aria-label={t('photo')} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95" onClick={() => setViewer(false)}>
        <button type="button" aria-label={t('close')} onClick={() => setViewer(false)} className="absolute end-4 top-4 rounded-full border border-line bg-navy-light text-white" style={{ padding: '0.75rem' }}>×</button>
        {count > 1 && <button type="button" aria-label={t('prev')} onClick={(e) => { e.stopPropagation(); go(-1); }} className={`${arrow} start-4`}>‹</button>}
        <Image src={images[active]} alt={seo('galleryAlt', { name, number: active + 1 })} fill unoptimized sizes="100vw" className="pointer-events-none object-contain" />
        {count > 1 && <button type="button" aria-label={t('next')} onClick={(e) => { e.stopPropagation(); go(1); }} className={`${arrow} end-4`}>›</button>}
      </div>}
    </div>
  );
}
