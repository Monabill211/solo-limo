import PageHero from '@/app/components/PageHero';
import { getTranslations } from 'next-intl/server';
import JsonLd from '@/app/components/JsonLd';
import { staticMetadata } from '@/app/lib/seo';
import { QUESTIONS } from './questions';

export const generateMetadata = () => staticMetadata('faq');

export default async function FaqLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('FaqPage');
  return <>
    <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: QUESTIONS.map(({ n }) => ({
      '@type': 'Question', name: t(`q${n}`), acceptedAnswer: { '@type': 'Answer', text: t(`a${n}`) },
    })) }} />
    <PageHero page="faq" />
    {children}
  </>;
}
