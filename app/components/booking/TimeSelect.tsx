'use client';

import { useTranslations } from 'next-intl';

const input = 'min-w-0 flex-1 rounded-xl border border-line bg-navy text-white focus:border-gold focus:outline-none';
const pad = { padding: '0.7rem 0.65rem' };

export default function TimeSelect({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const t = useTranslations('Order');
  const [rawHour, rawMinute] = (value || '12:00').split(':').map(Number);
  const hour = rawHour % 12 || 12;
  const minute = Math.floor((rawMinute || 0) / 5) * 5;
  const period = rawHour >= 12 ? 'pm' : 'am';
  const update = (h: number, m: number, p: string) => onChange(`${String((h % 12) + (p === 'pm' ? 12 : 0)).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  return <fieldset className="grid gap-2"><legend className="text-sm font-bold">{label}</legend><div className="flex gap-2" dir="ltr">
    <select aria-label={t('timeHour')} className={input} style={pad} value={hour} onChange={(e) => update(Number(e.target.value), minute, period)}>{Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}</select>
    <select aria-label={t('timeMinute')} className={input} style={pad} value={minute} onChange={(e) => update(hour, Number(e.target.value), period)}>{Array.from({ length: 12 }, (_, i) => i * 5).map((n) => <option key={n} value={n}>{String(n).padStart(2, '0')}</option>)}</select>
    <select aria-label={t('timePeriod')} className={input} style={pad} value={period} onChange={(e) => update(hour, minute, e.target.value)}><option value="am">AM</option><option value="pm">PM</option></select>
  </div></fieldset>;
}
