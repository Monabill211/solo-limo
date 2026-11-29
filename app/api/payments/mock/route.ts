import { NextResponse } from 'next/server';
import { getAuthUser } from '@/app/lib/auth-server';
import { bookingIdPattern } from '@/app/lib/booking-payment';
import { settleBooking } from '@/app/lib/settle-booking';
import { serviceClient } from '@/app/lib/supabase/service';

export async function POST(request: Request) {
  if (process.env.PAYMENT_MODE !== 'mock') return new NextResponse(null, { status: 404 });
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Object.keys(body).length !== 1 ||
      !('booking_id' in body) || typeof body.booking_id !== 'string' || !bookingIdPattern.test(body.booking_id)) {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }
  const result = await settleBooking(serviceClient(), body.booking_id.toLowerCase(), 'mock', user.id);
  return NextResponse.json(result.error ? { error: result.error } : { ok: true }, { status: result.status });
}
