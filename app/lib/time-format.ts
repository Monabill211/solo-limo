export function formatTime12(value: string | null | undefined, locale: 'ar' | 'en' = 'en') {
  if (!value) return '';
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value);
  if (!match) return value;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return value;
  const shown = hour % 12 || 12;
  return `${shown}:${String(minute).padStart(2, '0')} ${locale === 'ar' ? (hour < 12 ? 'ص' : 'م') : (hour < 12 ? 'AM' : 'PM')}`;
}
