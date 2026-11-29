import { NextResponse } from 'next/server';
import { getAuthUser } from '@/app/lib/auth-server';
import { serviceClient } from '@/app/lib/admin-server';
import type { Currency } from '@/app/lib/pricing';
import { addDays, diffDays, isISO, todayISO } from '@/app/lib/dates';
import { amountDueNow, bookingIdPattern as UUID, isPaymentOption } from '@/app/lib/booking-payment';
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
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

export async function POST(req: Request) {
  const user = await getAuthUser();
  if (!user) return fail('unauthorized', 401);
  const userId = user.id;

  let body: Record<string, unknown>;
  try {
    const value: unknown = await req.json();
    if (!value || typeof value !== 'object' || Array.isArray(value)) return fail('bad_request');
    body = value as Record<string, unknown>;
  } catch {
    return fail('bad_request');
  }

  const type: 'car' | 'apartment' | 'airport' | null =
    body.type === 'car' || body.type === 'apartment' || body.type === 'airport' ? body.type : null;
  const currency: Currency | null =
    body.currency === 'EGP' || body.currency === 'USD' ? body.currency : null;

  if (!type || !currency || typeof body.itemId !== 'string' || !UUID.test(body.itemId))
    return fail('bad_request');
  if (!isISO(body.start)) return fail('bad_dates');

  const paymentOption = body.payment_option === undefined ? 'full' : body.payment_option;
  if (!isPaymentOption(paymentOption)) return fail('bad_payment_option');
  if (paymentOption !== 'on_arrival' && process.env.PAYMENT_MODE !== 'mock') return fail('payment_unavailable', 503);

  const name = String(body.name ?? '').trim().slice(0, 120);
  const phone = String(body.phone ?? '').trim().slice(0, 30);
  const notes = String(body.notes ?? '').trim().slice(0, 500);
  if (name.length < 2 || phone.replace(/\D/g, '').length < 8) return fail('bad_contact');

  const isAirport = type === 'airport';
  let endDate: string;
  let days: number;
  let flight: string | null = null;
  let time: string | null = null;
  let passengers: number | null = null;

  if (isAirport) {
    // خدمة المطار: يوم واحد، والتاريخ هو يوم الخدمة
    endDate = addDays(body.start, 1);
    days = 1;

    flight = String(body.flight ?? '').trim().slice(0, 20);
    time = String(body.time ?? '').trim();
    passengers = Number(body.passengers);

    if (flight.length < 2) return fail('bad_flight');
    if (!TIME.test(time)) return fail('bad_time');
    if (!Number.isInteger(passengers) || passengers < 1 || passengers > 20) return fail('bad_passengers');
  } else {
    if (!isISO(body.end)) return fail('bad_dates');
    endDate = body.end;
    days = diffDays(body.start, body.end);
    if (days < 1 || days > 90) return fail('bad_dates');
  }

  if (body.start < todayISO()) return fail('past_date');

  const rawExtras = body.extraIds ?? [];
  if (!Array.isArray(rawExtras) || rawExtras.length > 50 ||
      !rawExtras.every((id): id is string => typeof id === 'string' && UUID.test(id))) return fail('bad_extras');
  const extraIds = Array.from(new Set(rawExtras.map((id) => id.toLowerCase())));
  const admin = serviceClient();
  const { data: booking, error: bookingError } = await admin.rpc('create_booking', {
    p_user_id: userId,
    p_type: type,
    p_item_id: body.itemId,
    p_currency: currency,
    p_start: body.start,
    p_end: endDate,
    p_name: name,
    p_phone: phone,
    p_notes: notes,
    p_flight: flight,
    p_time: time,
    p_passengers: passengers,
    p_extras: extraIds,
    p_code: String(body.code ?? ''),
  }).single<{ booking_id: string; total: number; item_name: string; paid: boolean }>();

  if (bookingError || !booking) {
    if (bookingError?.code === '23P01') return fail('dates_taken', 409);
    if (bookingError?.message === 'not_found') return fail('not_found', 404);
    if (bookingError?.code === 'P0001' && bookingErrors.has(bookingError.message)) return fail(bookingError.message);
    console.error('Booking transaction failed', bookingError?.code, bookingError?.message);
    return fail('booking_failed', 500);
  }

  const bookingId = booking.booking_id;
  async function discardBooking(code: string, status: number) {
    const { error } = await admin.from('bookings').delete().eq('id', bookingId).eq('user_id', userId);
    if (error) {
      console.error('Provisional booking cleanup failed', bookingId, error.code);
      return fail('booking_failed', 500);
    }
    return fail(code, status);
  }

  // The existing RPC holds the dates while pending. Check these two statuses
  // before releasing that hold, including on schemas with the older constraint.
  if (!isAirport) {
    const { data: overlap, error } = await admin.from('bookings').select('id')
      .eq(type === 'car' ? 'car_id' : 'apartment_id', body.itemId).neq('id', bookingId)
      .in('status', ['deposit_paid', 'reserved']).lt('start_date', endDate).gt('end_date', body.start)
      .limit(1).maybeSingle();
    if (error) return discardBooking('booking_failed', 500);
    if (overlap) return discardBooking('dates_taken', 409);
  }

  const status = paymentOption === 'on_arrival' ? 'reserved' : 'pending';
  const { data: saved, error: updateError } = await admin.from('bookings')
    .update({ payment_option: paymentOption, status, amount_paid: 0 }).eq('id', bookingId)
    .eq('user_id', userId).eq('status', booking.paid ? 'paid' : 'pending').select('id').maybeSingle();
  if (updateError || !saved) return discardBooking('booking_failed', 500);

  const total = Number(booking.total);
  return NextResponse.json({ bookingId, total, currency, status, amount_due_now: amountDueNow(total, paymentOption) });
}