'use client';

import AirportServiceImage from '@/app/components/AirportServiceImage';
import type { AirportCard } from '@/app/lib/public-catalog';
import Link from 'next/link';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { bookingTypes, type BookingType } from '@/app/lib/booking-details';
import { amountDueNow, orderSuccessPath, type PaymentOption, type PendingCardBooking } from '@/app/lib/booking-payment';
import { bookingSubtotal, toCents } from '@/app/lib/pricing';
import { diffDays } from '@/app/lib/dates';
import { useCurrency } from '@/app/providers/CurrencyProvider';
import { createClient } from '@/app/lib/supabase/client';
import BookingDetails, { type CartItem, priceIn, zoneRateIn } from './BookingDetails';
import BookingItemDetails from './BookingItemDetails';
import MockCardForm from './MockCardForm';
import PaymentOptions from './PaymentOptions';
import { formatTime12 } from '@/app/lib/time-format';

const storageKey = 'solo-limo-booking-cart-v1';
const categories = { car: '/cars', apartment: '/apartments', airport: '/airport-guide', hotel: '/booking?type=hotel' };
const stepLabels = ['choose', 'details', 'review', 'payment'] as const;
const panel = 'rounded-2xl border border-line bg-navy-light';
const action = 'rounded-xl bg-gold font-bold text-navy hover:bg-gold-light disabled:opacity-50';
const outline = 'rounded-xl border border-line font-bold text-gold-light hover:border-gold';
const spacing = { padding: '0.75rem 1rem' };
type Coupon = { code: string; cartKey: string; lines: { eligible: boolean; amount: number; subtotal: number }[] };

