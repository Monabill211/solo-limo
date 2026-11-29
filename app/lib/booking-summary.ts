import { countries } from '@/lib/countries';
import { roomTypes, safeLocation, visaStatuses } from './booking-details';

export type BookingSummaryDetails = {
  type: string;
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

type Translate = (key: string) => string;
export function bookingDetailLines(item: BookingSummaryDetails, locale: 'ar' | 'en', order: Translate, booking: Translate) {
  const trip = item.type === 'car' || item.type === 'airport';
  const location = item.pickup_location_url && safeLocation(item.pickup_location_url) ? item.pickup_location_url : undefined;
  const lines = [
    { label: booking('name'), value: item.name },
    { label: booking('phone'), value: item.phone },
    { label: order('flight'), value: item.flight },
    { label: order('pickup_address'), value: item.pickup_address },
    { label: order('pickup_location_url'), value: location, href: location },
    { label: order('dropoff_address'), value: item.dropoff_address },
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
