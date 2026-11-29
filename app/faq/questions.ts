export const CATS = ['all', 'booking', 'payment', 'cars', 'apartments', 'airport'] as const;
export type Cat = (typeof CATS)[number];

export const QUESTIONS: { n: number; cat: Exclude<Cat, 'all'> }[] = [
  { n: 1, cat: 'booking' },
  { n: 2, cat: 'booking' },
  { n: 3, cat: 'booking' },
  { n: 4, cat: 'booking' },
  { n: 5, cat: 'payment' },
  { n: 6, cat: 'payment' },
  { n: 7, cat: 'payment' },
  { n: 8, cat: 'payment' },
  { n: 9, cat: 'cars' },
  { n: 11, cat: 'cars' },
  { n: 12, cat: 'apartments' },
  { n: 13, cat: 'apartments' },
  { n: 14, cat: 'apartments' },
  { n: 15, cat: 'airport' },
  { n: 16, cat: 'airport' },
];
