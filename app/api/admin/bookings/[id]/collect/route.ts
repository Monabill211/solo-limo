import { NextResponse } from 'next/server';
import { isAdminRequest, serviceClient } from '@/app/lib/admin-server';
import { bookingIdPattern } from '@/app/lib/booking-payment';
import { settleBooking } from '@/app/lib/settle-booking';

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const { id } = await params;
  if (!bookingIdPattern.test(id)) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const result = await settleBooking(serviceClient(), id.toLowerCase(), 'cash');
  return NextResponse.json(result.error ? { error: result.error } : { ok: true }, { status: result.status });
}
