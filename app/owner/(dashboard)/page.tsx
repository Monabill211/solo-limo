import { balanceColumns, BookingTable, bookingColumns, DataError, money, numberAr, todayInCairo } from '@/app/components/owners/OwnerData';
import { requireOwner } from '@/app/lib/owner-server';
import { serviceClient } from '@/app/lib/supabase/service';
import { readWebsiteOwnerEarnings } from '@/app/lib/website-owner-earnings';

export default async function OwnerSummary() {
  const { db, ownerId } = await requireOwner();
  const [balance, upcoming, earnings] = await Promise.all([
    db.from('owner_balances').select(balanceColumns).eq('owner_id', ownerId).maybeSingle(),
    serviceClient().from('bookings').select(bookingColumns, { count: 'exact' })
      .eq('source', 'website').eq('owner_id', ownerId)
      .gte('start_date', todayInCairo()).neq('status', 'cancelled').order('start_date').order('id').limit(5),
    readWebsiteOwnerEarnings(ownerId),
  ]);

  const totals = balance.data;
  const stats = totals ? [
    ['عدد الشقق', numberAr(totals.apartments_count)],
    ['إجمالي الأرباح', earnings.error ? '—' : money(earnings.earned(ownerId))],
    ['إجمالي المدفوع', money(totals.paid_egp)],
    ['الرصيد المتبقي', earnings.error ? '—' : money(earnings.remaining(ownerId, totals.paid_egp))],
  ] : [];

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-extrabold text-gold">نظرة عامة</h1>
      {!totals && <DataError message={'تعذّر تحميل الرصيد. ' + (balance.error?.message ?? '')} />}
      {earnings.error && <DataError message={'تعذّر تحميل أرباح الموقع. ' + earnings.error.message} />}
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[...stats, ['الحجوزات القادمة', upcoming.count === null ? '—' : numberAr(upcoming.count)]].map(([label, value]) => (
          <div key={label} className="flex flex-col gap-2 rounded-2xl border border-line bg-navy-light" style={{ padding: '1rem' }}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-lg font-bold text-gold-light">{value}</dd>
          </div>
        ))}
      </dl>
      <h2 className="text-lg font-bold">أقرب الحجوزات القادمة</h2>
      {upcoming.error ? <DataError message={'تعذّر تحميل الحجوزات. ' + upcoming.error.message} /> : <BookingTable bookings={upcoming.data} />}
    </div>
  );
}
