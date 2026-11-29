import { NextResponse } from 'next/server';
import { getAuthUser } from '@/app/lib/auth-server';
import { serviceClient } from '@/app/lib/admin-server';
import { catalogTables, validateDetails } from '@/app/lib/booking-details';
import { allocateOrderDiscount, bookingSubtotal, discountProblem, toCents, type Discount } from '@/app/lib/pricing';
import { getUsdRate } from '@/app/lib/settings';
import { diffDays, todayISO } from '@/app/lib/dates';
import { amountDueNow, bookingIdPattern as UUID, isPaymentOption } from '@/app/lib/booking-payment';
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

const bookingErrors = new Set([
  'bad_dates', 'past_date', 'bad_contact', 'bad_flight', 'bad_time', 'bad_passengers',
  'bad_extras', 'discount_invalid', 'discount_inactive', 'discount_expired', 'discount_not_yours', 'discount_used_up',
]);
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const type = params.get('type');
  const id = params.get('id');
  if ((type !== 'car' && type !== 'apartment') || !id || !UUID.test(id)) return fail('bad_request');

  const db = serviceClient();
  const column = type === 'car' ? 'car_id' : 'apartment_id';
  const item = await db.from(type === 'car' ? 'cars' : 'apartments')
    .select('id').eq('id', id).eq('active', true).maybeSingle();
  if (item.error) return fail('booking_failed', 500);
  if (!item.data) return fail('not_found', 404);
  const ranges: { start_date: string; end_date: string }[] = [];
  const pageSize = 200;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await db.from('bookings').select('start_date,end_date').eq(column, id)
      .in('status', ['pending', 'paid', 'reserved', 'deposit_paid']).gt('end_date', todayISO())
      .order('start_date').order('id').range(from, from + pageSize - 1);
    if (error) return fail('booking_failed', 500);
    ranges.push(...data);
    if (data.length < pageSize) return NextResponse.json(ranges);
  }
}

const itemColumns = { car: 'car_id', apartment: 'apartment_id', airport: 'airport_service_id' } as const;
const priceColumns = 'id,name_ar,name_en,price_egp,price_usd,costs(cost_egp)';
const cost = (value: { cost_egp: number } | { cost_egp: number }[] | null) =>
  Number((Array.isArray(value) ? value[0] : value)?.cost_egp ?? 0);

