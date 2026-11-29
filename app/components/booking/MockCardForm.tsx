'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { bookingSuccessPath, type PendingCardBooking } from '@/app/lib/booking-payment';

const fieldClass = 'w-full rounded-xl border border-line bg-navy text-white focus:border-gold focus:outline-none';
const fieldStyle = { padding: '0.7rem 0.9rem' };
const digits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);

export default function MockCardForm({ bookingId, amount_due_now, currency }: PendingCardBooking) {
  const t = useTranslations('Payment');
  const format = useFormatter();
  const numberRef = useRef<HTMLInputElement>(null);
  const holderRef = useRef<HTMLInputElement>(null);
  const expiryRef = useRef<HTMLInputElement>(null);
  const cvvRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiryRef.current?.value ?? '');
    const now = new Date();
    const validExpiry = match && (2000 + Number(match[2])) * 12 + Number(match[1]) >=
      now.getFullYear() * 12 + now.getMonth() + 1;
    if (!/^\d{4}( \d{4}){3}$/.test(numberRef.current?.value ?? '') ||
        !holderRef.current?.value.trim() || !validExpiry ||
        !/^\d{3,4}$/.test(cvvRef.current?.value ?? '')) {
      setError(t('invalidCard'));
      return;
    }

    submitting.current = true;
    setError('');
    event.currentTarget.reset();
    setBusy(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const response = await fetch('/api/payments/mock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ booking_id: bookingId }),
      });
      if (!response.ok) {
        if (response.status === 404) throw new Error('payment_unavailable');
        const result = await response.json();
        throw new Error(result.error);
      }
      window.location.replace(bookingSuccessPath(bookingId));
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      setError(code === 'payment_unavailable' ? t('unavailable') :
        code === 'payment_conflict' ? t('conflict') : t('paymentFailed'));
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} method="post" autoComplete="off" noValidate className="flex flex-col gap-4 text-start">
      <p className="rounded-xl border border-line bg-navy text-sm text-gold-light" style={fieldStyle}>{t('testMode')}</p>
      <fieldset disabled={busy} className="flex flex-col gap-3">
        <label className="flex flex-col gap-2">
          {t('cardNumber')}
          <input ref={numberRef} dir="ltr" type="text" inputMode="numeric" autoComplete="off" maxLength={19}
            className={fieldClass} style={fieldStyle} placeholder="0000 0000 0000 0000"
            onChange={(event) => { event.currentTarget.value = digits(event.currentTarget.value, 16).match(/.{1,4}/g)?.join(' ') ?? ''; }} />
        </label>
        <label className="flex flex-col gap-2">
          {t('cardName')}
          <input ref={holderRef} type="text" autoComplete="off" maxLength={120} className={fieldClass} style={fieldStyle} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-2">
            {t('cardExpiry')}
            <input ref={expiryRef} dir="ltr" type="text" inputMode="numeric" autoComplete="off" maxLength={5}
              className={fieldClass} style={fieldStyle} placeholder="MM/YY"
              onChange={(event) => { const value = digits(event.currentTarget.value, 4); event.currentTarget.value = value.length > 2 ? value.slice(0, 2) + '/' + value.slice(2) : value; }} />
          </label>
          <label className="flex flex-col gap-2">
            {t('cardCvv')}
            <input ref={cvvRef} dir="ltr" type="password" inputMode="numeric" autoComplete="off" maxLength={4}
              className={fieldClass} style={fieldStyle}
              onChange={(event) => { event.currentTarget.value = digits(event.currentTarget.value, 4); }} />
          </label>
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm text-gold-light">{error}</p>}
      {error === t('conflict') && (
        <a href={bookingSuccessPath(bookingId)} className="text-sm text-gold-light underline">{t('viewPayment')}</a>
      )}
      <button type="submit" disabled={busy} className="rounded-xl bg-gold font-bold text-navy hover:bg-gold-light disabled:opacity-50" style={fieldStyle}>
        {busy ? t('processing') : t('payAmount', { amount: format.number(amount_due_now, { style: 'currency', currency }) })}
      </button>
      {busy && <p role="status" className="sr-only">{t('processing')}</p>}
    </form>
  );
}
