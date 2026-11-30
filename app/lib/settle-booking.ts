import 'server-only';
import { serviceClient } from './supabase/service';
import { amountDueNow, isPaymentOption, remainingAmount, type BookingStatus } from './booking-payment';

type Database = ReturnType<typeof serviceClient>;
const bookingColumns = 'id,user_id,total,amount_paid,currency,payment_option,status';

export async function settleBooking(db: Database, bookingId: string, provider: 'mock' | 'cash', userId?: string, mockAmount?: number) {
  const { data: booking, error } = await db.from('bookings').select(bookingColumns).eq('id', bookingId).eq('source', 'website').maybeSingle();
  if (error) return { status: 500, error: 'payment_failed' };
  if (!booking || (provider === 'mock' && booking.user_id !== userId)) {
    return { status: 404, error: 'not_found' };
  }

  const option = booking.payment_option;
  if (!isPaymentOption(option)) return { status: 409, error: 'payment_conflict' };
  const total = Number(booking.total);
  const paid = Number(booking.amount_paid);
  const next: BookingStatus = provider === 'mock' && option === 'deposit' ? 'deposit_paid' : 'paid';
  const transactionId = `${provider.toUpperCase()}-${booking.id}`;
  const existingPayment = () => db.from('payments').select('id,booking_id,amount,currency,status')
    .eq('provider', provider).eq('provider_txn_id', transactionId).maybeSingle();

  const amount = provider === 'mock' ? mockAmount ?? amountDueNow(total, option) : remainingAmount(total, paid);
  const eligible = provider === 'mock'
    ? booking.status === 'pending' && option !== 'on_arrival' && paid === 0
    : booking.status === 'deposit_paid' || booking.status === 'reserved';
  if (!eligible) {
    if (provider === 'mock' && booking.status === next && paid === amount) {
      const { data: payment, error } = await existingPayment();
      if (error) return { status: 500, error: 'payment_failed' };
      if (payment?.booking_id === bookingId && payment.status === 'success' &&
          Number(payment.amount) === amount) return { status: 200 };
    }
    // A retry of a cash collection can acknowledge the original settlement.
    if (provider === 'cash' && booking.status === 'paid') {
      const { data: payment, error } = await existingPayment();
      if (error) return { status: 500, error: 'payment_failed' };
      if (payment?.booking_id === bookingId && payment.status === 'success') return { status: 200 };
    }
    return { status: 409, error: 'payment_conflict' };
  }

  if (provider === 'mock') {
    const legacy = await db.from('payments').select('id').eq('booking_id', bookingId).eq('provider', 'paymob').limit(1).maybeSingle();
    if (legacy.error) return { status: 500, error: 'payment_failed' };
    if (legacy.data) return { status: 409, error: 'payment_conflict' };
  }
  if (amount < 0) return { status: 409, error: 'payment_conflict' };
  // The booking UUID also serves as the idempotency key for this provider.
  const { error: insertError } = await db.from('payments').insert({
    booking_id: booking.id, provider, provider_txn_id: transactionId,
    amount, currency: booking.currency, status: 'success',
  });
  if (insertError) {
    if (insertError.code !== '23505') return { status: 500, error: 'payment_failed' };
    const { data: payment, error } = await existingPayment();
    if (error) return { status: 500, error: 'payment_failed' };
    if (!payment || payment.booking_id !== bookingId || payment.currency !== booking.currency ||
        Number(payment.amount) !== amount || payment.status !== 'success') {
      return { status: 409, error: 'payment_conflict' };
    }
  }

  const amountPaid = provider === 'mock' ? amount : total;
  const updated = await db.from('bookings').update({ status: next, amount_paid: amountPaid })
    .eq('id', bookingId).eq('source', 'website').eq('status', booking.status).eq('amount_paid', paid)
    .eq('payment_option', option).select('id').maybeSingle();
  if (updated.data) return { status: 200 };

  // Check the winner before compensating a rejected transition. For a transient
  // database error keep the idempotent payment so a retry can finish the update.
  const current = await db.from('bookings').select('status,amount_paid').eq('id', bookingId).eq('source', 'website').maybeSingle();
  if (current.error) return { status: 500, error: 'payment_failed' };
  if (current.data?.status === next && Number(current.data.amount_paid) === amountPaid) return { status: 200 };
  if (updated.error && updated.error.code !== '23P01') return { status: 500, error: 'payment_failed' };

  if (current.data && Number(current.data.amount_paid) === paid) {
    const { error } = await db.from('payments').delete().eq('booking_id', bookingId)
      .eq('provider', provider).eq('provider_txn_id', transactionId);
    if (error) return { status: 500, error: 'payment_failed' };
  }
  return { status: 409, error: updated.error?.code === '23P01' ? 'dates_taken' : 'payment_conflict' };
}
