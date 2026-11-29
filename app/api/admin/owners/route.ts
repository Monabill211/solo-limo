import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { isAdminRequest, serviceClient } from '@/app/lib/admin-server';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const ok = () => NextResponse.json({ ok: true });
const clean = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const validAmount = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail('الدخول للمدير فقط.', 403);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return fail('بيانات الطلب غير صالحة.');

  const { action } = body;
  if (!['create', 'edit', 'reset', 'payout'].includes(action)) return fail('العملية غير معروفة.');

  const db = serviceClient();
  const ownerId = clean(body.ownerId);
  if (action !== 'create') {
    if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(ownerId)) return fail('معرّف المالك غير صالح.');
    const { data, error } = await db.from('profiles').select('id').eq('id', ownerId).eq('role', 'owner').maybeSingle();
    if (error) return fail('تعذّر التحقق من حساب المالك. ' + error.message, 500);
    if (!data) return fail('حساب المالك غير موجود.', 404);
  }

  if (action === 'reset') {
    const password = randomBytes(12).toString('base64url') + 'aA1!';
    const { error } = await db.auth.admin.updateUserById(ownerId, { password });
    return error ? fail('تعذّر تغيير كلمة المرور. ' + error.message) : NextResponse.json({ password });
  }

  if (action === 'payout') {
    const { amount } = body;
    const date = clean(body.date);
    const paidAt = new Date(date + 'T00:00:00Z');
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return fail('أدخل مبلغًا أكبر من صفر.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(paidAt.getTime()) || paidAt.toISOString().slice(0, 10) !== date) {
      return fail('أدخل تاريخ دفع صالحًا.');
    }
    const { error } = await db.from('owner_payouts').insert({
      owner_id: ownerId, amount_egp: amount, paid_at: paidAt.toISOString(), note: clean(body.note) || null,
    });
    return error ? fail('تعذّر تسجيل الدفعة. ' + error.message) : ok();
  }

  const full_name = clean(body.name);
  const phone = clean(body.phone);
  if (!full_name || !phone) return fail('أدخل اسم المالك ورقم الهاتف.');
  const { commissionType, commissionPercent, commissionFixedEgp, commissionFixedUsd } = body;
  if (commissionType !== 'percent' && commissionType !== 'fixed') return fail('اختر نوع العمولة.');
  if (commissionType === 'percent' && !validAmount(commissionPercent, 100)) {
    return fail('أدخل نسبة عمولة بين صفر و١٠٠.');
  }
  if (commissionType === 'fixed' &&
      (!validAmount(commissionFixedEgp, 9999999999.99) || !validAmount(commissionFixedUsd, 9999999999.99))) {
    return fail('أدخل مبلغ عمولة صالحًا بالجنيه وبالدولار.');
  }
  const commission = {
    commission_type: commissionType,
    commission_percent: commissionType === 'percent' ? commissionPercent : 0,
    commission_fixed_egp: commissionType === 'fixed' ? commissionFixedEgp : 0,
    commission_fixed_usd: commissionType === 'fixed' ? commissionFixedUsd : 0,
    notes: clean(body.notes) || null,
  };

  if (action === 'edit') {
    const { error } = await db.from('profiles').update({ full_name, phone }).eq('id', ownerId).eq('role', 'owner').select('id').single();
    if (error) return fail('تعذّر حفظ بيانات المالك. ' + error.message);
    const settings = await db.from('owner_settings').upsert({ owner_id: ownerId, ...commission });
    return settings.error
      ? fail('تم حفظ الاسم والهاتف. تعذّر حفظ العمولة والملاحظات. ' + settings.error.message)
      : ok();
  }

  const email = clean(body.email);
  const password = body.password;
  if (!email || typeof password !== 'string' || password.length < 8) {
    return fail('أدخل بريدًا إلكترونيًا وكلمة مرور من ٨ أحرف على الأقل.');
  }
  const auth = await db.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name, phone },
  });
  if (auth.error || !auth.data.user) return fail('تعذّر إنشاء الحساب. ' + (auth.error?.message ?? ''));

  const id = auth.data.user.id;
  const profile = await db.from('profiles').update({ role: 'owner', full_name, phone }).eq('id', id).select('id').single();
  if (profile.error) return rollback(profile.error.message);
  const settings = await db.from('owner_settings').insert({ owner_id: id, ...commission });
  if (settings.error) return rollback(settings.error.message);
  return NextResponse.json({ ok: true }, { status: 201 });

  async function rollback(reason: string) {
    const settingsCleanup = await db.from('owner_settings').delete().eq('owner_id', id);
    const cleanup = await db.auth.admin.deleteUser(id);
    const cleanupError = cleanup.error?.message ?? settingsCleanup.error?.message;
    return fail('تعذّر إعداد حساب المالك. ' + reason +
      (cleanupError ? ' تعذّر أيضًا تنظيف الحساب غير المكتمل. ' + cleanupError : ''), 500);
  }
}
