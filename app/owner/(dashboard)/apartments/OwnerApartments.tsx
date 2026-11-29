'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import ApartmentForm, { type OwnerApartmentRow } from '@/app/components/admin/ApartmentForm';
import { button, buttonSpacing, DataError, DataTable, money, primaryButton } from '@/app/components/owners/OwnerData';
import { catalogError } from '@/app/lib/supabase/admin-catalog';
import { createClient } from '@/app/lib/supabase/client';

export default function OwnerApartments({ ownerId, apartments }: { ownerId: string; apartments: OwnerApartmentRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<OwnerApartmentRow | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const updating = useRef(false);

  function refresh() {
    startTransition(() => router.refresh());
  }

  async function toggle(apartment: OwnerApartmentRow) {
    if (updating.current || refreshing) return;
    updating.current = true;
    setSaving(true);
    setError('');
    try {
      const { error } = await createClient().from('apartments').update({ active: !apartment.active })
        .eq('id', apartment.id).eq('owner_id', ownerId).select('id').single();
      if (error) throw error;
      refresh();
    } catch (error) {
      setError('تعذّر تغيير حالة الشقة. ' + catalogError(error));
    } finally {
      updating.current = false;
      setSaving(false);
    }
  }

  const disabled = saving || refreshing;
  return (
    <>
      <button type="button" className={primaryButton} style={buttonSpacing} disabled={disabled} onClick={() => setEditing(null)}>
        إضافة شقة
      </button>
      {error && <DataError message={error} />}
      <DataTable
        headings={['الشقة', 'سعرك في الليلة', 'الحالة', 'الإجراءات']}
        empty="لا توجد شقق."
        rows={apartments.map((row) => ({
          key: row.id,
          cells: [
            row.name_ar, row.owner_price_egp == null ? '—' : money(row.owner_price_egp), row.active ? 'ظاهرة' : 'مخفية',
            <div key="actions" className="flex flex-wrap gap-2">
              <button type="button" className={button} style={buttonSpacing} disabled={disabled} onClick={() => setEditing(row)}>تعديل</button>
              <button type="button" className={button} style={buttonSpacing} disabled={disabled} onClick={() => toggle(row)}>{row.active ? 'إخفاء' : 'إظهار'}</button>
            </div>,
          ],
        }))}
      />
      {editing !== undefined && (
        <ApartmentForm ownerId={ownerId} initial={editing} onClose={() => setEditing(undefined)} onSaved={() => {
          setEditing(undefined);
          refresh();
        }} />
      )}
    </>
  );
}
