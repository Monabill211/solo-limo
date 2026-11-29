import { localizeAirport } from './airports';
import { countries } from './countries';
import { isTripType, roomTypes, safeLocation, visaStatuses } from './booking-details';

export type BookingSummaryDetails = {
  type: string;
  trip_type?: string | null;
  airport_name?: string | null;
  name?: string | null;
  phone?: string | null;
  notes?: string | null;
  pickup_address?: string | null;
  pickup_location_url?: string | null;
  dropoff_address?: string | null;
  sign_name?: string | null;
  bags?: number | null;
  passengers?: number | null;
  child_seat?: boolean | null;
  companions?: string[] | null;
  traveler_country?: string | null;
  visa_status?: string | null;
  documents_notes?: string | null;
  hotel_name?: string | null;
  room_type?: string | null;
  rooms?: number | null;
  flight?: string | null;
};

export function bookingRoute(item: BookingSummaryDetails, empty: string, locale: 'ar' | 'en' = 'ar') {
  const link = item.pickup_location_url && safeLocation(item.pickup_location_url) ? item.pickup_location_url : '';
  const arrival = item.trip_type === 'arrival';
  const from = item.pickup_address || (!arrival && link) || empty;
  const to = item.dropoff_address || (arrival && link) || empty;
  if (arrival) return `${localizeAirport(item.airport_name || from, locale)} → ${to}`;
  if (item.trip_type === 'departure') return `${from} → ${localizeAirport(item.airport_name || to, locale)}`;
  return `${from} → ${to}`;
}

type Translate = (key: string) => string;
export function bookingDetailLines(item: BookingSummaryDetails, locale: 'ar' | 'en', order: Translate, booking: Translate) {
  const trip = item.type === 'car' || item.type === 'airport';
  const location = item.pickup_location_url && safeLocation(item.pickup_location_url) ? item.pickup_location_url : undefined;
  const lines = [
    { label: booking('name'), value: item.name },
    { label: booking('phone'), value: item.phone },
    { label: order('tripType'), value: isTripType(item.trip_type) ? order(item.trip_type) : undefined },
    { label: order('route'), value: item.type === 'car' ? bookingRoute(item, '—', locale) : undefined },
    { label: order('airport_name'), value: item.airport_name ? localizeAirport(item.airport_name, locale) : undefined },
    { label: order('flight'), value: item.flight },
    { label: order(item.trip_type === 'arrival' ? 'dropoffLocation' : 'pickup_location_url'), value: location, href: location },
    ...([['pickup_address', item.pickup_address], ['dropoff_address', item.dropoff_address]] as const)
      .flatMap(([key, address]) => address && safeLocation(address) ? [{ label: order(key), value: address, href: address }] : []),
    { label: order('sign_name'), value: item.sign_name },
    { label: order(item.type === 'hotel' ? 'guests' : 'passengers'), value: item.passengers },
    { label: order('bags'), value: trip ? item.bags : undefined },
    { label: order('child_seat'), value: item.type === 'car' && item.child_seat != null ? order(item.child_seat ? 'yes' : 'no') : undefined },
    { label: order('companions'), value: item.companions?.join(', ') },
    { label: order('traveler_country'), value: item.traveler_country ? countries[item.traveler_country]?.[locale] ?? item.traveler_country : undefined },
    { label: order('visa_status'), value: visaStatuses.find((status) => status === item.visa_status) ? order(item.visa_status!) : undefined },
    { label: order('documents_notes'), value: item.documents_notes },
    { label: order('hotel_name'), value: item.hotel_name },
    { label: order('room_type'), value: roomTypes.find((room) => room === item.room_type) ? order(item.room_type!) : undefined },
    { label: order('rooms'), value: item.rooms },
    { label: booking('notes'), value: item.notes },
  ];
  return lines.filter(({ value }) => value != null && value !== '');
}
