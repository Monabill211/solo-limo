'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { orderSuccessPath, type PendingCardBooking } from '@/app/lib/booking-payment';

const field = 'w-full rounded-xl border border-line bg-navy text-muted';
const spacing = { padding: '0.7rem 0.9rem' };

export default function MockCardForm({ orderId, successPath = orderSuccessPath(orderId), amount_due_now, currency }: PendingCardBooking) {
  const t = useTranslations('Payment');
  const format = useFormatter();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/payments/mock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: orderId }),
      });
      if (response.status === 404) throw new Error('payment_unavailable');
      if (!response.ok) throw new Error((await response.json()).error);
      window.location.replace(successPath);
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      setError(code === 'payment_unavailable' ? t('unavailable') :
        code === 'payment_conflict' ? t('conflict') : t('paymentFailed'));
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} method="post" className="flex flex-col gap-4 text-start">
      <p className="rounded-xl border border-line bg-navy text-sm text-gold-light" style={spacing}>{t('testMode')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {([
          ['cardNumber', '0000 0000 0000 0000'],
          ['cardName', t('sampleCardName')],
          ['cardExpiry', '12/99'],
          ['cardCvv', '000'],
        ] as const).map(([label, value]) => (
          <label key={label} className="flex flex-col gap-2">
            {t(label)}
            <input readOnly value={value} dir={label === 'cardName' ? undefined : 'ltr'} autoComplete="off" className={field} style={spacing} />
          </label>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-gold-light">{error}</p>}
      <button type="submit" disabled={busy} className="rounded-xl bg-gold font-bold text-navy hover:bg-gold-light disabled:opacity-50" style={spacing}>
        {busy ? t('processing') : t('payAmount', { amount: format.number(amount_due_now, { style: 'currency', currency }) })}
      </button>
      {busy && <p role="status" className="sr-only">{t('processing')}</p>}
    </form>
  );
}
