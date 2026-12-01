'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { orderSuccessPath, type PendingCardBooking } from '@/app/lib/booking-payment';

const field = 'w-full rounded-xl border border-line bg-navy text-muted';
const spacing = { padding: '0.7rem 0.9rem' };

type Props = Omit<PendingCardBooking, 'orderId'> & {
  orderId?: string;
  formId?: string;
  prepareOrder?: () => Promise<PendingCardBooking | null>;
  onBusyChange?: (busy: boolean) => void;
};

export default function MockCardForm({ orderId, successPath, amount_due_now, currency, formId, prepareOrder, onBusyChange }: Props) {
  const t = useTranslations('Payment');
  const format = useFormatter();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [debug, setDebug] = useState<{ message?: string; code?: string; details?: string; hint?: string } | null>(null);

  const numberInput = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const expiryInput = useRef<HTMLInputElement>(null);
  const cvvInput = useRef<HTMLInputElement>(null);

  function validCard() {
    const number = numberInput.current?.value.replace(/\s/g, '') ?? '';
    const name = nameInput.current?.value.trim();
    const expiry = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiryInput.current?.value ?? '');
    const cvv = cvvInput.current?.value ?? '';
    if (!/^\d{16}$/.test(number) || !name || !expiry || !/^\d{3,4}$/.test(cvv)) return false;
    const now = new Date();
    return (2000 + Number(expiry[2])) * 12 + Number(expiry[1]) > now.getFullYear() * 12 + now.getMonth();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (!validCard()) { setError(t('invalidCard')); return; }
    event.currentTarget.reset();
    submitting.current = true;
    setError('');
    setBusy(true);
    onBusyChange?.(true);
    try {
      const order = orderId ? { orderId, amount_due_now, currency } : await prepareOrder?.();
      if (!order) return;
      if (order.amount_due_now !== amount_due_now || order.currency !== currency) {
        setError(t('amountUpdated'));
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const response = await fetch('/api/payments/mock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: order.orderId }),
      });
      if (response.status === 404) throw new Error('payment_unavailable');
      if (!response.ok) { const result = await response.json(); setDebug(result.debug ?? null); throw new Error(result.error); }
      window.location.replace(successPath ?? orderSuccessPath(order.orderId));
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      setError(code === 'payment_unavailable' ? t('unavailable') :
        code === 'payment_conflict' ? t('conflict') : t('paymentFailed'));
    } finally {
      submitting.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return (
    <form id={formId} onSubmit={submit} autoComplete="off" method="post" className="flex flex-col gap-4 text-start">
      <p className="rounded-xl border border-line bg-navy text-sm text-gold-light" style={spacing}>{t('testMode')}</p>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          {t('cardNumber')}
          <input ref={numberInput} dir="ltr" inputMode="numeric" autoComplete="off" className={field} style={spacing}
            onChange={({ currentTarget }) => {
              currentTarget.value = currentTarget.value.replace(/\D/g, '').slice(0, 16).match(/.{1,4}/g)?.join(' ') ?? '';
            }} />
        </label>
        <label className="flex flex-col gap-2">
          {t('cardName')}
          <input ref={nameInput} autoComplete="off" maxLength={120} className={field} style={spacing} />
        </label>
        <label className="flex flex-col gap-2">
          {t('cardExpiry')}
          <input ref={expiryInput} dir="ltr" inputMode="numeric" placeholder="MM/YY" autoComplete="off" className={field} style={spacing}
            onChange={({ currentTarget }) => {
              const digits = currentTarget.value.replace(/\D/g, '').slice(0, 4);
              currentTarget.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
            }} />
        </label>
        <label className="flex flex-col gap-2">
          {t('cardCvv')}
          <input ref={cvvInput} dir="ltr" type="password" inputMode="numeric" maxLength={4} autoComplete="off" className={field} style={spacing}
            onChange={({ currentTarget }) => { currentTarget.value = currentTarget.value.replace(/\D/g, '').slice(0, 4); }} />
        </label>
      </fieldset>
      {error && <p role="alert" className="text-sm text-gold-light">{error}</p>}
      {process.env.NODE_ENV !== 'production' && debug && <details className="text-xs text-muted"><summary>Debug details</summary><pre className="whitespace-pre-wrap">{JSON.stringify(debug, null, 2)}</pre></details>}
      {!formId && <button type="submit" disabled={busy} className="rounded-xl bg-gold font-bold text-navy hover:bg-gold-light disabled:opacity-50" style={spacing}>
        {busy ? t('processing') : t('payAmount', { amount: format.number(amount_due_now, { style: 'currency', currency }) })}
      </button>}
      {busy && <p role="status" className="sr-only">{t('processing')}</p>}
    </form>
  );
}
