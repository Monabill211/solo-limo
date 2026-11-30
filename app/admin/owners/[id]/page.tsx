import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  balanceColumns, bookingColumns, BookingTable, DataError, DataTable, money, PayoutTable, payoutColumns,
} from '@/app/components/owners/OwnerData';
import { requireAdmin } from '@/app/lib/admin-server';
import { createAuthClient } from '@/app/lib/auth-server';
import { readAllRows } from '@/app/lib/owner-rows';
import { readWebsiteOwnerEarnings } from '@/app/lib/website-owner-earnings';
import OwnerAction from '../OwnerAction';
import { commissionColumns, formatCommission } from '../commission';

export default async function OwnerDetails({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id)) notFound();
  const db = await createAuthClient({ writable: false });
  const { data: owner, error } = await db.from('owner_balances').select(balanceColumns).eq('owner_id', id).maybeSingle();
  if (error) return <DataError message={'تعذّر تحميل بيانات المالك. ' + error.message} />;
  if (!owner) notFound();

  const [settings, apartments, bookings, payouts, earnings] = await Promise.all([
    db.from('owner_settings').select(`notes,${commissionColumns}`).eq('owner_id', id).maybeSingle(),
    readAllRows((from, to) => db.from('apartments').select('id,name_ar,active,owner_price_egp,price_egp')
      .eq('owner_id', id).order('name_ar').order('id').range(from, to)),
    readAllRows((from, to) => db.from('bookings').select(`${bookingColumns},total,currency,commission_egp`)
      .eq('source', 'website').eq('owner_id', id).order('start_date', { ascending: false }).order('created_at', { ascending: false })
      .order('id').range(from, to)),
    readAllRows((from, to) => db.from('owner_payouts').select(payoutColumns)
      .eq('owner_id', id).order('paid_at', { ascending: false }).order('id').range(from, to)),
    readWebsiteOwnerEarnings(id),
  ]);
  const balance = { ...owner, earned_egp: earnings.earned(id), remaining_egp: earnings.remaining(id, owner.paid_egp) };

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/owners" className="w-fit text-gold-light hover:underline">الرجوع إلى الملاك</Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-extrabold text-gold">{owner.full_name || 'بيانات المالك'}</h1>
        <p className="text-muted">الهاتف <bdi>{owner.phone || '—'}</bdi> · العمولة {formatCommission(settings.data)}</p>
        <p className="text-muted">الرصيد المتبقي <strong className="text-gold-light">{earnings.error ? '—' : money(balance.remaining_egp)}</strong></p>
        {earnings.error && <DataError message={'تعذّر تحميل أرباح الموقع. ' + earnings.error.message} />}
        {settings.error ? <DataError message={'تعذّر تحميل إعدادات المالك. ' + settings.error.message} />
          : settings.data?.notes && <p className="whitespace-pre-wrap text-muted">{settings.data.notes}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {!settings.error && <OwnerAction action="edit" owner={balance} notes={settings.data?.notes} commission={settings.data} />}
        <OwnerAction action="reset" owner={balance} />
        {!earnings.error && <OwnerAction action="payout" owner={balance} />}
      </div>
      <h2 className="text-lg font-bold">الشقق</h2>
      {apartments.error ? <DataError message={'تعذّر تحميل الشقق. ' + apartments.error.message} /> :
        <DataTable headings={['الشقة', 'الحالة', 'سعر المالك', 'سعر الموقع']} empty="لا توجد شقق."
          rows={(apartments.data ?? []).map((row) => ({
            key: row.id, cells: [row.name_ar, row.active ? 'ظاهرة' : 'مخفية', row.owner_price_egp == null ? '—' : money(row.owner_price_egp), money(row.price_egp)],
          }))}
        />}
      <h2 className="text-lg font-bold">الحجوزات</h2>
      {bookings.error ? <DataError message={'تعذّر تحميل الحجوزات. ' + bookings.error.message} />
        : <BookingTable admin bookings={bookings.data ?? []} />}
      <h2 className="text-lg font-bold">سجل الدفعات</h2>
      {payouts.error ? <DataError message={'تعذّر تحميل الدفعات. ' + payouts.error.message} />
        : <PayoutTable payouts={payouts.data ?? []} />}
    </div>
  );
}
