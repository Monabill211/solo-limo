import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { noIndex } from './lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Seo');
  return { ...noIndex, title: { absolute: t('notFound.title') }, description: t('notFound.description') };
}

export default async function NotFound() {
  const t = await getTranslations('Seo');
  return <section className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 text-center"
    style={{ padding: '4rem 1rem' }}>
    <h1 className="text-3xl font-bold text-gold-light">{t('notFound.title')}</h1>
    <p className="text-muted">{t('notFound.description')}</p>
    <Link href="/" className="rounded-xl bg-gold font-bold text-navy" style={{ padding: '0.7rem 1.1rem' }}>
      {t('notFound.home')}
    </Link>
  </section>;
}
