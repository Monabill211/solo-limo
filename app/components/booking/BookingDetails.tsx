'use client';

import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { countries } from '@/app/lib/countries';
import { catalogTables, roomTypes, tripTypes, validateDetails, visaStatuses, type BookingType, type TripType } from '@/app/lib/booking-details';
import { diffDays, todayISO } from '@/app/lib/dates';
import { bookingSubtotal, type Currency } from '@/app/lib/pricing';
import { createClient } from '@/app/lib/supabase/client';
import Link from 'next/link';
import AirportSelect from './AirportSelect';
import RangeCalendar, { type Busy } from './RangeCalendar';
import TimeSelect from './TimeSelect';

type Named = { name_ar: string; name_en: string };
type Priced = { price_egp: number; price_usd: number };
type Extra = Named & Priced & { id: string; per_day: boolean; applies_to: BookingType | null };
type Zone = Named & { id: string; fee_egp: number; fee_usd: number };
type Catalog = { item: Named & Priced; extras: Extra[]; zones: Zone[]; busy: Busy[] };
type ValidDetails = Exclude<ReturnType<typeof validateDetails>, string>;
export type CartItem = ValidDetails & {
  key: string; label: { ar: string; en: string }; unit: number; extras: Extra[];
  unitPrices?: Priced;
  zoneRates?: { fee_egp: number; fee_usd: number };
  zoneFee: number; // Daily zone rate in the cart currency.
  zoneLabel?: { ar: string; en: string };
};
type TextField = 'start' | 'end' | 'name' | 'phone' | 'notes' | 'pickup_address' | 'pickup_location_url' |
  'dropoff_address' | 'sign_name' | 'zone_id' | 'flight' | 'time' | 'traveler_country' | 'visa_status' |
  'documents_notes' | 'hotel_name' | 'room_type';

const field = 'w-full min-w-0 rounded-xl border border-line bg-navy text-white focus:border-gold focus:outline-none';
const spacing = { padding: '0.7rem 0.9rem' };
const roomLimit = 20;
export const zoneRateIn = (zone: { fee_egp: number; fee_usd: number }, currency: Currency) =>
  Number(currency === 'USD' ? zone.fee_usd : zone.fee_egp);
export const priceIn = (record: Priced, currency: Currency) => Number(currency === 'USD' ? record.price_usd : record.price_egp);

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-2"><span className="text-sm font-bold">{label}</span>{children}</label>;
}

