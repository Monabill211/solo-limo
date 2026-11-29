import { AdminZones as t } from '@/messages/ar.json';
import { NextResponse } from 'next/server';
import { isAdminRequest, serviceClient } from '@/app/lib/admin-server';
import { bookingIdPattern } from '@/app/lib/booking-payment';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET() {
  if (!(await isAdminRequest())) return fail(t.forbidden, 403);
  const { data, error } = await serviceClient().from('service_zones').select('*').order('sort_order').order('id');
  return error ? fail(error.message, 500) : NextResponse.json(data);
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail(t.forbidden, 403);
  const body = await request.json().catch(() => null);
  const id = body?.id;
  const action = body?.action;
  if (id != null && (typeof id !== 'string' || !bookingIdPattern.test(id))) return fail(t.invalidId);

  const db = serviceClient().from('service_zones');
  if (action === 'delete' && id) {
    const { error } = await db.delete().eq('id', id).select('id').single();
    return error ? fail(error.message) : NextResponse.json({ ok: true });
  }
  if (action === 'toggle' && id && typeof body.active === 'boolean') {
    const { error } = await db.update({ active: body.active }).eq('id', id).select('id').single();
    return error ? fail(error.message) : NextResponse.json({ ok: true });
  }
  if (action !== 'save') return fail(t.invalidAction);

  const name_ar = typeof body.name_ar === 'string' ? body.name_ar.trim() : '';
  const name_en = typeof body.name_en === 'string' ? body.name_en.trim() : '';
  const { fee_egp, fee_usd, sort_order, active } = body;
  if (!name_ar || !name_en || name_ar.length > 120 || name_en.length > 120 ||
      ![fee_egp, fee_usd].every((value) => typeof value === 'number' && Number.isFinite(value) && value >= 0) ||
      !Number.isInteger(sort_order) || sort_order < 0 || typeof active !== 'boolean') {
    return fail(t.invalidForm);
  }
  const zone = { name_ar, name_en, fee_egp, fee_usd, sort_order, active };
  const { error } = await (id ? db.update(zone).eq('id', id) : db.insert(zone)).select('id').single();
  return error ? fail(error.message) : NextResponse.json({ ok: true });
}