export async function POST(req: Request) {
  const user = await getAuthUser();
  if (!user) return fail('unauthorized', 401);
  const userId = user.id;
  const body = await req.json().catch(() => null);
  const items: unknown[] = body?.items;
  if (!Array.isArray(items) || items.length < 1 || items.length > 20) return fail('bad_request');

  const parsed = items.map(validateDetails);
  const invalid = parsed.find((item) => typeof item === 'string');
  if (typeof invalid === 'string') return fail(invalid);
  const details = parsed.filter((item) => typeof item !== 'string');
  const currency = details[0].currency;
  if (details.some((item) => item.currency !== currency)) return fail('bad_currency');
  const priced = details.filter((item) => item.type !== 'hotel');
  if (!isPaymentOption(body.payment_option)) return fail('bad_payment_option');
  const option = priced.length ? body.payment_option : 'on_arrival';
  if (option !== 'on_arrival' && process.env.PAYMENT_MODE !== 'mock') return fail('payment_unavailable', 503);
  if (body.discount_code != null && (typeof body.discount_code !== 'string' || body.discount_code.length > 100)) {
    return fail('discount_invalid');
  }
  const code = priced.length ? (body.discount_code ?? '').trim().toUpperCase() : '';

  const admin = serviceClient();
  const orderId = crypto.randomUUID();
  const order = () => admin.from('bookings');
  let inserting = false;

  try {
    const rate = currency === 'USD' ? await getUsdRate() : 1;
    const zoneIds = [...new Set(priced.map((item) => item.zone_id).filter(Boolean))];
    const zones = new Map<string, number>();
    if (zoneIds.length) {
      const { data, error } = await admin.from('service_zones').select('id,fee_egp,fee_usd')
        .in('id', zoneIds).eq('active', true);
      if (error) throw error;
      for (const zone of data) zones.set(zone.id, Number(currency === 'USD' ? zone.fee_usd : zone.fee_egp));
      if (zones.size !== zoneIds.length) return fail('bad_zone');
    }

    let discount: (Discount & { id: string }) | null = null;
    if (code) {
      const { data, error } = await admin.from('discount_codes')
        .select('id,type,value,active,expires_at,max_uses,used_count,customer_id').eq('code', code).maybeSingle();
      if (error) throw error;
      const problem = discountProblem(data, userId);
      if (problem || !data) return fail(problem ?? 'discount_invalid');
      discount = { id: data.id, type: data.type, value: Number(data.value) };
    }

    const price = (record: { price_egp: number; price_usd: number }) =>
      Number(currency === 'USD' ? record.price_usd : record.price_egp);

    const prepared = await Promise.all(details.map(async (item) => {
      const hotel = item.type === 'hotel';
      const id = crypto.randomUUID();
      const days = diffDays(item.start, item.end);
      const catalogResponse = item.type === 'hotel' ? null : await admin.from(catalogTables[item.type]).select(priceColumns)
        .eq('id', item.itemId).eq('active', true).maybeSingle();
      if (catalogResponse?.error) throw catalogResponse.error;
      const catalog = catalogResponse?.data;
      if (!hotel && !catalog) throw new Error('not_found');

      const extrasResponse = item.extraIds.length ? await admin.from('extras')
        .select(`${priceColumns},per_day,applies_to`).in('id', item.extraIds).eq('active', true) : null;
      if (extrasResponse?.error) throw extrasResponse.error;
      const extras = (extrasResponse?.data ?? []).filter((extra) => !extra.applies_to || extra.applies_to === item.type);
      if (extras.length !== item.extraIds.length) throw new Error('bad_extras');

      const unit = catalog ? price(catalog) : 0;
      const sums = bookingSubtotal(unit, days, zones.get(item.zone_id) ?? 0, item.zone_days ?? 0,
        extras.map((extra) => ({ price: price(extra), perDay: extra.per_day })));
      const unitCost = cost(catalog?.costs ?? null);
      const extrasCost = extras.reduce((sum, extra) => sum + toCents(cost(extra.costs)) * (extra.per_day ? days : 1), 0);
      const trip = item.type === 'car' || item.type === 'airport';
      return {
        hotel, subtotal: sums.subtotal,
        booking: {
          id, order_id: orderId, user_id: userId, booking_type: item.type,
          car_id: item.type === 'car' ? item.itemId : null,
          apartment_id: item.type === 'apartment' ? item.itemId : null,
          airport_service_id: item.type === 'airport' ? item.itemId : null,
          item_name_ar: catalog?.name_ar ?? item.hotel_name, item_name_en: catalog?.name_en ?? item.hotel_name,
          hotel_name: item.hotel_name || null, room_type: item.room_type || null, rooms: item.rooms,
          start_date: item.start, end_date: item.end, passengers: item.passengers,
          trip_type: item.trip_type, airport_name: item.airport_name || null,
          flight_number: item.flight || null, service_time: item.time || null,
          customer_name: item.name, customer_phone: item.phone, notes: item.notes || null,
          currency, exchange_rate: rate, unit_price: unit, extras_total: sums.extrasTotal / 100,
          status: hotel ? 'requested' : 'pending', payment_option: hotel ? 'on_arrival' : option, amount_paid: 0,
          zone_id: item.zone_id || null, zone_days: item.zone_days, zone_fee: sums.zoneFee / 100,
          pickup_address: item.pickup_address || null, pickup_location_url: item.pickup_location_url || null,
          dropoff_address: item.dropoff_address || null, sign_name: item.sign_name || null,
          bags: trip ? item.bags ?? 0 : 0, child_seat: item.child_seat, companions: item.companions,
          traveler_country: item.traveler_country || null, visa_status: item.visa_status || null,
          documents_notes: item.documents_notes || null,
        },
        extras: extras.map((extra) => ({
          booking_id: id, extra_id: extra.id, name_ar: extra.name_ar, name_en: extra.name_en, unit_price: price(extra),
        })),
        finance: hotel ? [] : [{
          booking_id: id, unit_cost_egp: unitCost, extras_cost_egp: extrasCost / 100,
          total_cost_egp: (toCents(unitCost) * days + extrasCost) / 100,
        }],
      };
    }));

    const discounts = allocateOrderDiscount(prepared.filter((entry) => !entry.hotel).map((entry) => entry.subtotal), discount, currency, rate);
    let pricedIndex = 0;
    let totalCents = 0;
    const rows = prepared.map(({ hotel, booking, subtotal }) => {
      const discountCents = hotel ? 0 : discounts[pricedIndex++];
      totalCents += subtotal - discountCents;
      return { ...booking, discount_code_id: hotel ? null : discount?.id ?? null,
        discount_amount: discountCents / 100, total: (subtotal - discountCents) / 100 };
    });

    inserting = true;
    const { error: insertError } = await order().insert(rows);
    if (insertError) throw insertError;

    // Pending rows hold the dates while checking bookings outside the original exclusion constraint.
    await Promise.all(priced.map(async (item) => {
      if (item.type !== 'car' && item.type !== 'apartment') return;
      const { data, error } = await order().select('id').eq(itemColumns[item.type], item.itemId)
        .in('status', ['reserved', 'deposit_paid']).lt('start_date', item.end).gt('end_date', item.start)
        .limit(1).maybeSingle();
      if (error) throw error;
      if (data) throw new Error('dates_taken');
    }));

    const extras = prepared.flatMap((entry) => entry.extras);
    if (extras.length) {
      const { error } = await admin.from('booking_extras').insert(extras);
      if (error) throw error;
    }
    const finance = prepared.flatMap((entry) => entry.finance);
    if (finance.length) {
      const { error } = await admin.from('booking_finance').upsert(finance, { onConflict: 'booking_id', ignoreDuplicates: true });
      if (error) throw error;
    }
    if (option === 'on_arrival' && priced.length) {
      const { data, error } = await order().update({ status: 'reserved' })
        .eq('order_id', orderId).eq('user_id', userId).eq('status', 'pending').select('id');
      if (error || data.length !== priced.length) throw error ?? new Error('Incomplete order');
    }

    const total = totalCents / 100;
    return NextResponse.json({ order_id: orderId, total, currency, amount_due_now: amountDueNow(total, option) });
  } catch (error) {
    if (inserting) {
      const remove = () => order().delete().eq('order_id', orderId).eq('user_id', userId);
      let result = await remove();
      if (result.error) result = await remove();
      if (result.error) {
        console.error('Order cleanup failed', orderId, result.error);
        return fail('booking_failed', 500);
      }
    }
    const dbError = error as { code?: string; message?: string };
    if (dbError.code === '23P01' || dbError.message === 'dates_taken') return fail('dates_taken', 409);
    if (dbError.message === 'not_found') return fail('not_found', 404);
    if (dbError.message && bookingErrors.has(dbError.message)) return fail(dbError.message);
    console.error('Order creation failed', orderId, error);
    return fail('booking_failed', 500);
  }
}
