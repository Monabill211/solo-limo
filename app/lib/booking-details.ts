import { airportFromName, airportLabel, findAirport, type AirportChoice } from './airports';
import { countries } from './countries';
import { addDays, diffDays, isISO, todayISO } from './dates';
import { bookingIdPattern } from './booking-payment';
import type { Currency } from './pricing';

export const bookingTypes = ['car', 'apartment', 'airport', 'hotel'] as const;
export type BookingType = (typeof bookingTypes)[number];
export const tripTypes = ['arrival', 'departure', 'private', 'daily'] as const;
export type TripType = (typeof tripTypes)[number];
export const isTripType = (value: unknown): value is TripType => tripTypes.some((trip) => trip === value);
export const visaStatuses = ['has_visa', 'needs_visa_on_arrival', 'not_required', 'not_sure'] as const;
export const roomTypes = ['single', 'double', 'twin', 'triple', 'suite', 'other'] as const;
export const catalogTables = { car: 'cars', apartment: 'apartments', airport: 'airport_services' } as const;
export const bookingItemColumns = {
  car: 'car_id',
  apartment: 'apartment_id',
  airport: 'airport_service_id',
} as const;

export function isBookingType(value: unknown): value is BookingType {
  return bookingTypes.some((type) => type === value);
}

export function safeLocation(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validateDetails(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 'bad_request';
  const item = value as Record<string, unknown>;
  const type = item.type;
  const currency = item.currency as Currency;
  const start = item.start;
  if (!isBookingType(type) || (currency !== 'EGP' && currency !== 'USD')) return 'bad_request';
  if (!isISO(start) || addDays(start, 0) !== start) return 'bad_dates';
  const car = type === 'car';
  const trip_type = car && isTripType(item.trip_type) ? item.trip_type : null;
  if (car && !trip_type) return 'bad_trip_type';
  const single = type === 'airport' || (car && trip_type !== 'daily');
  const end = single ? addDays(start, 1) : item.end;
  if (!isISO(end) || addDays(end, 0) !== end) return 'bad_dates';
  const days = diffDays(start, end);
  if (days < 1 || days > 90) return 'bad_dates';
  if (start < todayISO()) return 'past_date';

  const read = (key: string, max: number) => {
    const field = item[key];
    if (field == null) return '';
    return typeof field === 'string' && field.trim().length <= max ? field.trim() : null;
  };
  const integer = (key: string, min: number, max: number) => {
    const field = item[key];
    return typeof field === 'number' && Number.isInteger(field) && field >= min && field <= max ? field : null;
  };
  const name = read('name', 120);
  const phone = read('phone', 30)?.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15));
  const notes = read('notes', 500);
  if (!name || name.length < 2 || !phone || !/^[+\d\s().-]+$/.test(phone) || phone.replace(/\D/g, '').length < 8) return 'bad_contact';
  if (notes === null) return 'bad_notes';

  const trip = type === 'car' || type === 'airport';
  const airport = type === 'airport';
  const hotel = type === 'hotel';
  const passengers = trip || hotel ? integer('passengers', 1, 20) : null;
  if ((trip || hotel) && passengers === null) return 'bad_passengers';
  const itemId = read('itemId', 36)?.toLowerCase() ?? '';
  if (!hotel && !bookingIdPattern.test(itemId)) return 'bad_request';
  const extraIds = hotel ? [] : item.extraIds ?? [];
  if (!Array.isArray(extraIds) || extraIds.length > 50 ||
      !extraIds.every((id): id is string => typeof id === 'string' && bookingIdPattern.test(id))) return 'bad_extras';

  const arrival = trip_type === 'arrival';
  const departure = trip_type === 'departure';
  const flightTrip = airport || arrival || departure;
  const enteredAirport = flightTrip ? read('airport_name', 200) : '';
  const selectedAirport = flightTrip && item.airport_code !== 'other'
    ? (item.airport_code == null ? airportFromName(enteredAirport) : findAirport(item.airport_code))
    : undefined;
  if (flightTrip && !selectedAirport && (!enteredAirport || (item.airport_code != null && item.airport_code !== 'other'))) return 'bad_airport';
  const airport_name = selectedAirport ? airportLabel(selectedAirport, 'ar') : enteredAirport;
  const airport_code: AirportChoice | null = selectedAirport?.code ?? (flightTrip ? 'other' : null);
  const pickup_address = arrival ? airport_name : car ? read('pickup_address', 500) : '';
  const pickup_location_url = car ? read('pickup_location_url', 1000) : '';
  if (pickup_location_url === null || (pickup_location_url && !safeLocation(pickup_location_url))) return 'bad_location';
  const dropoff_address = departure ? airport_name : car ? read('dropoff_address', 500) : '';
  if (arrival && !dropoff_address && !pickup_location_url) return 'bad_dropoff';
  if (car && !arrival && !pickup_address && !pickup_location_url) return 'bad_pickup';
  if (trip_type === 'private' && !dropoff_address) return 'bad_dropoff';
  const sign_name = trip ? read('sign_name', 120) : '';
  if (pickup_address === null || dropoff_address === null || sign_name === null) return 'bad_trip_text';

  const zone_id = car ? read('zone_id', 36) : '';
  if (zone_id === null || (zone_id && !bookingIdPattern.test(zone_id))) return 'bad_zone';
  const zone_days = zone_id ? integer('zone_days', 1, days) : null;
  if (car && (zone_id ? zone_days === null : item.zone_days != null)) return 'bad_zone_days';
  const bags = airport && item.bags == null ? null : trip ? integer('bags', 0, 99) : null;
  if ((car || (airport && item.bags != null)) && bags === null) return 'bad_bags';
  const child_seat = type === 'car' && item.child_seat === true;
  if (type === 'car' && item.child_seat !== undefined && typeof item.child_seat !== 'boolean') return 'bad_request';
  const names = trip ? item.companions ?? [] : [];
  if (!Array.isArray(names) || names.length > (passengers ?? 1) - 1 ||
      !names.every((entry): entry is string => typeof entry === 'string' && entry.trim().length <= 80)) return 'bad_companions';

  const flight = flightTrip ? read('flight', 20) : '';
  const time = trip ? read('time', 5) : '';
  if (flightTrip && (!flight || flight.length < 2)) return 'bad_flight';
  if (trip && (!time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return 'bad_time';
  const traveler_country = airport ? read('traveler_country', 2) : '';
  if (airport && (!traveler_country || !Object.prototype.hasOwnProperty.call(countries, traveler_country))) return 'bad_country';
  const visa_status = airport ? read('visa_status', 30) : '';
  if (airport && !visaStatuses.some((status) => status === visa_status)) return 'bad_visa';
  const documents_notes = airport ? read('documents_notes', 500) : '';
  if (documents_notes === null) return 'bad_documents';

  const hotel_name = hotel ? read('hotel_name', 120) : '';
  if (hotel && !hotel_name) return 'bad_hotel';
  const room_type = hotel ? read('room_type', 10) : '';
  if (hotel && !roomTypes.some((room) => room === room_type)) return 'bad_room';
  const rooms = hotel ? integer('rooms', 1, 20) : null;
  if (hotel && rooms === null) return 'bad_rooms';

  return {
    type, currency, itemId, start, end, name, phone, notes, passengers,
    extraIds: [...new Set(extraIds.map((id) => id.toLowerCase()))],
    pickup_address, pickup_location_url, dropoff_address, sign_name, zone_id: zone_id.toLowerCase(), zone_days,
    trip_type, airport_name, airport_code, bags, child_seat, companions: names.map((entry) => entry.trim()).filter(Boolean),
    flight, time, traveler_country, visa_status, documents_notes, hotel_name, room_type, rooms,
  };
}

