'use client';

import { useState } from 'react';
import { buttonSpacing, DataError, input, primaryButton } from '@/app/components/owners/OwnerData';
import { catalogError } from '@/app/lib/supabase/admin-catalog';
import { createClient } from '@/app/lib/supabase/client';

export default function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const password = String(values.get('password'));
    setSaved(false);
    setError('');
    if (password !== values.get('confirmation')) return setError('كلمتا المرور غير متطابقتين.');

    setBusy(true);
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      form.reset();
      setSaved(true);
    } catch (error) {
      setError('تعذّر تغيير كلمة المرور. ' + catalogError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold text-gold">تغيير كلمة المرور</h1>
      <form onSubmit={changePassword} className="flex max-w-md flex-col gap-4 rounded-2xl border border-line bg-navy-light" style={{ padding: '1rem' }}>
        <fieldset disabled={busy} className="flex flex-col gap-4">
          <label className="flex flex-col gap-2">
            كلمة المرور الجديدة
            <input name="password" type="password" dir="ltr" required minLength={8} autoComplete="new-password" className={input} style={buttonSpacing} />
          </label>
          <label className="flex flex-col gap-2">
            تأكيد كلمة المرور
            <input name="confirmation" type="password" dir="ltr" required minLength={8} autoComplete="new-password" className={input} style={buttonSpacing} />
          </label>
          <button type="submit" className={primaryButton} style={buttonSpacing}>{busy ? 'جاري الحفظ…' : 'حفظ كلمة المرور'}</button>
        </fieldset>
        {error && <DataError message={error} />}
        {saved && <p role="status" className="text-gold-light">تم تغيير كلمة المرور.</p>}
      </form>
    </div>
  );
}
