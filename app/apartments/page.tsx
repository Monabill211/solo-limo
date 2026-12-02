import PageHero from '@/app/components/PageHero';
import Link from 'next/link';
import { WhatsAppLink } from '@/app/components/layout/SocialLinks';
import { getTranslations } from 'next-intl/server';
import JsonLd from '@/app/components/JsonLd';
import { getActiveApartmentCount, getCatalogList } from '@/app/lib/public-catalog';
import { breadcrumbs, staticMetadata } from '@/app/lib/seo';
import { publicPages, whatsAppUrl } from '@/app/lib/site';
import ApartmentsList from './ApartmentsList';

export async function generateMetadata() {
  const [metadata, count] = await Promise.all([staticMetadata('apartments'), getActiveApartmentCount()]);
  return count === 0 ? { ...metadata, robots: { index: false, follow: true } } : metadata;
}

export default async function Page() {
  const [t, count, apartments, order] = await Promise.all([
    getTranslations('Seo'), getActiveApartmentCount(), getTranslations('ApartmentsPage'), getTranslations('Order'),
  ]);
  const initial = count === 0 ? [] : await getCatalogList('apartment');
  const linkStyle = { padding: '0.65rem 1rem' };
  return <>
    <JsonLd data={breadcrumbs([
      { name: t('homeLabel'), path: '/' },
      { name: t('pages.apartments.title'), path: publicPages.apartments.path },
    ])} />
    <PageHero page="apartments" />
    {initial?.length === 0 ? (
      <section className="flex max-w-2xl flex-col items-center gap-4 text-center" style={{ padding: '3rem 1rem', marginInline: 'auto' }}>
        <h2 className="text-2xl font-bold text-white">{apartments('comingSoonTitle')}</h2>
        <p className="text-muted">{apartments('comingSoonText')}</p>
        <WhatsAppLink href={whatsAppUrl()} className="rounded-xl bg-gold font-bold text-navy" style={linkStyle}>
          {apartments('comingSoonWhatsapp')}
        </WhatsAppLink>
        <Link href="/booking?type=hotel" className="rounded-xl border border-gold font-bold text-gold-light" style={linkStyle}>
          {order('hotel')}
        </Link>
      </section>
    ) : <ApartmentsList initial={initial} />}
  </>;
}
