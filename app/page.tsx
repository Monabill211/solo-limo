import { getLocale, getTranslations } from 'next-intl/server';
import JsonLd from './components/JsonLd';
import { staticMetadata } from './lib/seo';
import { absoluteUrl, site } from './lib/site';
import FaqSection from "./home/q&A";
import PromoBanner from "./home/WELCOME";
import HeroBanner from "./home/HeroBanner";
import HeroPage from "./home/heropage";
import BlogSection from "./home/BlogSection";
import ReviewsSection from "./home/reviwes";
import ServiceCards from "./home/serves";

export const generateMetadata = () => staticMetadata('home');

export default async function Home() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations('Seo')]);
  const lang = locale === 'en' ? 'en' : 'ar';
  const organization = absoluteUrl('/#organization');
  const logo = absoluteUrl(site.logo);
  const area = { '@type': 'City', name: t('cairo'), containedInPlace: { '@type': 'Country', name: t('egypt') } };
  const contact = { '@type': 'ContactPoint', telephone: site.phone, availableLanguage: ['ar', 'en'] };
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': organization, name: site.name[lang],
        alternateName: site.name[lang === 'ar' ? 'en' : 'ar'], url: site.url, logo, telephone: site.phone,
        areaServed: area, contactPoint: contact, ...(site.social.length ? { sameAs: site.social } : {}) },
      { '@type': 'AutoRental', '@id': absoluteUrl('/#car-rental'), parentOrganization: { '@id': organization },
        name: site.name[lang], alternateName: site.name[lang === 'ar' ? 'en' : 'ar'],
        url: site.url, logo, image: logo, telephone: site.phone, areaServed: area, priceRange: '$',
        address: { '@type': 'PostalAddress', addressLocality: t('cairo'), addressCountry: 'EG' }, contactPoint: contact },
    ],
  };
  return (
    <div className="flex flex-col flex-1  justify-center bg-zinc-50 font-sans dark:bg-black">
      <JsonLd data={schema} />
      <HeroPage />
      <HeroBanner />
      <ServiceCards />
      <FaqSection />
      <PromoBanner />
      <ReviewsSection />
      <BlogSection />
    </div>
  );
}