export default function BookingDetails({ type, id, currency, initial, contact, onSave, onBack, errorText, onEstimate, onReady }: {
  type: BookingType; id: string; currency: Currency; initial?: CartItem;
  contact: { name: string; phone: string }; onSave: (item: CartItem) => void;
  onBack: () => void; errorText: (code: string) => string; onEstimate: (total: number) => void; onReady: (ready: boolean) => void;
}) {
  const t = useTranslations('Order');
  const b = useTranslations('Booking');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const fmt = useFormatter();
  const [draft, setDraft] = useState<Partial<ValidDetails>>(initial ?? {});
  const [choosingTrip, setChoosingTrip] = useState(type === 'car' && !initial?.trip_type);
  const locationRequest = useRef(0);
  const [data, setData] = useState<Catalog | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [countryQuery, setCountryQuery] = useState('');
  const [locating, setLocating] = useState(false);
  const hotel = type === 'hotel';
  const airport = type === 'airport';
  const car = type === 'car';
  const trip = car || airport;
  const arrival = draft.trip_type === 'arrival';
  const departure = draft.trip_type === 'departure';
  const daily = draft.trip_type === 'daily';
  const single = airport || (car && !daily);
  const passengers = draft.passengers ?? 1;
  const companions = draft.companions ?? [];
  const selectedExtras = data?.extras.filter((extra) => draft.extraIds?.includes(extra.id)) ?? [];
  const zone = data?.zones.find((entry) => entry.id === draft.zone_id);
  const zoneFee = zone ? zoneRateIn(zone, currency) : 0;
  const unit = data ? priceIn(data.item, currency) : 0;
  const days = single ? Number(!!draft.start) : draft.start && draft.end ? Math.max(0, diffDays(draft.start, draft.end)) : 0;
  const maxZoneDays = Math.max(1, days);
  const zoneDays = draft.zone_id ? Math.min(draft.zone_days ?? 1, maxZoneDays) : null;
  const estimate = bookingSubtotal(unit, days, zoneFee, zoneDays ?? 0,
    selectedExtras.map((extra) => ({ price: priceIn(extra, currency), perDay: extra.per_day })));
  const estimated = estimate.subtotal / 100;

  useEffect(() => { onEstimate(estimated); }, [estimated, onEstimate]);
  const ready = (!choosingTrip || !!draft.trip_type) && (hotel || !!data || choosingTrip);
  useEffect(() => { onReady(ready); }, [ready, onReady]);

  useEffect(() => {
    if (type === 'hotel') return;
    let alive = true;
    const db = createClient();
    async function load() {
      if (type === 'hotel') return;
      try {
        const [item, extras, zones, busy] = await Promise.all([
          db.from(catalogTables[type]).select('name_ar,name_en,price_egp,price_usd').eq('id', id).eq('active', true).maybeSingle(),
          db.from('extras').select('id,name_ar,name_en,price_egp,price_usd,per_day,applies_to').eq('active', true).order('created_at'),
          car ? db.from('service_zones').select('id,name_ar,name_en,fee_egp,fee_usd').eq('active', true).order('sort_order').order('id') : { data: [], error: null },
          airport ? [] : fetch(`/api/bookings?type=${type}&id=${encodeURIComponent(id)}`).then(async (response) => {
            if (response.status === 404) throw new Error('not_found');
            if (!response.ok) throw new Error('booking_failed');
            const ranges: { start_date: string; end_date: string }[] = await response.json();
            return ranges.map((range) => ({ start: range.start_date, end: range.end_date }));
          }),
        ]);
        if (item.error || extras.error || zones.error) throw new Error('booking_failed');
        if (!item.data) throw new Error('not_found');
        const available = (extras.data as Extra[]).filter((extra) => (!extra.applies_to || extra.applies_to === type) &&
          !(car && (/^(private driver|driver|chauffeur)$/i.test(extra.name_en.trim()) || /^(سائق|سواق)( خاص)?$/.test(extra.name_ar.trim()))));
        if (alive) setData({ item: item.data, extras: available, zones: zones.data, busy });
      } catch (cause) {
        if (alive) setError(cause instanceof Error ? cause.message : 'booking_failed');
      }
    }
    void load();
    return () => { alive = false; };
  }, [type, id, airport, car, retry]);

  function change(values: Partial<ValidDetails>) {
    setDraft((previous) => ({ ...previous, ...values }));
    setError('');
  }

  function text(key: TextField, label: string, maxLength: number, inputType = 'text') {
    const value = draft[key] ?? (key === 'name' || key === 'phone' ? contact[key] : '');
    return <Field label={label}>
      <input className={field} style={spacing} maxLength={maxLength} type={inputType} value={value}
        min={inputType === 'date' ? todayISO() : undefined}
        dir={['date', 'tel', 'url', 'time'].includes(inputType) ? 'ltr' : undefined}
        onChange={(event) => change({ [key]: event.target.value })} />
    </Field>;
  }

  function notes(key: 'notes' | 'documents_notes', label: string) {
    return <Field label={label}>
      <textarea rows={3} maxLength={500} className={field} style={spacing} value={draft[key] ?? ''}
        onChange={(event) => change({ [key]: event.target.value })} />
    </Field>;
  }

  function count(key: 'passengers' | 'bags' | 'rooms', label: string, min: number, max: number) {
    const value = draft[key] === undefined ? (airport && key === 'bags' ? null : min) : draft[key];
    const input = <input aria-label={label} type="number" min={min} max={max} step={1} className={field} style={spacing}
      value={value ?? ''} onChange={(event) => change({ [key]: event.target.value === '' ? null : Number(event.target.value) })} />;
    if (key !== 'passengers') return <Field label={label}>{input}</Field>;
    return <div className="grid gap-2" role="group" aria-label={label}>
      <span className="text-sm font-bold">{label}</span>
      <div className="flex items-center gap-2">
        {([-1, 1] as const).map((delta) => <button type="button" key={delta}
          aria-label={t(delta < 0 ? 'decreaseCount' : 'increaseCount', { field: label })}
          disabled={delta < 0 ? (value ?? min) <= min : (value ?? min) >= max}
          className="h-11 w-11 shrink-0 rounded-xl border border-line text-gold-light disabled:opacity-50"
          onClick={() => change({ [key]: Math.max(min, Math.min(max, (value ?? min) + delta)) })}>{delta < 0 ? '−' : '+'}</button>)}
        {input}
      </div>
    </div>;
  }

  function selectTrip(next: TripType) {
    if (next === draft.trip_type) return;
    locationRequest.current++;
    setLocating(false);
    const wasAirportTrip = arrival || departure;
    const isAirportTrip = next === 'arrival' || next === 'departure';
    change({
      trip_type: next,
      pickup_address: arrival || next === 'arrival' ? '' : draft.pickup_address,
      dropoff_address: departure || next === 'departure' ? '' : draft.dropoff_address,
      pickup_location_url: arrival !== (next === 'arrival') ? '' : draft.pickup_location_url,
      airport_name: isAirportTrip ? draft.airport_name : '',
      airport_code: isAirportTrip ? draft.airport_code : null,
      flight: isAirportTrip ? draft.flight : '',
      end: next === 'daily' && !draft.trip_type ? draft.end : '',
      zone_days: draft.zone_id ? 1 : null,
      time: arrival !== (next === 'arrival') && wasAirportTrip ? '' : draft.time,
    });
  }

  function locate(key: 'pickup_location_url' | 'dropoff_address') {
    if (!navigator.geolocation) { setError('geolocation'); return; }
    setLocating(true);
    const request = ++locationRequest.current;
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (request !== locationRequest.current) return;
      change({ [key]: `https://maps.google.com/?q=${coords.latitude},${coords.longitude}` });
      setLocating(false);
    }, () => {
      if (request !== locationRequest.current) return;
      setError('geolocation');
      setLocating(false);
    }, { timeout: 10000 });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (choosingTrip) {
      if (draft.trip_type) setChoosingTrip(false);
      return;
    }
    if (!hotel && !data) return;
    const validated = validateDetails({
      ...draft, time: trip ? draft.time ?? '12:00' : draft.time, zone_days: zoneDays, type, currency, itemId: id, name: draft.name ?? contact.name, phone: draft.phone ?? contact.phone,
      passengers: draft.passengers === undefined ? 1 : draft.passengers,
      companions: companions.slice(0, Math.max(0, passengers - 1)),
      bags: draft.bags === undefined && car ? 0 : draft.bags, rooms: draft.rooms === undefined ? 1 : draft.rooms,
    });
    if (typeof validated === 'string') { setError(validated); return; }
    if (validated.zone_id && !zone) { setError('bad_zone'); return; }
    if (validated.extraIds.length !== selectedExtras.length) { setError('bad_extras'); return; }
    if (type === 'apartment' && data?.busy.some((range) => range.start < validated.end && range.end > validated.start)) {
      setError('dates_taken');
      return;
    }
    onSave({
      ...validated, key: initial?.key ?? crypto.randomUUID(),
      label: { ar: data?.item.name_ar ?? validated.hotel_name ?? '', en: data?.item.name_en ?? validated.hotel_name ?? '' },
      unit, extras: selectedExtras, zoneFee,
      unitPrices: data ? { price_egp: data.item.price_egp, price_usd: data.item.price_usd } : undefined,
      zoneRates: zone ? { fee_egp: zone.fee_egp, fee_usd: zone.fee_usd } : undefined,
      zoneLabel: zone ? { ar: zone.name_ar, en: zone.name_en } : undefined,
    });
  }

  const localizedCountry = Object.entries(countries).sort(([, a], [, b]) => a[locale].localeCompare(b[locale], locale));
  const query = countryQuery.trim().toLowerCase();
  const countryOptions = localizedCountry.filter(([code, name]) => code === draft.traveler_country || !query ||
    [code, name.ar, name.en].some((value) => value.toLowerCase().includes(query)));
  const money = (value: number) => fmt.number(value, { style: 'currency', currency });
  const locateButton = (key: 'pickup_location_url' | 'dropoff_address') =>
    <button type="button" className="self-start rounded-xl border border-gold text-gold-light disabled:opacity-50" style={spacing}
      disabled={locating} onClick={() => locate(key)}>{locating ? b('processing') : t('useLocation')}</button>;
  const title = data ? (locale === 'ar' ? data.item.name_ar : data.item.name_en) : t(type);

  return (
    <form id="booking-details" onSubmit={save} noValidate className="flex flex-col gap-5 rounded-2xl border border-line bg-navy-light" style={{ padding: '1rem' }}>
      <button type="button" onClick={onBack} className="self-start font-bold text-gold-light underline">{t('back')}</button>
      <h1 className="text-xl font-bold text-gold">{title}</h1>
      {car && <>
        <p className="text-sm text-gold-light">{b('driverIntro')}</p>
        <Link href="/cars" className="self-start text-gold-light underline">{t('changeCar')}</Link>
      </>}
      {choosingTrip ? <fieldset className="grid gap-3">
        <legend className="font-bold text-gold" style={{ marginBlockEnd: '0.75rem' }}>{t('tripType')}</legend>
        {tripTypes.map((kind) => <label key={kind} style={spacing}
          className={`grid cursor-pointer gap-1 rounded-xl border focus-within:ring-2 focus-within:ring-gold ${kind === draft.trip_type ? 'border-gold bg-navy' : 'border-line'}`}>
          <input type="radio" name="trip_type" value={kind} className="sr-only" checked={kind === draft.trip_type} onChange={() => selectTrip(kind)} />
          <strong>{t(kind)}</strong>
          <span className="text-sm text-muted">{kind === 'daily' ? b('rentalAllowance') : t(`${kind}Description`)}</span>
        </label>)}
      </fieldset> : !hotel && !data ? (
        error ? <>
          <p role="alert" className="text-gold-light">{errorText(error)}</p>
          <button type="button" className="self-start text-gold-light underline" onClick={() => { setError(''); setRetry(retry + 1); }}>{b('bookingRetry')}</button>
        </> :
          <p role="status" className="text-muted">{b('processing')}</p>
      ) : <>
        {car && daily && <p className="text-sm text-muted">{b('rentalAllowance')}</p>}
        {hotel && text('hotel_name', t('hotel_name'), 120)}
        {car && <button type="button" className="self-start text-gold-light underline" onClick={() => setChoosingTrip(true)}>
          {draft.trip_type && t(draft.trip_type)} · {t('changeTrip')}
        </button>}
        {(airport || arrival || departure) && <>
          <AirportSelect label={t(arrival ? 'airportPickup' : departure ? 'airportDropoff' : 'airport_name')}
            name={draft.airport_name ?? ''} choice={draft.airport_code}
            onChange={(airport_code, airport_name) => change({ airport_code, airport_name })} />
          {airport && <p className="text-sm text-muted">{t('airportFeeNote')}</p>}
          {text('flight', t('flight'), 20)}
        </>}
        {airport ? text('start', t('serviceDate'), 10, 'date') : <>
          <h2 className="font-bold">{single ? t(arrival ? 'arrivalDate' : departure ? 'flightDate' : 'serviceDate') : b('datesTitle')}</h2>
          <RangeCalendar busy={data?.busy ?? []} start={draft.start || null} end={single ? null : draft.end || null} single={single}
            onChange={(start, end) => change({
              start: start ?? '', end: end ?? '',
              zone_days: draft.zone_id && start && end ? Math.min(draft.zone_days ?? 1, Math.max(1, diffDays(start, end))) : draft.zone_days,
            })} />
          {!single && <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-muted">{b(car ? 'startCar' : 'startApt')}</dt><dd><bdi>{draft.start || '—'}</bdi></dd></div>
            <div><dt className="text-muted">{b(car ? 'endCar' : 'endApt')}</dt><dd><bdi>{draft.end || '—'}</bdi></dd></div>
          </dl>}
        </>}

        {trip && <TimeSelect label={t(airport ? 'serviceTime' : arrival ? 'arrivalTime' : 'pickupTime')} value={draft.time ?? ''} onChange={(time) => change({ time })} />}
        {hotel && <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('room_type')}>
            <select className={field} style={spacing} value={draft.room_type ?? ''} onChange={(event) => change({ room_type: event.target.value })}>
              <option value="">{t('select')}</option>
              {roomTypes.map((room) => <option key={room} value={room}>{t(room)}</option>)}
            </select>
          </Field>
          {count('rooms', t('rooms'), 1, roomLimit)}
          {count('passengers', t('guests'), 1, 20)}
        </div>}

        {car && <div className="grid gap-3">
          <p className="text-sm text-muted">{t(arrival ? 'dropoffHint' : 'pickupHint')}</p>
          {text(arrival ? 'dropoff_address' : 'pickup_address', t(arrival ? 'dropoff_address' : 'pickup_address'), 500)}
          {text('pickup_location_url', t(arrival ? 'dropoffLocation' : 'pickup_location_url'), 1000, 'url')}
          {locateButton('pickup_location_url')}
          {!arrival && !departure && <>
            {text('dropoff_address', t('dropoff_address'), 500)}
            {locateButton('dropoff_address')}
          </>}
        </div>}

        {trip && <>
          <div className="grid gap-3 sm:grid-cols-2">
            {(airport || arrival) && text('sign_name', t('sign_name'), 120)}
            {count('passengers', t('passengers'), 1, 20)}
            {count('bags', t('bags'), 0, 99)}
          </div>
          {car && <>
          <Field label={t('zone')}>
            <select className={field} style={spacing} value={draft.zone_id ?? ''} onChange={(event) => change({ zone_id: event.target.value, zone_days: event.target.value ? 1 : null })}>
              <option value="">{t('insideCairo')}</option>
              {draft.zone_id && !zone && <option value={draft.zone_id}>{t('err_bad_zone')}</option>}
              {data?.zones.map((entry) => <option value={entry.id} key={entry.id}>
                {locale === 'ar' ? entry.name_ar : entry.name_en} · {t('dailyZoneFee', { fee: money(zoneRateIn(entry, currency)) })}
              </option>)}
            </select>
          </Field>
          {zone && zoneDays !== null && <div className="grid gap-2">
            {daily && <div role="group" aria-label={t('zoneDays')} className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-bold">{t('zoneDays')}</span>
              <button type="button" aria-label={t('decreaseZoneDays')} disabled={zoneDays <= 1}
                className="h-11 w-11 rounded-xl border border-line text-gold-light disabled:opacity-50"
                onClick={() => change({ zone_days: zoneDays - 1 })}>−</button>
              <span className="min-w-6 text-center font-bold">{fmt.number(zoneDays)}</span>
              <button type="button" aria-label={t('increaseZoneDays')} disabled={zoneDays >= maxZoneDays}
                className="h-11 w-11 rounded-xl border border-line text-gold-light disabled:opacity-50"
                onClick={() => change({ zone_days: zoneDays + 1 })}>+</button>
            </div>}
            <p aria-live="polite" className="text-sm text-gold-light">
              {t('zoneFeeBreakdown', { fee: money(zoneFee), days: zoneDays, total: money(estimate.zoneFee / 100) })}
            </p>
          </div>}
          <p className="text-sm text-muted">{t('zoneNote')}</p>
          </>}
          {Array.from({ length: Math.min(20, passengers) - 1 }, (_, index) =>
            <Field key={index} label={t('companion', { n: index + 2 })}>
              <input className={field} style={spacing} maxLength={80} value={companions[index] ?? ''} onChange={(event) => {
                const names = Array.from({ length: Math.max(companions.length, index + 1) }, (_, i) => companions[i] ?? '');
                names[index] = event.target.value;
                change({ companions: names });
              }} />
            </Field>)}
        </>}

        {airport && <div className="grid gap-3">
          <Field label={t('searchCountry')}>
            <input type="search" className={field} style={spacing} value={countryQuery}
              onChange={(event) => setCountryQuery(event.target.value)} />
          </Field>
          <Field label={t('traveler_country')}>
            <select className={field} style={spacing} value={draft.traveler_country ?? ''}
              onChange={(event) => change({ traveler_country: event.target.value })}>
              <option value="">{t('select')}</option>
              {countryOptions.map(([code, name]) => <option value={code} key={code}>{name[locale]}</option>)}
            </select>
          </Field>
          <Field label={t('visa_status')}>
            <select className={field} style={spacing} value={draft.visa_status ?? ''}
              onChange={(event) => change({ visa_status: event.target.value })}>
              <option value="">{t('select')}</option>
              {visaStatuses.map((status) => <option value={status} key={status}>{t(status)}</option>)}
            </select>
          </Field>
          {notes('documents_notes', t('documents_notes'))}
          <p className="text-sm text-muted">{t('visaNote')}</p>
        </div>}

        {!!data?.extras.length && <fieldset className="grid gap-3">
          <legend className="font-bold" style={{ marginBlockEnd: '0.75rem' }}>{b('extrasTitle')}</legend>
          {data.extras.map((extra) => <label className="flex items-center gap-3" key={extra.id}>
            <input type="checkbox" checked={draft.extraIds?.includes(extra.id) ?? false} className="accent-gold"
              onChange={(event) => change({ extraIds: event.target.checked ? [...(draft.extraIds ?? []), extra.id] :
                (draft.extraIds ?? []).filter((selected) => selected !== extra.id) })} />
            <span>{locale === 'ar' ? extra.name_ar : extra.name_en} · {money(priceIn(extra, currency))}
              {extra.per_day && !airport && ` / ${b(car ? 'perDay' : 'perNight')}`}</span>
          </label>)}
        </fieldset>}
        {draft.extraIds?.some((extraId) => !data?.extras.some((extra) => extra.id === extraId)) &&
          <button type="button" className="self-start text-gold-light underline" onClick={() => change({ extraIds: selectedExtras.map((extra) => extra.id) })}>{t('removeUnavailableExtras')}</button>}
        <div className="grid gap-3 sm:grid-cols-2">
          {text('name', b('name'), 120)}
          {text('phone', b('phone'), 30, 'tel')}
        </div>
        {notes('notes', b('notes'))}
        {error && <p role="alert" className="text-gold-light">{error === 'geolocation' ? t('locationFailed') : errorText(error)}</p>}
      </>}
    </form>
  );
}
