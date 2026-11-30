import { NextResponse } from 'next/server';
import { getAuthUser } from '@/app/lib/auth-server';
import { serviceClient } from '@/app/lib/admin-server';
import { evaluateDiscount, loadDiscount } from '@/app/lib/order-discounts';
import { parseOrder, priceOrder } from '@/app/lib/order-pricing';

export async function POST(req: Request) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (!code || code.length > 100) return NextResponse.json({ error: 'discount_invalid' }, { status: 400 });
  const details = parseOrder(body?.items);
  if (typeof details === 'string') return NextResponse.json({ error: details }, { status: 400 });

  try {
    const db = serviceClient();
    const discount = await loadDiscount(db, code);
    if (!discount) return NextResponse.json({ error: 'discount_invalid' }, { status: 400 });
    const { lines, currency, rate } = await priceOrder(db, details);
    const result = evaluateDiscount(discount, user.id, lines, currency, rate);
    if ('error' in result) return NextResponse.json(result, { status: 400 });
    return NextResponse.json({ ok: true, code, lines: result.lines });
  } catch (error) {
    const message = (error as { message?: string }).message;
    if (message === 'not_found') return NextResponse.json({ error: message }, { status: 404 });
    if (message === 'bad_zone' || message === 'bad_extras') return NextResponse.json({ error: message }, { status: 400 });
    return NextResponse.json({ error: 'booking_failed' }, { status: 503 });
  }
}
