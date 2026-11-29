import { DataError, PayoutTable, payoutColumns } from '@/app/components/owners/OwnerData';
import { requireOwner } from '@/app/lib/owner-server';
import { readAllRows } from '@/app/lib/owner-rows';

export default async function OwnerPayouts() {
  const { db, ownerId } = await requireOwner();
  const result = await readAllRows((from, to) => db.from('owner_payouts').select(payoutColumns)
    .eq('owner_id', ownerId).order('paid_at', { ascending: false }).order('id').range(from, to));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold text-gold">الدفعات</h1>
      {result.error ? <DataError message={'تعذّر تحميل الدفعات. ' + result.error.message} /> : <PayoutTable payouts={result.data ?? []} />}
    </div>
  );
}
