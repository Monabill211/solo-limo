import type { createClient } from './supabase/client';

export async function readWebsiteDiscountUsage(db: ReturnType<typeof createClient>, userId?: string) {
  const ordersByCode = new Map<string, Set<string>>();
  const pageSize = 500;

  for (let from = 0; ; from += pageSize) {
    const query = db.from('bookings').select('id,order_id,discount_code_id')
      .eq('source', 'website').neq('status', 'cancelled').not('discount_code_id', 'is', null);
    if (userId) query.eq('user_id', userId);
    const { data, error } = await query.order('id').range(from, from + pageSize - 1);
    if (error) return { error, counts: null };

    for (const row of data) {
      const code = row.discount_code_id;
      if (!code) continue;
      const orders = ordersByCode.get(code) ?? new Set<string>();
      orders.add(row.order_id ?? row.id);
      ordersByCode.set(code, orders);
    }

    if (data.length < pageSize) {
      return { error: null, counts: new Map([...ordersByCode].map(([code, orders]) => [code, orders.size])) };
    }
  }
}
