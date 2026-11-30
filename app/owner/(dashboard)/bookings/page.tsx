import { BookingTable, bookingColumns, DataError } from '@/app/components/owners/OwnerData';
import { requireOwner } from '@/app/lib/owner-server';
import { readAllRows } from '@/app/lib/owner-rows';
import { serviceClient } from '@/app/lib/supabase/service';

export default async function OwnerBookings() {
  const { ownerId } = await requireOwner();
  const db = serviceClient();
  const result = await readAllRows((from, to) => db.from('bookings').select(bookingColumns)
    .eq('source', 'website').eq('owner_id', ownerId).order('start_date', { ascending: false }).order('created_at', { ascending: false })
    .order('id').range(from, to));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold text-gold">الحجوزات</h1>
      {result.error ? <DataError message={'تعذّر تحميل الحجوزات. ' + result.error.message} /> : <BookingTable bookings={result.data ?? []} />}
    </div>
  );
}
