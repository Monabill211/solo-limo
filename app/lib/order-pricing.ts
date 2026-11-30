import { serviceClient } from './admin-server';
import { catalogTables, validateDetails } from './booking-details';
import { bookingSubtotal } from './pricing';
import { diffDays } from './dates';
import { getUsdRate } from './settings';

const priceColumns = 'id,name_ar,name_en,price_egp,price_usd,costs(cost_egp)';

export function parseOrder(items: unknown) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 20) return 'bad_request';
  const details = items.map(validateDetails);
  const error = details.find((item) => typeof item === 'string');
  if (typeof error === 'string') return error;
  const valid = details.filter((item) => typeof item !== 'string');
  if (valid.some((item) => item.currency !== valid[0].currency)) return 'bad_currency';
  return valid;
}

export async function priceOrder(admin: ReturnType<typeof serviceClient>, details: Exclude<ReturnType<typeof parseOrder>, string>) {
  const currency = details[0].currency;
  const rate = currency === 'USD' ? await getUsdRate() : 1;
  const priced = details.filter((item) => item.type !== 'hotel');
  const zoneIds = [...new Set(priced.map((item) => item.zone_id).filter(Boolean))];
  const zones = new Map<string, number>();
  if (zoneIds.length) {
    const { data, error } = await admin.from('service_zones').select('id,fee_egp,fee_usd')
      .in('id', zoneIds).eq('active', true);
    if (error) throw error;
    for (const zone of data) zones.set(zone.id, Number(currency === 'USD' ? zone.fee_usd : zone.fee_egp));
    if (zones.size !== zoneIds.length) throw new Error('bad_zone');
  }

  const price = (record: { price_egp: number; price_usd: number }) =>
    Number(currency === 'USD' ? record.price_usd : record.price_egp);

  const lines = await Promise.all(details.map(async (item) => {
    const hotel = item.type === 'hotel';
    const days = diffDays(item.start, item.end);
    const catalogResponse = item.type === 'hotel' ? null : await admin.from(catalogTables[item.type]).select(priceColumns)
      .eq('id', item.itemId).eq('active', true).maybeSingle();
    if (catalogResponse?.error) throw catalogResponse.error;
    const catalog = catalogResponse?.data;
    if (!hotel && !catalog) throw new Error('not_found');

    const extrasResponse = item.extraIds.length ? await admin.from('extras')
      .select(`${priceColumns},per_day,applies_to`).in('id', item.extraIds).eq('active', true) : null;
    if (extrasResponse?.error) throw extrasResponse.error;
    const extras = (extrasResponse?.data ?? []).filter((extra) => !extra.applies_to || extra.applies_to === item.type);
    if (extras.length !== item.extraIds.length) throw new Error('bad_extras');

    const unit = catalog ? price(catalog) : 0;
    const sums = bookingSubtotal(unit, days, zones.get(item.zone_id) ?? 0, item.zone_days ?? 0,
      extras.map((extra) => ({ price: price(extra), perDay: extra.per_day })));
    return { item, hotel, days, catalog, extras: extras.map((extra) => ({ ...extra, unitPrice: price(extra) })), unit, sums };
  }));
  return { currency, rate, lines };
}
