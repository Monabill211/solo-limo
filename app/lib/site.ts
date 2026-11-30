import { Seo as ar } from '@/messages/ar.json';
import { Seo as en } from '@/messages/en.json';

export const instagram = 'https://www.instagram.com/solo.limo';
export const tiktok = 'https://www.tiktok.com/@sololimo';
export const facebook = 'https://www.facebook.com/share/1CSzpPYLNu/';
export const snapchat = 'https://www.snapchat.com/@solo.limo';
export const whatsapp = 'https://wa.me/201044443195';

export const socialAccounts = { instagram, tiktok, facebook, snapchat } as const;

export function whatsAppUrl(message?: string, recipient?: string) {
  const url = recipient ? new URL(`/${recipient}`, whatsapp).href : whatsapp;
  return message === undefined ? url : `${url}?text=${encodeURIComponent(message)}`;
}

export const site = {
  name: { ar: 'سولو ليمو', en: 'Solo Limo' },
  url: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').origin,
  phone: '+201044443195',
  logo: '/logo.png',
  color: '#0b1220',
  social: Object.values(socialAccounts),
  defaultTexts: {
    ar: { title: ar.defaultTitle, description: ar.defaultDescription },
    en: { title: en.defaultTitle, description: en.defaultDescription },
  },
};

export const absoluteUrl = (path: string) => new URL(path, site.url).href;

export const publicPages = {
  home: { path: '/', priority: 1, changeFrequency: 'weekly' },
  cars: { path: '/cars', priority: 0.9, changeFrequency: 'weekly' },
  apartments: { path: '/apartments', priority: 0.9, changeFrequency: 'weekly' },
  airport: { path: '/airport-guide', priority: 0.9, changeFrequency: 'weekly' },
  about: { path: '/About', priority: 0.5, changeFrequency: 'monthly' },
  faq: { path: '/faq', priority: 0.5, changeFrequency: 'monthly' },
  contact: { path: '/contact', priority: 0.5, changeFrequency: 'monthly' },
  privacy: { path: '/privacy', priority: 0.3, changeFrequency: 'yearly' },
  blog: { path: '/blog', priority: 0.5, changeFrequency: 'weekly' },
} as const;
