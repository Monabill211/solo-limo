import { DataError } from '@/app/components/owners/OwnerData';
import { requireOwner } from '@/app/lib/owner-server';
import { readAllRows } from '@/app/lib/owner-rows';
import OwnerApartments from './OwnerApartments';

export default async function ApartmentsPage() {
  const { db, ownerId } = await requireOwner();
  const result = await readAllRows((from, to) => db.from('apartments')
    .select('id,name_ar,name_en,description_ar,description_en,location_ar,location_en,bedrooms,max_guests,amenities,images,owner_price_egp,owner_price_usd,active')
    .eq('owner_id', ownerId).order('created_at', { ascending: false }).order('id').range(from, to));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold text-gold">الشقق</h1>
      {result.error ? <DataError message={'تعذّر تحميل الشقق. ' + result.error.message} />
        : <OwnerApartments ownerId={ownerId} apartments={result.data ?? []} />}
    </div>
  );
}