export default function BookingClient({ type, id, mock, apartmentsAvailable, airportServices }: {
  type?: BookingType; id: string; mock: boolean; apartmentsAvailable: boolean; airportServices: AirportCard[] | null;
}) {
  const t = useTranslations('Order');
  const b = useTranslations('Booking');
  const p = useTranslations('Payment');
  const airport = useTranslations('AirportServices');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const format = useFormatter();
  const { currency: siteCurrency } = useCurrency();
  const [detailReady, setDetailReady] = useState(type !== 'car');
  const [detailTotal, setDetailTotal] = useState(0);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(type ? 2 : 1);
  const [editKey, setEditKey] = useState<string>();
  const [option, setOption] = useState<PaymentOption>(mock ? 'full' : 'on_arrival');
  const [contact, setContact] = useState({ name: '', phone: '' });
  const [loggedIn, setLoggedIn] = useState(false);
  const [code, setCode] = useState('');
  const [discount, setDiscount] = useState<Coupon | null>(null);
  const [minimum, setMinimum] = useState(0);
  const [error, setError] = useState('');
  const [debug, setDebug] = useState<{ message?: string; code?: string; details?: string; hint?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [submittedCars, setSubmittedCars] = useState<Pick<CartItem, 'key' | 'label'>[]>([]);
  const [card, setCard] = useState<PendingCardBooking | null>(null);
  const currency = cart.find((item) => item.type !== 'hotel' &&
    (!item.unitPrices || (item.zone_id && !item.zoneRates)))?.currency ?? siteCurrency;
  const zoneRate = (item: CartItem) => item.zoneRates ? zoneRateIn(item.zoneRates, currency) : item.zoneFee;
  const orderItems = cart.map((item) => ({ ...item, currency }));
  const cartKey = JSON.stringify([currency, cart.map((item) => [
    item.key, item.type, item.itemId, item.start, item.end, item.trip_type, item.extraIds, item.zone_id, item.zone_days,
  ])]);
  const applied = discount?.cartKey === cartKey ? discount : null;
  const priced = cart.some((item) => item.type !== 'hotel');
  const quoteNeedsRefresh = priced && !!discount && !applied;
  const showCard = step === 4 && !!(card || (priced && !quoteNeedsRefresh && option !== 'on_arrival' && loggedIn));
  const fmt = (amount: number) => format.number(amount, { style: 'currency', currency });
  const errorText = (key: string) => t.has(`err_${key}`) ? t(`err_${key}`, { n: minimum, x: format.number(minimum) }) :
    b.has(`err_${key}`) ? b(`err_${key}`) :
    key === 'payment_unavailable' ? p('unavailable') : b('err_generic');

  useEffect(() => {
    let alive = true;
    async function load() {
      const db = createClient();
      const { data } = await db.auth.getUser();
      if (!alive) return;
      try {
        const stored: { items: CartItem[]; step?: number; discount?: Coupon | null } = JSON.parse(sessionStorage.getItem(storageKey) ?? '{"items":[]}');
        if (Array.isArray(stored.items)) {
          setDiscount(stored.discount ?? null);
          setCode(stored.discount?.code ?? '');
          setCart(stored.items.map((item) => ({ ...item, zone_days: item.zone_id ? item.zone_days ?? 1 : null })));
          if (!type && stored.items.length && (stored.step === 3 || stored.step === 4)) setStep(3);
        }
      } catch {
        // An unavailable session store still allows booking on this page.
      }
      setLoggedIn(!!data.user);
      setReady(true);
      if (data.user) {
        const { data: profile } = await db.from('profiles').select('full_name,phone').eq('id', data.user.id).maybeSingle();
        if (alive) setContact({ name: profile?.full_name ?? '', phone: profile?.phone ?? '' });
      }
    }
    void load();
    return () => { alive = false; };
  }, [type]);

  function save(items: CartItem[], next: number) {
    setCart(items);
    try { sessionStorage.setItem(storageKey, JSON.stringify({ items, step: next, discount: items.length ? discount : null })); } catch {}
  }

  function go(next: number) {
    if (next === 4 && (step !== 3 || !cart.length || submitting.current || quoteNeedsRefresh)) return;
    setError('');
    setStep(next);
    save(cart, next);
    window.scrollTo({ top: 0 });
  }

  function saveItem(item: CartItem) {
    if (!editKey && cart.length >= 20) {
      setError('cart_limit');
      return;
    }
    const items = editKey ? cart.map((current) => current.key === editKey ? item : current) : [...cart, item];
    setEditKey(undefined);
    setError('');
    setStep(3);
    save(items, 3);
    window.scrollTo({ top: 0 });
  }

  const lines = cart.map((item) => {
    const days = diffDays(item.start, item.end);
    return bookingSubtotal(item.unitPrices ? priceIn(item.unitPrices, currency) : item.unit, days, zoneRate(item), item.zone_days ?? 0,
      item.extras.map((extra) => ({ price: priceIn(extra, currency), perDay: extra.per_day })));
  });
  const lineDiscounts = cart.map((_, index) => applied?.lines[index]?.amount ?? 0);
  const subtotal = lines.reduce((sum, line, index) => sum + (applied?.lines[index]?.subtotal ?? line.subtotal), 0);
  const orderDiscount = lineDiscounts.reduce((sum, amount) => sum + amount, 0);
  const total = (subtotal - orderDiscount) / 100;
  const editing = cart.find((item) => item.key === editKey);
  const detailType = editing?.type ?? type;
  const detailId = editing?.itemId ?? id;

  async function applyDiscount() {
    if (!code.trim() || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/discounts/validate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, items: orderItems }),
      });
      const result = await response.json();
      if (!response.ok) {
        setDebug(result.debug ?? null);
        setMinimum(result.minimum ?? 0);
        throw new Error(result.error);
      }
      const quote = { code: result.code, lines: result.lines, cartKey };
      setDiscount(quote);
      try { sessionStorage.setItem(storageKey, JSON.stringify({ items: cart, step: 3, discount: quote })); } catch {}
    } catch (cause) {
      setDiscount(null);
      try { sessionStorage.setItem(storageKey, JSON.stringify({ items: cart, step: 3 })); } catch {}
      setError(cause instanceof Error ? cause.message : 'booking_failed');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function createOrder() {
    setError('');
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: orderItems,
          payment_option: priced ? option : 'on_arrival', discount_code: priced ? applied?.code : undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMinimum(result.minimum ?? 0);
        if (typeof result.error === 'string' && result.error.startsWith('discount_')) {
          setDiscount(null);
          setStep(3);
          try { sessionStorage.setItem(storageKey, JSON.stringify({ items: cart, step: 3 })); } catch {}
        }
        throw new Error(result.error);
      }
      save([], 1);
      return { orderId: result.order_id, currency: result.currency, amount_due_now: result.amount_due_now } as PendingCardBooking;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'booking_failed');
      return null;
    }
  }

  async function prepareCard() {
    const order = await createOrder();
    if (order) {
      window.history.replaceState(null, '', orderSuccessPath(order.orderId));
      setSubmittedCars(cart.filter((item) => item.type === 'car').map(({ key, label }) => ({ key, label })));
      setCard(order);
    }
    return order;
  }

  async function submit() {
    if ((step !== 4 && !(step === 3 && !priced)) || !cart.length || submitting.current || !loggedIn) return;
    submitting.current = true;
    setBusy(true);
    try {
      const order = await createOrder();
      if (order) window.location.assign(orderSuccessPath(order.orderId));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (!ready) return <p role="status" style={spacing}>{b('processing')}</p>;
  const nextLabel = step === 3 && !priced ? t('sendHotel') : step === 4 && option === 'on_arrival' ? p('reserve') : t('next');
  return (
    <main className="flex w-full max-w-3xl flex-col gap-5" style={{ marginInline: 'auto', padding: '1.5rem 1rem 2rem' }}>
      <ol className="grid grid-cols-4 gap-2 text-center text-xs sm:text-sm" aria-label={t('steps')}>
        {stepLabels.map((label, index) => (
          <li key={label} aria-current={step === index + 1 ? 'step' : undefined} className="flex flex-col items-center gap-2">
            <span className={`grid h-9 w-9 place-items-center rounded-full border border-gold font-bold ${step >= index + 1 ? 'bg-gold text-navy' : 'text-gold'}`}>
              {format.number(index + 1)}
            </span>
            <span className={step === index + 1 ? 'font-bold text-gold-light' : 'text-muted'}>{t(label)}</span>
          </li>
        ))}
      </ol>

      {step === 1 && (
        <section className={`flex flex-col gap-3 ${panel}`} style={spacing}>
          <h1 className="text-xl font-bold text-gold">{t('choose')}</h1>
          {bookingTypes.filter((kind) => kind !== 'apartment' || apartmentsAvailable).map((kind) =>
            kind === 'airport' ? (
              <details key={kind} className="rounded-xl border border-line" style={spacing}>
                <summary className="cursor-pointer font-bold text-gold-light">{t(kind)}</summary>
                {airportServices?.length ? (
                  <div className="grid gap-3 sm:grid-cols-2" style={{ marginBlockStart: '0.75rem' }}>
                    {airportServices.map((service) => {
                      const name = locale === 'ar' ? service.name_ar : service.name_en;
                      return (
                        <Link key={service.id} href={`/booking?type=airport&id=${service.id}`}
                          className="overflow-hidden rounded-xl border border-line hover:border-gold">
                          <AirportServiceImage src={service.image_url} name={name} />
                          <span className="block font-bold" style={spacing}>{name}</span>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted" style={{ marginBlockStart: '0.75rem' }}>
                    {airport(airportServices ? 'emptyTitle' : 'loadError')}
                  </p>
                )}
                <Link href={categories.airport} className="inline-block text-sm text-gold-light underline" style={{ marginBlockStart: '0.75rem' }}>
                  {airport('viewServices')}
                </Link>
              </details>
            ) : (
              <Link key={kind} className={outline} style={spacing} href={categories[kind]}>
                {t(kind)}
                {kind === 'car' && <span className="block text-sm font-normal text-muted">{b('driverIntro')}</span>}
              </Link>
            ),
          )}
        </section>
      )}

      {step === 2 && detailType && (
        <BookingDetails key={editing?.key ?? `${detailType}:${detailId}`} type={detailType} id={detailId}
          currency={currency} initial={editing} contact={contact} onSave={saveItem}
          onBack={() => { setEditKey(undefined); go(cart.length ? 3 : 1); }}
          onEstimate={setDetailTotal} onReady={setDetailReady} errorText={errorText} />
      )}

      {step === 3 && (
        <>
          <h1 className="text-xl font-bold text-gold">{t('review')}</h1>
          {cart.map((item, index) => (
            <article key={item.key} className={`flex flex-col gap-2 ${panel}`} style={spacing}>
              {item.type === 'airport' && (
                <AirportServiceImage src={airportServices?.find((service) => service.id === item.itemId)?.image_url}
                  name={item.label[locale]} />
              )}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-bold">{item.label[locale]}</h2>
                <strong className="text-gold-light">{item.type === 'hotel' ? t('hotelFollowUp') : fmt(((applied?.lines[index]?.subtotal ?? lines[index].subtotal) - lineDiscounts[index]) / 100)}</strong>
              </div>
              <p dir="ltr" className="text-start text-sm text-muted">{item.start}{(item.type === 'airport' || (item.type === 'car' && item.trip_type && item.trip_type !== 'daily') ? '' : ` → ${item.end}`) + (item.time ? ` · ${formatTime12(item.time, locale)}` : '')}</p>
              {item.type === 'airport' && <p className="text-sm text-muted">{t('airportFeeNote')}</p>}
              {item.type === 'car' && <>
                <p className="text-sm text-gold-light">{b('withDriver')}</p>
                {(!item.trip_type || item.trip_type === 'daily') && <p className="text-sm text-muted">{b('rentalAllowance')}</p>}
              </>}
              <BookingItemDetails item={item} />
              {item.type === 'airport' && <button type="button" className="self-start text-gold-light underline" onClick={() => go(1)}>{t('addTransfer')}</button>}
              {item.extras.map((extra) => <p className="text-sm text-muted" key={extra.id}>{locale === 'ar' ? extra.name_ar : extra.name_en}</p>)}
              {item.zone_days !== null && <p className="text-sm text-gold-light">{item.zoneLabel?.[locale] ?? t('outsideCairo')} · {t('zoneFeeBreakdown', { fee: fmt(zoneRate(item)), days: item.zone_days, total: fmt(lines[index].zoneFee / 100) })}</p>}
              {applied?.lines[index]?.eligible && <p className="text-sm text-gold-light">{b('discountLine')} · −{fmt(lineDiscounts[index] / 100)}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" className={outline} style={spacing} disabled={busy} onClick={() => { setEditKey(item.key); go(2); }}>{t('edit')}</button>
                <button type="button" className={outline} style={spacing} disabled={busy} onClick={() => {
                  const remaining = cart.filter((entry) => entry.key !== item.key);
                  setError('');
                  if (!remaining.length) setStep(1);
                  save(remaining, remaining.length ? 3 : 1);
                }}>{b('remove')}</button>
              </div>
            </article>
          ))}
          {priced && <form className={`grid gap-2 ${panel}`} style={spacing} onSubmit={(event) => { event.preventDefault(); void applyDiscount(); }}>
            <label className="grid gap-2">
              {b('discountTitle')}
              <input value={code} dir="ltr" maxLength={100} disabled={busy} className="rounded-xl border border-line bg-navy" style={spacing}
                onChange={(event) => {
                  setCode(event.target.value);
                  if (discount) {
                    setDiscount(null);
                    try { sessionStorage.setItem(storageKey, JSON.stringify({ items: cart, step: 3 })); } catch {}
                  }
                }} />
            </label>
            <p className="text-sm text-muted">{t('discountOrder')}</p>
            {quoteNeedsRefresh && <p role="status" className="text-sm text-gold-light">{t('discountRefresh')}</p>}
            {applied && <p role="status" className="text-sm text-gold-light">{applied.code} · {b('applied')}</p>}
            <button className={outline} style={spacing} disabled={busy || !code.trim()}>{b('apply')}</button>
          </form>}
          {priced && <dl className={`grid gap-2 ${panel}`} style={spacing}>
            <div className="flex justify-between gap-2"><dt>{t('orderSubtotal')}</dt><dd>{fmt(subtotal / 100)}</dd></div>
            {applied && <div className="flex justify-between gap-2 text-gold-light"><dt>{t('orderDiscount')}</dt><dd>−{fmt(orderDiscount / 100)}</dd></div>}
          </dl>}
          <button type="button" className={outline} style={spacing} onClick={() => go(1)}>{t('addService')}</button>
        </>
      )}

      {step === 4 && <section className={`flex flex-col gap-3 ${panel}`} style={spacing}>
        <h1 className="text-xl font-bold text-gold">{card ? p('cardTitle') : t('payment')}</h1>
        {(card ? submittedCars : cart.filter((item) => item.type === 'car')).map((item) => (
          <div key={item.key} className="grid gap-1 border-b border-line" style={{ paddingBlockEnd: '0.65rem' }}>
            <p className="font-bold">{item.label[locale]}</p>
            <p className="text-sm text-gold-light">{b('withDriver')}</p>
          </div>
        ))}
        {!card && quoteNeedsRefresh && <p role="status" className="text-sm text-gold-light">{t('discountRefresh')}</p>}
        {!card && <PaymentOptions total={total} value={option} onChange={setOption} format={fmt} disabled={busy || quoteNeedsRefresh} onlineAvailable={mock} />}
        {showCard && <MockCardForm orderId={card?.orderId} currency={card?.currency ?? currency}
          amount_due_now={card?.amount_due_now ?? amountDueNow(total, option)} formId={card ? undefined : 'booking-card'}
          prepareOrder={prepareCard} onBusyChange={setBusy} />}
        {card && <Link href={orderSuccessPath(card.orderId)} className="text-sm text-gold-light underline">{t('viewOrder')}</Link>}
        {!card && <button type="button" className="self-start text-gold-light underline" disabled={busy} onClick={() => go(3)}>{t('review')}</button>}
      </section>}

      {(step === 4 || (step === 3 && !priced)) && !loggedIn && <Link className={outline} style={spacing} href="/login?next=%2Fbooking">{b('loginBtn')}</Link>}
      {error && <><p role="alert" className="text-gold-light">{errorText(error)}</p>{process.env.NODE_ENV !== 'production' && debug && <details className="rounded-lg border border-line text-xs text-muted" style={spacing}><summary>Debug details</summary><pre className="whitespace-pre-wrap">{JSON.stringify(debug, null, 2)}</pre></details>}</>}
      {!card && (
        <footer data-booking-actions className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-navy" style={{ padding: '0.7rem 1rem max(0.7rem, env(safe-area-inset-bottom))' }}>
          <strong className="text-gold-light">{b('total')} · {fmt(step === 2 ? (lines.reduce((sum, line) => sum + line.subtotal, 0) - (editing ? lines[cart.indexOf(editing)].subtotal : 0) + toCents(detailTotal)) / 100 : total)}</strong>
          {step === 2 ? <button type="submit" form="booking-details" disabled={!detailReady} className={action} style={spacing}>{t('next')}</button> :
            showCard ? <button type="submit" form="booking-card" className={action} style={spacing} disabled={busy}>
              {busy ? p('processing') : p('payAmount', { amount: fmt(amountDueNow(total, option)) })}
            </button> : <button type="button" className={action} style={spacing} disabled={busy || !cart.length || (step >= 3 && quoteNeedsRefresh) || ((step === 4 || (step === 3 && !priced)) && !loggedIn)}
              onClick={() => step === 4 || (step === 3 && !priced) ? void submit() : go(step === 1 ? 3 : 4)}>
              {busy ? b('processing') : step === 1 ? t('review') : nextLabel}
            </button>}
        </footer>
      )}
    </main>
  );
}
