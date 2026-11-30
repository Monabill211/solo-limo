import type { serviceClient } from './admin-server';
import { bookingItemColumns, type BookingType } from './booking-details';
import { allocateOrderDiscount, discountProblem, toCents, type Currency } from './pricing';

export async function loadDiscount(db: ReturnType<typeof serviceClient>, code: string) {
  const { data, error } = await db.from('discount_codes')
    .select('id,type,value,active,starts_at,expires_at,max_uses,used_count,customer_id,applies_to,car_id,apartment_id,airport_service_id,min_days,min_amount_egp')
    .eq('code', code).maybeSingle();
  if (error) throw error;
  return data;
}

export function evaluateDiscount(
  discount: Awaited<ReturnType<typeof loadDiscount>>,
  userId: string,
  items: { item: { type: BookingType; itemId: string }; days: number; sums: { subtotal: number } }[],
  currency: Currency,
  rate: number,
) {
  const problem = discountProblem(discount, userId);
  if (problem || !discount) return { error: problem ?? 'discount_invalid' };

  const scope = (discount.applies_to ?? 'all') as 'all' | keyof typeof bookingItemColumns;
  const scoped = items.flatMap(({ item }, index) => {
    if (item.type === 'hotel') return [];
    if (scope === 'all') return [index];
    const id = discount[bookingItemColumns[scope]];
    return item.type === scope && (!id || id === item.itemId) ? [index] : [];
  });
  if (!scoped.length) return { error: 'discount_wrong_service' };

  const minDays = discount.min_days ?? 1;
  const eligible = scoped.filter((index) => items[index].days >= minDays);
  if (!eligible.length) return { error: 'discount_min_days', minimum: minDays };

  const subtotals = eligible.map((index) => items[index].sums.subtotal);
  const subtotal = subtotals.reduce((sum, amount) => sum + amount, 0);
  const minimum = Number(discount.min_amount_egp ?? 0);
  const egpCents = currency === 'USD' ? toCents(subtotal / 100 * rate) : subtotal;
  if (egpCents < toCents(minimum)) return { error: 'discount_min_amount', minimum };

  const shares = allocateOrderDiscount(subtotals, { type: discount.type, value: Number(discount.value) }, currency, rate);
  const amounts = new Map(eligible.map((index, position) => [index, shares[position]]));
  return {
    lines: items.map(({ sums }, index) => ({
      subtotal: sums.subtotal, eligible: amounts.has(index), amount: amounts.get(index) ?? 0,
    })),
  };
}
