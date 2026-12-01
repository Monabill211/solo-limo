import { useLocale, useTranslations } from 'next-intl';
import { bookingDetailLines, type BookingSummaryDetails } from '@/app/lib/booking-summary';

export default function BookingItemDetails({ item }: { item: BookingSummaryDetails }) {
  const order = useTranslations('Order');
  const booking = useTranslations('Booking');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  return <dl className="grid gap-1 text-sm sm:grid-cols-2">
    {bookingDetailLines(item, locale, order, booking).map(({ label, value, href }, index) =>
      <div key={index} className="flex min-w-0 flex-wrap gap-x-2">
        <dt className="text-muted">{label}</dt>
        <dd className="min-w-0 whitespace-pre-line [overflow-wrap:anywhere]">
          {href ? <a href={href} target="_blank" rel="noreferrer" className="text-gold-light underline">{value}</a> : value}
        </dd>
      </div>)}
  </dl>;
}
