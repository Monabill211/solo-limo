// قالب عام لسياسة الخصوصية، يفضّل مراجعته مع مختص قانوني قبل الإطلاق

import Link from 'next/link';
import PageHero from '@/app/components/PageHero';
import { WhatsAppLink } from '@/app/components/layout/SocialLinks';
import { useTranslations } from 'next-intl';


// n = رقم القسم، bullets = عدد النقاط جواه
const SECTIONS = [
  { n: 1, bullets: 4 },
  { n: 2, bullets: 4 },
  { n: 3, bullets: 0 },
  { n: 4, bullets: 3 },
  { n: 5, bullets: 0 },
  { n: 6, bullets: 0 },
  { n: 7, bullets: 0 },
  { n: 8, bullets: 0 },
  { n: 9, bullets: 0 },
  { n: 10, bullets: 0 },
];

export default function PrivacyPage() {
  const t = useTranslations('PrivacyPage');

  return (
    <div>
      <PageHero page="privacy" />

      {/* ---------- المحتوى ---------- */}
      <section style={{ paddingBlock: '4rem' }}>
        <div
          className="grid w-full max-w-6xl items-start gap-10 lg:grid-cols-[17rem_1fr]"
          style={{ marginInline: 'auto', paddingInline: '1rem' }}
        >
          {/* ----- الفهرس ----- */}
          <aside
            className="rounded-3xl border border-line bg-navy-light lg:sticky lg:top-36"
            style={{ padding: '1.5rem' }}
          >
            <p className="font-bold text-gold" style={{ marginBlockEnd: '1rem' }}>
              {t('tocTitle')}
            </p>
            <nav className="flex flex-col gap-1.5">
              {SECTIONS.map((s) => (
                <a
                  key={s.n}
                  href={`#s${s.n}`}
                  style={{ padding: '0.4rem 0.6rem' }}
                  className="flex items-center gap-2.5 rounded-lg text-sm text-muted transition hover:bg-navy hover:text-gold-light"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold/15 text-xs font-bold text-gold">
                    {s.n}
                  </span>
                  {t(`s${s.n}Title`)}
                </a>
              ))}
            </nav>
          </aside>

          {/* ----- الأقسام ----- */}
          <div className="flex flex-col gap-6">
            {SECTIONS.map((s) => (
              <article
                key={s.n}
                id={`s${s.n}`}
                className="scroll-mt-40 rounded-3xl border border-line bg-navy-light transition-colors duration-300 hover:border-gold/60"
                style={{ padding: '1.9rem 1.75rem' }}
              >
                <div className="flex items-center gap-3" style={{ marginBlockEnd: '0.9rem' }}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold font-extrabold text-navy">
                    {s.n}
                  </span>
                  <h2 className="text-xl font-bold text-white md:text-2xl">{t(`s${s.n}Title`)}</h2>
                </div>

                <p className="leading-9 text-muted">{t(`s${s.n}Text`)}</p>

                {s.bullets > 0 && (
                  <ul className="flex flex-col gap-2.5" style={{ marginBlockStart: '1rem' }}>
                    {Array.from({ length: s.bullets }, (_, i) => i + 1).map((b) => (
                      <li key={b} className="flex items-start gap-3 leading-8 text-white/85">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-gold" style={{ marginBlockStart: '0.625rem' }} />
                        {t(`s${s.n}B${b}`)}
                      </li>
                    ))}
                  </ul>
                )}

                {s.n === 10 && (
                  <div className="flex flex-wrap gap-3" style={{ marginBlockStart: '1.5rem' }}>
                    <WhatsAppLink
                      style={{ padding: '0.7rem 1.8rem' }}
                      className="rounded-xl bg-gold font-bold text-navy transition   "
                    >
                      {t('contactWhatsapp')}
                    </WhatsAppLink>
                    <Link
                      href="/contact"
                      style={{ padding: '0.7rem 1.8rem' }}
                      className="rounded-xl border border-gold font-bold text-gold transition hover:bg-gold hover:text-navy"
                    >
                      {t('contactPage')}
                    </Link>
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}