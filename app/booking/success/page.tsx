import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import MockCardForm from '@/app/components/booking/MockCardForm';
import { createAuthClient } from '@/app/lib/auth-server';
import {
  amountDueNow, bookingIdPattern, confirmationWhatsApp, isPaymentOption, type PendingCardBooking,
} from '@/app/lib/booking-payment';
import type { Currency } from '@/app/lib/pricing';
import { serviceClient } from '@/app/lib/supabase/service';

type Status = 'paid' | 'deposit_paid' | 'reserved' | 'pending' | 'failed' | 'unknown';
type Summary = { id: string; currency: Currency; amountPaid: number; balanceDue: number };

export default async function BookingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ booking?: string; order?: string }>;
}) {
  const { booking, order } = await searchParams;
  const bookingId = typeof booking === 'string' && bookingIdPattern.test(booking) ? booking : null;
  const orderId = typeof order === 'string' && /^\d{1,24}$/.test(order) ? order : null;
  if (!bookingId && !orderId) return <Result status="unknown" />;

  const auth = await createAuthClient({ writable: false });
  const { data: { user } } = await auth.auth.getUser();
  const params = new URLSearchParams(bookingId ? { booking: bookingId } : { order: orderId! });
  const statusPath = `/booking/success?${params}`;
  if (!user) redirect(`/login?next=${encodeURIComponent(statusPath)}`);

  const supabase = serviceClient();
  let id = bookingId;
  if (!id && orderId) {
    const { data } = await supabase.from('payments').select('booking_id').eq('provider', 'paymob')
      .eq('provider_order_id', orderId).maybeSingle();
    id = data?.booking_id ?? null;
  }
  if (!id) return <Result status="unknown" />;

  const { data: record } = await supabase.from('bookings')
    .select('id,status,currency,total,payment_option,amount_paid,balance_due,payments(status,provider)')
    .eq('id', id).eq('user_id', user.id).maybeSingle();
  if (!record) return <Result status="unknown" />;

  const summary = {
    id: record.id,
    currency: record.currency,
    amountPaid: Number(record.amount_paid),
    balanceDue: Number(record.balance_due),
  };
  if (record.status === 'paid' || record.status === 'deposit_paid' || record.status === 'reserved') {
    return <Result status={record.status} summary={summary} />;
  }

  const payments = Array.isArray(record.payments) ? record.payments : [];
  if (record.status === 'cancelled' || (payments.length > 0 && payments.every((payment) => payment.status === 'failed'))) {
    return <Result status="failed" />;
  }
  const option = record.payment_option;
  const mockBooking = process.env.PAYMENT_MODE === 'mock' && record.status === 'pending' &&
    !payments.some((payment) => payment.provider === 'paymob') && isPaymentOption(option) && option !== 'on_arrival'
    ? { bookingId: record.id, currency: summary.currency, amount_due_now: amountDueNow(Number(record.total), option) }
    : undefined;
  return <Result status="pending" statusPath={statusPath} cardBooking={mockBooking} />;
}

async function Result({ status, statusPath, summary, cardBooking }: {
  status: Status;
  statusPath?: string;
  summary?: Summary;
  cardBooking?: PendingCardBooking;
}) {
  const [t, payment, format] = await Promise.all([getTranslations('Booking'), getTranslations('Payment'), getFormatter()]);
  const paid = status === 'paid' || status === 'deposit_paid';
  const confirmed = paid || status === 'reserved';
  const label = status === 'failed' ? 'fail' : status === 'pending' ? 'pendingPayment' : 'unknownPayment';
  const title = confirmed ? payment(`${status}Title`) : cardBooking ? payment('cardTitle') : t(`${label}Title`);
  const text = confirmed ? payment(`${status}Text`) : cardBooking ? null : t(`${label}Text`);
  const money = (amount: number, currency: Currency) => format.number(amount, { style: 'currency', currency });

  return (
    <div className="flex items-center justify-center" style={{ padding: '4rem 1rem', minHeight: '60vh' }}>
      <div className="flex w-full max-w-lg flex-col gap-5 rounded-3xl border border-line bg-navy-light text-center shadow-2xl shadow-black/40"
        style={{ padding: 'clamp(1rem, 5vw, 2.5rem)' }}>
        <h1 className="text-2xl font-extrabold text-gold">{title}</h1>
        {text && <p className="leading-8 text-muted">{text}</p>}
        {summary && status === 'deposit_paid' && (
          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-navy" style={{ padding: '0.8rem' }}>
            <div><dt className="text-sm text-muted">{payment('amountPaid')}</dt>
              <dd className="font-bold text-white">{money(summary.amountPaid, summary.currency)}</dd></div>
            <div><dt className="text-sm text-muted">{payment('balanceOnArrival')}</dt>
              <dd className="font-bold text-gold-light">{money(summary.balanceDue, summary.currency)}</dd></div>
          </dl>
        )}
        {cardBooking && <MockCardForm {...cardBooking} />}
        {!cardBooking && (
          <div className="flex flex-wrap justify-center gap-3">
            {summary && status === 'reserved' && (
              <a href={confirmationWhatsApp(payment('whatsappMessage', { id: summary.id }))}
                target="_blank" rel="noreferrer" style={{ padding: '0.7rem 1.2rem' }}
                className="rounded-xl bg-gold font-bold text-navy hover:bg-gold-light">
                {payment('whatsapp')}
              </a>
            )}
            <Link href="/" style={{ padding: '0.7rem 1.2rem' }}
              className="rounded-xl border border-line font-bold text-gold-light hover:border-gold">
              {t('backHome')}
            </Link>
            {status === 'pending' && statusPath && (
              <a href={statusPath} style={{ padding: '0.7rem 1.2rem' }} className="rounded-xl border border-gold font-bold text-gold">
                {t('refreshPayment')}
              </a>
            )}
            {status === 'failed' && (
              <Link href="/cars" style={{ padding: '0.7rem 1.2rem' }} className="rounded-xl border border-gold font-bold text-gold">
                {t('tryAgain')}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
