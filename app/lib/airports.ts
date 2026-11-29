export const airports = [
  { code: 'CAI', name_ar: 'مطار القاهرة الدولي', name_en: 'Cairo International Airport' },
  { code: 'SPX', name_ar: 'مطار سفنكس الدولي', name_en: 'Sphinx International Airport' },
  { code: 'HBE', name_ar: 'مطار برج العرب الدولي (الإسكندرية)', name_en: 'Borg El Arab International Airport (Alexandria)' },
  { code: 'DBB', name_ar: 'مطار العلمين الدولي', name_en: 'El Alamein International Airport' },
  { code: 'HRG', name_ar: 'مطار الغردقة الدولي', name_en: 'Hurghada International Airport' },
  { code: 'RMF', name_ar: 'مطار مرسى علم الدولي', name_en: 'Marsa Alam International Airport' },
  { code: 'SSH', name_ar: 'مطار شرم الشيخ الدولي', name_en: 'Sharm El Sheikh International Airport' },
  { code: 'TCP', name_ar: 'مطار طابا الدولي', name_en: 'Taba International Airport' },
  { code: 'SKV', name_ar: 'مطار سانت كاترين الدولي', name_en: 'St. Catherine International Airport' },
  { code: 'LXR', name_ar: 'مطار الأقصر الدولي', name_en: 'Luxor International Airport' },
  { code: 'ASW', name_ar: 'مطار أسوان الدولي', name_en: 'Aswan International Airport' },
  { code: 'ABS', name_ar: 'مطار أبو سمبل', name_en: 'Abu Simbel Airport' },
  { code: 'HMB', name_ar: 'مطار سوهاج الدولي', name_en: 'Sohag International Airport' },
  { code: 'ATZ', name_ar: 'مطار أسيوط', name_en: 'Assiut Airport' },
  { code: 'UVL', name_ar: 'مطار الخارجة', name_en: 'Kharga Airport' },
  { code: 'SEW', name_ar: 'مطار سيوة', name_en: 'Siwa Airport' },
  { code: 'MUH', name_ar: 'مطار مرسى مطروح', name_en: 'Marsa Matruh Airport' },
  { code: 'PSD', name_ar: 'مطار بورسعيد', name_en: 'Port Said Airport' },
  { code: 'AAC', name_ar: 'مطار العريش الدولي', name_en: 'El Arish International Airport' },
] as const;

export type Airport = (typeof airports)[number];
export type AirportChoice = Airport['code'] | 'other';

export function findAirport(code: unknown) {
  return airports.find((airport) => airport.code === code);
}

export function airportFromName(name?: string | null) {
  return findAirport(/\(([a-z]{3})\)\s*$/i.exec(name ?? '')?.[1].toUpperCase());
}

export function airportLabel(airport: Airport, locale: 'ar' | 'en') {
  return `${locale === 'ar' ? airport.name_ar : airport.name_en} (${airport.code})`;
}

export function localizeAirport(name: string, locale: 'ar' | 'en') {
  const airport = airportFromName(name);
  return airport ? airportLabel(airport, locale) : name;
}
