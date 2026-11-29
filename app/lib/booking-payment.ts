export const paymentOptions = ['full', 'deposit', 'on_arrival'] as const;
export type PaymentOption = (typeof paymentOptions)[number];
export type BookingStatus = 'pending' | 'paid' | 'cancelled' | 'deposit_paid' | 'reserved' | 'requested';

export const bookingIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPaymentOption(value: unknown): value is PaymentOption {
  return paymentOptions.some((option) => option === value);
}

export function amountDueNow(total: number, option: PaymentOption) {
  if (option === 'on_arrival') return 0;
  if (option === 'full') return total;
  return Math.ceil(Math.round(total * 100) / 2) / 100;
}

export function remainingAmount(total: number, paid: number) {
  return (Math.round(total * 100) - Math.round(paid * 100)) / 100;
}

export const bookingSuccessPath = (id: string) => `/booking/success?booking=${encodeURIComponent(id)}`;
export const orderSuccessPath = (id: string) => `/booking/success?order=${encodeURIComponent(id)}`;
export const confirmationWhatsApp = (message: string) =>
  `https://wa.me/201044443195?text=${encodeURIComponent(message)}`;

export type PendingCardBooking = {
  orderId: string;
  successPath?: string;
  currency: 'EGP' | 'USD';
  amount_due_now: number;
};

// Allocate the rounded order deposit in stable booking ID order.
export function orderPaymentAmounts<T extends { id: string; total: number; payment_option: PaymentOption }>(items: T[]) {
  let depositSubtotal = 0;
  return [...items].sort((a, b) => a.id.localeCompare(b.id)).map((item) => {
    const cents = Math.round(Number(item.total) * 100);
    let amount = amountDueNow(cents / 100, item.payment_option);
    if (item.payment_option === 'deposit') {
      amount = (Math.ceil((depositSubtotal + cents) / 2) - Math.ceil(depositSubtotal / 2)) / 100;
      depositSubtotal += cents;
    }
    return { ...item, amount };
  });
}
