import BookingClient from '@/app/components/booking/BookingClient';
import { isBookingType } from '@/app/lib/booking-details';

export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; id?: string }>;
}) {
  const { type, id } = await searchParams;
  const kind = isBookingType(type) && (type === 'hotel' || typeof id === 'string') ? type : undefined;
  return <BookingClient key={`${kind ?? ''}:${id ?? ''}`} type={kind} id={id ?? ''} mock={process.env.PAYMENT_MODE === 'mock'} />;
}
