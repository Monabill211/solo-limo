export type Currency = 'EGP' | 'USD';
export type Discount = { type: 'percent' | 'fixed'; value: number };

export const toCents = (amount: number) => Math.round(amount * 100);
export const round2 = (amount: number) => toCents(amount) / 100;

export function bookingSubtotal(unit: number, days: number, zoneRate: number, zoneDays: number, extras: { price: number; perDay: boolean }[]) {
  const zoneFee = toCents(zoneRate) * zoneDays;
  const extrasTotal = extras.reduce((sum, extra) => sum + toCents(extra.price) * (extra.perDay ? days : 1), 0);
  return { zoneFee, extrasTotal, subtotal: toCents(unit) * days + extrasTotal + zoneFee };
}

export function allocateOrderDiscount(subtotals: number[], discount: Discount | null, currency: Currency, rate: number) {
  if (!discount) return subtotals.map(() => 0);
  if (discount.type === 'percent') {
    const percent = BigInt(toCents(discount.value));
    return subtotals.map((subtotal) => Number((BigInt(subtotal) * percent + BigInt(5000)) / BigInt(10000)));
  }

  const orderSubtotal = subtotals.reduce((sum, subtotal) => sum + subtotal, 0);
  const amount = Math.min(orderSubtotal, toCents(discount.value / (currency === 'USD' ? rate : 1)));
  if (amount === 0) return subtotals.map(() => 0);
  const denominator = BigInt(orderSubtotal);
  let remaining = amount;
  let remainingSubtotal = orderSubtotal;
  return subtotals.map((subtotal, index) => {
    remainingSubtotal -= subtotal;
    const proportional = Number((BigInt(amount) * BigInt(subtotal) + denominator / BigInt(2)) / denominator);
    const share = index === subtotals.length - 1 ? remaining :
      Math.max(remaining - remainingSubtotal, Math.min(proportional, remaining, subtotal));
    remaining -= share;
    return share;
  });
}

type DiscountRules = {
  active: boolean; starts_at: string | null; expires_at: string | null; max_uses: number | null; used_count: number; customer_id: string | null;
};

export function discountProblem(discount: DiscountRules | null, userId: string) {
  if (!discount) return 'discount_invalid';
  if (!discount.active) return 'discount_inactive';
  const now = Date.now();
  if (discount.starts_at && new Date(discount.starts_at).getTime() > now) return 'discount_not_started';
  if (discount.expires_at && new Date(discount.expires_at).getTime() < now) return 'discount_expired';
  if (discount.max_uses !== null && discount.used_count >= discount.max_uses) return 'discount_used_up';
  if (discount.customer_id && discount.customer_id !== userId) return 'discount_not_yours';
  return null;
}
