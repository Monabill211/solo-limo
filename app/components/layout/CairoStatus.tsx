'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { TZ as timeZone } from '@/app/lib/dates';

const minute = 60_000;

export default function CairoStatus() {
  const locale = useLocale() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
  const t = useTranslations('Header');
  const [now, setNow] = useState<Date | null>(null);
  const [temp, setTemp] = useState<number | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, minute - current.getTime() % minute);
    };
    tick();

    const controller = new AbortController();
    async function refreshWeather() {
      try {
        const response = await fetch('/api/weather', { signal: controller.signal });
        if (!response.ok) throw new Error('Weather unavailable');
        const data = await response.json();
        if (!controller.signal.aborted) setTemp(Number.isFinite(data.temp) ? data.temp : null);
      } catch {
        if (!controller.signal.aborted) setTemp(null);
      }
    }
    void refreshWeather();
    const weatherTimer = setInterval(refreshWeather, 15 * minute);
    return () => {
      clearTimeout(timer);
      clearInterval(weatherTimer);
      controller.abort();
    };
  }, []);

  if (!now) return null;

  const time = new Intl.DateTimeFormat(locale, { timeZone, hour: 'numeric', minute: '2-digit', hour12: true })
    .formatToParts(now).map((part) => part.type === 'dayPeriod' && locale !== 'ar-EG-u-nu-latn' ? part.value.toUpperCase() : part.value).join('');
  const date = new Intl.DateTimeFormat(locale, { timeZone, dateStyle: 'full' }).format(now);
  const shortDate = new Intl.DateTimeFormat(locale, { timeZone, day: 'numeric', month: 'numeric' }).format(now);

  return (
    <div role="group" aria-label={t('cairoStatus')} className="flex shrink-0 items-center gap-x-2 whitespace-nowrap text-xs text-gold-light">
      <time dateTime={now.toISOString()} className="flex items-center gap-x-2">
        <span dir="ltr" className="font-semibold tabular-nums">{time}</span>
        <span className="hidden lg:inline">{date}</span>
        <span className="lg:hidden">{shortDate}</span>
      </time>
      {temp !== null && <span dir="ltr">{temp} °C</span>}
    </div>
  );
}
