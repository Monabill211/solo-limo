'use client';

import { useTranslations } from 'next-intl';
import { amountDueNow, paymentOptions, remainingAmount, type PaymentOption } from '@/app/lib/booking-payment';

export default function PaymentOptions({ total, value, onChange, format, disabled, onlineAvailable = true }: {
  total: number;
  value: PaymentOption;
  onChange: (option: PaymentOption) => void;
  format: (value: number) => string;
  disabled: boolean;
  onlineAvailable?: boolean;
}) {
  const t = useTranslations('Payment');
  const dueNow = amountDueNow(total, value);

  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2" style={{ marginBlockEnd: '1rem' }}>
      <legend className="font-bold text-white" style={{ marginBlockEnd: '0.6rem' }}>{t('optionsTitle')}</legend>
      {paymentOptions.map((option) => (
        <label key={option} className={`flex cursor-pointer items-start gap-3 rounded-xl border text-sm ${value === option ? 'border-gold bg-gold/10' : 'border-line bg-navy'}`}
          style={{ padding: '0.75rem' }}>
          <input type="radio" name="payment_option" value={option} checked={value === option} disabled={!onlineAvailable && option !== 'on_arrival'}
            onChange={() => onChange(option)} className="accent-gold" style={{ marginBlockStart: '0.2rem' }} />
          <span className="flex flex-col gap-1">
            <strong className="text-white">{t(option)}</strong>
            <span className="text-muted">
              {option === 'deposit' ? t('depositDescription', {
                now: format(amountDueNow(total, option)),
                later: format(remainingAmount(total, amountDueNow(total, option))),
              }) : t(option === 'full' ? 'fullDescription' : 'arrivalDescription')}
            </span>
          </span>
        </label>
      ))}
      {!onlineAvailable && <p className="text-sm text-muted">{t('unavailable')}</p>}
      <div className="flex items-center justify-between gap-3 border-t border-line font-bold" style={{ marginBlockStart: '0.5rem', paddingBlockStart: '0.75rem' }}>
        <span>{t('dueNow')}</span>
        <span className="text-gold-light">{format(dueNow)}</span>
      </div>
    </fieldset>
  );
}
