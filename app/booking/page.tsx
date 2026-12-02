import { getActiveApartmentCount, getAirportCards } from '@/app/lib/public-catalog';
import BookingClient from '@/app/components/booking/BookingClient';
import { isBookingType } from '@/app/lib/booking-details';

export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; id?: string }>;
}) {
  const { type, id } = await searchParams;
  const [apartmentCount, airportServices] = await Promise.all([getActiveApartmentCount(), getAirportCards()]);
  const kind = (type !== 'apartment' || apartmentCount !== 0) && isBookingType(type) && (type === 'hotel' || typeof id === 'string') ? type : undefined;
  return <BookingClient key={`${kind ?? ''}:${id ?? ''}`} type={kind} id={id ?? ''} apartmentsAvailable={apartmentCount !== 0} airportServices={airportServices} mock={process.env.PAYMENT_MODE === 'mock'} />;
}
