import 'server-only';
import { readAllRows } from './owner-rows';
import { toCents } from './pricing';
import { serviceClient } from './supabase/service';

// The owner_balances view does not distinguish booking sources.
export async function readWebsiteOwnerEarnings(ownerId?: string) {
  const db = serviceClient();
  const { data, error } = await readAllRows((from, to) => {
    const query = db.from('bookings').select('owner_id,owner_share_egp')
      .eq('source', 'website').eq('status', 'paid');
    return (ownerId ? query.eq('owner_id', ownerId) : query.not('owner_id', 'is', null))
      .order('id').range(from, to);
  });
  const cents = new Map<string, number>();
  for (const row of data ?? []) {
    if (row.owner_id) {
      cents.set(row.owner_id, (cents.get(row.owner_id) ?? 0) + toCents(Number(row.owner_share_egp ?? 0)));
    }
  }
  return {
    error,
    earned: (id: string) => (cents.get(id) ?? 0) / 100,
    remaining: (id: string, paid: number) => ((cents.get(id) ?? 0) - toCents(paid)) / 100,
  };
}
