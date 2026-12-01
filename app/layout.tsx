import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";
import SiteShell from "./components/layout/SiteShell";
import { CurrencyProvider } from "./providers/CurrencyProvider";
import { Playfair_Display } from 'next/font/google';
import { pageMetadata } from './lib/seo';
import { site } from './lib/site';

const brand = Playfair_Display({
  display: 'swap',
  subsets: ['latin'],
  style: ['italic'],
  weight: ['600', '700'],
  variable: '--font-brand',
});

export const instant = false;

const geistSans = Geist({
  variable: "--font-geist-sans",
  display: 'swap',
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  display: 'swap',
  subsets: ["latin"],
});

export const viewport: Viewport = { themeColor: site.color };

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getTranslations('Seo')]);
  const lang = locale === 'en' ? 'en' : 'ar';
  const name = site.name[lang];
  const defaults = site.defaultTexts[lang];
  const verification = process.env.GOOGLE_SITE_VERIFICATION;
  return {
    ...await pageMetadata('/', defaults.title, defaults.description),
    metadataBase: new URL(site.url),
    title: { default: defaults.title, template: `%s | ${name}` },
    applicationName: name,
    authors: [{ name, url: site.url }],
    creator: name,
    publisher: name,
    keywords: t('keywords').split(/[,،]/).map((keyword) => keyword.trim()),
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
    formatDetection: { telephone: false },
    icons: { icon: [{ url: '/icon.png', type: 'image/png' }], apple: [{ url: '/apple-icon.png', type: 'image/png' }] },
    manifest: '/manifest.webmanifest',
    ...(verification ? { verification: { google: verification } } : {}),
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={`${geistSans.variable} ${geistMono.variable} ${brand.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <CurrencyProvider>
            <SiteShell header={<Header />} footer={<Footer />}>
              {children}
            </SiteShell>
          </CurrencyProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
