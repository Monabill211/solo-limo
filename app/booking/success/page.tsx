import Link from 'next/link';
import { redirect } from 'next/navigation';
import { WhatsAppLink } from '@/app/components/layout/SocialLinks';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import BookingItemDetails from '@/app/components/booking/BookingItemDetails';
import MockCardForm from '@/app/components/booking/MockCardForm';
import { createAuthClient } from '@/app/lib/auth-server';
import { bookingIdPattern, bookingSuccessPath, confirmationWhatsApp, isPaymentOption, orderPaymentAmounts, orderSuccessPath } from '@/app/lib/booking-payment';
import { bookingDetailLines } from '@/app/lib/booking-summary';
import { round2, type Currency } from '@/app/lib/pricing';
import { serviceClient } from '@/app/lib/supabase/service';
import { formatTime12 } from '@/app/lib/time-format';

const spacing = { padding: '0.8rem 1rem' };
const gold = 'rounded-xl bg-gold font-bold text-navy hover:bg-gold-light';
const outline = 'rounded-xl border border-line font-bold text-gold-light hover:border-gold';

export default async function BookingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ booking?: string; order?: string }>;
}) {
  const { booking, order } = await searchParams;
  const orderId = typeof order === 'string' && bookingIdPattern.test(order) ? order : undefined;
  let bookingId = typeof booking === 'string' && bookingIdPattern.test(booking) ? booking : undefined;
  const legacyOrder = typeof order === 'string' && /^\d{1,24}$/.test(order) ? order : undefined;
  if (!orderId && !bookingId && !legacyOrder) return <Unknown />;

  const auth = await createAuthClient({ writable: false });
  const { data: { user } } = await auth.auth.getUser();
  const path = orderId ? orderSuccessPath(orderId) : bookingId ? bookingSuccessPath(bookingId) : orderSuccessPath(legacyOrder!);
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);

  const db = serviceClient();
  if (!orderId && !bookingId && legacyOrder) {
    const { data } = await db.from('payments').select('booking_id,bookings!inner(id)').eq('provider', 'paymob')
      .eq('bookings.source', 'website').eq('bookings.user_id', user.id)
      .eq('provider_order_id', legacyOrder).maybeSingle();
    bookingId = data?.booking_id;
  }
  if (!orderId && !bookingId) return <Unknown />;

  const bookings = db.from('bookings').select(`
    id,order_id,booking_type,trip_type,airport_name,status,item_name_ar,item_name_en,start_date,end_date,service_time,flight_number,
    customer_name,customer_phone,notes,pickup_address,pickup_location_url,dropoff_address,sign_name,bags,
    passengers,child_seat,companions,traveler_country,visa_status,documents_notes,hotel_name,room_type,rooms,
    zone_id,zone_days,zone_fee,total,currency,payment_option,amount_paid,balance_due,payments(provider,status)
  `).eq('source', 'website').eq('user_id', user.id);
  const { data } = await (orderId ? bookings.eq('order_id', orderId) : bookings.eq('id', bookingId!))
    .order('created_at').order('id');
  if (!data?.length) return <Unknown />;
  if (!orderId && data[0].order_id) redirect(orderSuccessPath(data[0].order_id));

  const [locale, t, b, p, a, format] = await Promise.all([
    getLocale(), getTranslations('Order'), getTranslations('Booking'), getTranslations('Payment'),
    getTranslations('Account'), getFormatter(),
  ]);
  const lang = locale === 'ar' ? 'ar' : 'en';
  const code = (orderId ?? data[0].id).slice(0, 8).toUpperCase();
  const zoneIds = [...new Set(data.flatMap((item) => item.zone_id ? [item.zone_id] : []))];
  const zones = zoneIds.length ? (await db.from('service_zones').select('id,name_ar,name_en').in('id', zoneIds)).data ?? [] : [];
  const money = (value: number, currency: Currency) => format.number(value, { style: 'currency', currency });
  const items = data.map((item) => ({
    ...item,
    details: { ...item, type: item.booking_type, name: item.customer_name, phone: item.customer_phone, flight: item.flight_number },
    name: (lang === 'ar' ? item.item_name_ar : item.item_name_en) || t(item.booking_type),
    dates: [
      item.booking_type === 'airport' || (item.booking_type === 'car' && item.trip_type && item.trip_type !== 'daily')
        ? item.start_date : `${item.start_date} → ${item.end_date}`,
      formatTime12(item.service_time, lang),
    ].filter(Boolean).join(' · '),
    zoneSummary: (() => {
      if (item.booking_type !== 'car') return '';
      if (!item.zone_id && item.zone_days == null && !Number(item.zone_fee)) return `${t('zone')} · ${t('insideCairo')}`;
      const zone = zones.find(({ id }) => id === item.zone_id);
      const name = (lang === 'ar' ? zone?.name_ar : zone?.name_en) ?? t('outsideCairo');
      return [
        `${t('zone')} · ${name}`,
        item.zone_days == null ? '' : `${t('zoneDays')} · ${format.number(item.zone_days)}`,
        `${t('zoneFee')} · ${money(Number(item.zone_fee), item.currency)}`,
      ].filter(Boolean).join(' · ');
    })(),
  }));
  const hotel = items.some((item) => item.status === 'requested');
  const primary = hotel || items.some((item) => item.status === 'reserved');
  const whatsapp = confirmationWhatsApp([
    t('orderWhatsapp', { code }),
    ...items.map((item) => [
      item.name, item.booking_type === 'car' ? b('driverIntro') : '', item.dates,
      ...bookingDetailLines(item.details, lang, t, b).filter(({ label }) =>
        label !== t('documents_notes') && label !== b('notes')).map(({ label, value }) => `${label} · ${value}`),
      item.zoneSummary,
      item.booking_type === 'airport' && !/\(CAI\)$/i.test(item.airport_name ?? '') ? t('airportFeeNote') : '',
    ].filter(Boolean).join('\n')),
  ].join('\n\n'));

  const pending = items.filter((item) => item.status === 'pending' && item.booking_type !== 'hotel');
  const payable = orderPaymentAmounts(items.flatMap((item) => item.booking_type !== 'hotel' && isPaymentOption(item.payment_option) &&
    item.payment_option !== 'on_arrival' && !item.payments.some((payment) => payment.provider === 'paymob')
      ? [{ ...item, payment_option: item.payment_option }] : []));
  const card = process.env.PAYMENT_MODE === 'mock' && pending.length > 0 &&
    !payable.some((item) => item.status === 'cancelled') && pending.every((item) => payable.some(({ id }) => id === item.id));
  const amount = round2(payable.filter((item) => item.status === 'pending').reduce((sum, item) => sum + item.amount, 0));

  return (
    <main className="flex w-full max-w-3xl flex-col gap-4" style={{ marginInline: 'auto', padding: '2rem 1rem 3rem' }}>
      <h1 className="text-2xl font-bold text-gold">{t('orderCode', { code })}</h1>
      {hotel && <p className="text-muted">{t('hotelFollowUp')}</p>}
      <WhatsAppLink className={`${primary ? gold : outline} self-start`} style={spacing} href={whatsapp}>{p('whatsapp')}</WhatsAppLink>
      {items.map((item) => {
        const paid = item.status === 'paid' ? Number(item.total) : Number(item.amount_paid);
        const balance = item.status === 'paid' ? 0 : Number(item.balance_due);
        return <article key={item.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-navy-light" style={spacing}>
          <div className="flex flex-wrap justify-between gap-2">
            <h2 className="font-bold">{item.name}</h2>
            <span className="text-gold-light">{a(`status_${item.status}`)}</span>
          </div>
          <p dir="ltr" className="text-start text-sm text-muted">{item.dates}</p>
          {item.booking_type === 'car' && <p className="text-sm text-gold-light">{b('withDriver')}</p>}
          <BookingItemDetails item={item.details} />
          {item.zoneSummary && <p className="text-sm text-muted">{item.zoneSummary}</p>}
          <dl className="grid grid-cols-2 gap-2 border-t border-line text-sm" style={{ paddingBlockStart: '0.75rem' }}>
            <div><dt className="text-muted">{p('amountPaid')}</dt><dd>{money(paid, item.currency)}</dd></div>
            <div><dt className="text-muted">{p(item.status === 'pending' ? 'balanceDue' : 'balanceOnArrival')}</dt><dd>{money(balance, item.currency)}</dd></div>
          </dl>
        </article>;
      })}
      {card && <section className="grid gap-3 rounded-2xl border border-gold/40 bg-navy-light" style={spacing}>
        <h2 className="font-bold text-gold">{p('cardTitle')}</h2>
        <MockCardForm orderId={orderId ?? data[0].id} successPath={path} currency={data[0].currency} amount_due_now={amount} />
      </section>}
      {!card && pending.length > 0 && <a href={path} className={`${outline} self-start`} style={spacing}>{b('refreshPayment')}</a>}
      <div className="flex flex-wrap gap-2">
        <Link href="/" className={outline} style={spacing}>{b('backHome')}</Link>
      </div>
    </main>
  );
}

async function Unknown() {
  const t = await getTranslations('Booking');
  return <main className="grid gap-3 text-center" style={{ padding: '3rem 1rem' }}>
    <h1 className="text-2xl font-bold text-gold">{t('unknownPaymentTitle')}</h1>
    <p className="text-muted">{t('unknownPaymentText')}</p>
    <Link href="/" className="text-gold-light underline">{t('backHome')}</Link>
  </main>;
}
