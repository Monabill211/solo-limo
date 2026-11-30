import { NextResponse } from 'next/server';
import { getAuthUser } from '@/app/lib/auth-server';
import { bookingIdPattern, isPaymentOption, orderPaymentAmounts } from '@/app/lib/booking-payment';
import { settleBooking } from '@/app/lib/settle-booking';
import { serviceClient } from '@/app/lib/supabase/service';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  if (process.env.PAYMENT_MODE !== 'mock') return new NextResponse(null, { status: 404 });
  const user = await getAuthUser();
  if (!user) return fail('unauthorized', 401);

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Object.keys(body).length !== 1 ||
      !('order_id' in body) || typeof body.order_id !== 'string' || !bookingIdPattern.test(body.order_id)) {
    return fail('bad_request', 400);
  }

  const id = body.order_id;
  const db = serviceClient();
  const { data, error } = await db.from('bookings')
    .select('id,total,payment_option,status,payments(provider)')
    .eq('source', 'website').neq('booking_type', 'hotel')
    .eq('user_id', user.id).or(`order_id.eq.${id},and(id.eq.${id},order_id.is.null)`);
  if (error) return fail('payment_failed', 500);
  if (!data.length) return fail('not_found', 404);

  const payable = orderPaymentAmounts(data.flatMap((item) =>
    isPaymentOption(item.payment_option) && item.payment_option !== 'on_arrival' &&
    !item.payments.some((payment) => payment.provider === 'paymob')
      ? [{ ...item, payment_option: item.payment_option }] : []));
  if (!payable.length || payable.some((item) => item.status === 'cancelled') ||
      data.some((item) => item.status === 'pending' && !payable.some(({ id }) => id === item.id))) {
    return fail('payment_conflict', 409);
  }

  // Settlements use a unique provider transaction ID per item, so a retry
  // can finish an interrupted order without charging completed items again.
  for (const item of payable) {
    if (item.status !== 'pending') continue;
    const result = await settleBooking(db, item.id, 'mock', user.id, item.amount);
    if (result.error) return fail(result.error, result.status);
  }
  return NextResponse.json({ ok: true });
}
