'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition, type ComponentPropsWithoutRef } from 'react';
import {
  button, buttonSpacing, DataError, input, money, type OwnerBalance, primaryButton, todayInCairo,
} from '@/app/components/owners/OwnerData';
import type { OwnerCommission } from './commission';
import { catalogError } from '@/app/lib/supabase/admin-catalog';

type Props =
  | { action: 'create'; owner?: never; notes?: never; commission?: never }
  | { action: 'edit' | 'reset' | 'payout'; owner: OwnerBalance; notes?: string | null; commission?: OwnerCommission | null };

const labels = {
  create: 'إضافة مالك',
  edit: 'تعديل بيانات المالك',
  reset: 'إعادة تعيين كلمة المرور',
  payout: 'تسجيل دفعة',
};

function Field({ label, ...props }: { label: string } & ComponentPropsWithoutRef<'input'>) {
  return (
    <label className="flex flex-col gap-2">
      {label}
      <input {...props} className={input} style={buttonSpacing} />
    </label>
  );
}

export default function OwnerAction({ action, owner, notes, commission }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const saving = useRef(false);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [date, setDate] = useState('');
  const [commissionType, setCommissionType] = useState(commission?.commission_type ?? 'percent');

  function open() {
    setError('');
    setPassword('');
    setDate(todayInCairo());
    setCommissionType(commission?.commission_type ?? 'percent');
    dialog.current?.querySelector('form')?.reset();
    dialog.current?.showModal();
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    saving.current = true;
    setBusy(true);

    try {
      const response = await fetch('/api/admin/owners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values, action, ownerId: owner?.owner_id,
          commissionPercent: Number(values.commissionPercent),
          commissionFixedEgp: Number(values.commissionFixedEgp),
          commissionFixedUsd: Number(values.commissionFixedUsd),
          amount: Number(values.amount),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'تعذّر حفظ الطلب.');
      if (action === 'reset') setPassword(data.password);
      else {
        startTransition(() => router.refresh());
        dialog.current?.close();
      }
    } catch (error) {
      setError(catalogError(error));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={open} className={action === 'create' || action === 'payout' ? primaryButton : button}
        style={buttonSpacing} disabled={refreshing}>{labels[action]}</button>
      <dialog ref={dialog} aria-label={labels[action]} dir="rtl"
        onCancel={(event) => { if (saving.current) event.preventDefault(); }}
        onClose={() => setPassword('')}
        className="fixed inset-0 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-navy-light text-white backdrop:bg-black/70"
        style={{ margin: 'auto', padding: '1.25rem' }}>
        <form onSubmit={save} className="flex flex-col gap-4">
          <h2 className="text-xl font-extrabold text-gold">{labels[action]}</h2>
          <fieldset disabled={busy || !!password} className="flex flex-col gap-3">
            {(action === 'create' || action === 'edit') && (
              <>
                <Field label="الاسم" name="name" defaultValue={owner?.full_name ?? ''} required />
                <Field label="الهاتف" name="phone" type="tel" dir="ltr" defaultValue={owner?.phone ?? ''} required />
                {action === 'create' && (
                  <>
                    <Field label="البريد الإلكتروني" name="email" type="email" dir="ltr" autoComplete="off" required />
                    <Field label="كلمة المرور" name="password" type="password" dir="ltr" autoComplete="new-password" required minLength={8} />
                  </>
                )}
                <label className="flex flex-col gap-2">نوع العمولة
                  <select name="commissionType" value={commissionType} className={input} style={buttonSpacing}
                    onChange={(event) => setCommissionType(event.target.value === 'fixed' ? 'fixed' : 'percent')}>
                    <option value="percent">نسبة</option>
                    <option value="fixed">مبلغ ثابت</option>
                  </select>
                </label>
                {commissionType === 'percent' ? (
                  <Field key="percent" label="العمولة (%)" name="commissionPercent" type="number"
                    min="0" max="100" step="0.01" defaultValue={commission?.commission_percent ?? undefined} required />
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="العمولة لليلة بالجنيه" name="commissionFixedEgp" type="number"
                      min="0" step="0.01" defaultValue={commission?.commission_fixed_egp ?? undefined} required />
                    <Field label="العمولة لليلة بالدولار" name="commissionFixedUsd" type="number"
                      min="0" step="0.01" defaultValue={commission?.commission_fixed_usd ?? undefined} required />
                  </div>
                )}
                {action === 'edit' && (
                  <label className="flex flex-col gap-2">ملاحظات المالك
                    <textarea name="notes" defaultValue={notes ?? ''} rows={3} className={input} style={buttonSpacing} />
                  </label>
                )}
              </>
            )}
            {action === 'payout' && (
              <>
                <p className="text-muted">الرصيد المتبقي {money(owner.remaining_egp)}</p>
                <Field label="المبلغ بالجنيه" name="amount" type="number" min="0.01" step="0.01" defaultValue={owner.remaining_egp} required />
                <Field label="تاريخ الدفع" name="date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
                <Field label="ملاحظة الدفعة" name="note" />
              </>
            )}
            {action === 'reset' && !password && <p>سيتم إنشاء كلمة مرور جديدة لحساب {owner.full_name || 'المالك'}.</p>}
          </fieldset>
          {password && <Field label="كلمة المرور الجديدة" dir="ltr" value={password} readOnly onFocus={(event) => event.currentTarget.select()} />}
          {error && <DataError message={error} />}
          <div className="flex flex-wrap gap-2">
            {!password && <button type="submit" className={primaryButton} style={buttonSpacing} disabled={busy}>{busy ? 'جاري الحفظ…' : 'تأكيد'}</button>}
            <button type="button" onClick={() => dialog.current?.close()} className={button} style={buttonSpacing} disabled={busy}>{password ? 'إغلاق' : 'إلغاء'}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
