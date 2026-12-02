import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { cache } from 'react';
import { connection } from 'next/server';
import { bookingIdPattern } from './booking-payment';

export type CatalogType = 'car' | 'apartment';
const tables = { car: 'cars', apartment: 'apartments' } as const;

export type CatalogItem = {
  id: string; name_ar: string; name_en: string; description_ar: string | null; description_en: string | null;
  images: string[] | null; price_egp: number; price_usd: number;
  brand?: string | null; model?: string | null; year?: number | null; seats?: number | null; bags?: number | null;
  location_ar?: string | null; location_en?: string | null; bedrooms?: number | null;
  max_guests?: number | null; amenities?: string[] | null;
};

export function anonCatalog() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const columns = {
  car: 'id,name_ar,name_en,description_ar,description_en,images,price_egp,price_usd,brand,model,year,seats,bags',
  apartment: 'id,name_ar,name_en,description_ar,description_en,images,price_egp,price_usd,location_ar,location_en,bedrooms,max_guests,amenities',
} as const;

export const getCatalogItem = cache(async (type: CatalogType, id: string) => {
  if (!bookingIdPattern.test(id)) return null;
  await connection();
  const { data, error } = await anonCatalog().from(tables[type]).select(columns[type])
    .eq('id', id).eq('active', true).maybeSingle<CatalogItem>();
  if (error) throw new Error(`Could not load ${type} details: ${error.message}`);
  return data ? { ...data, price_egp: Number(data.price_egp), price_usd: Number(data.price_usd) } : null;
});

export async function getCatalogList(type: CatalogType) {
  await connection();
  const { data, error } = await anonCatalog().from(tables[type]).select(columns[type])
    .eq('active', true).order('created_at', { ascending: false }).returns<CatalogItem[]>();
  if (error) {
    console.error(`Could not load ${type} listings`, error.message);
    return null;
  }
  return data.map((item) => ({ ...item, price_egp: Number(item.price_egp), price_usd: Number(item.price_usd) }));
}

export async function getCatalogSitemapRows(type: CatalogType) {
  const db = anonCatalog();
  const rows: { id: string; updated_at: string }[] = [];
  const batchSize = 500;
  for (let offset = 0; ; offset += batchSize) {
    const { data, error } = await db.from(tables[type]).select('id,updated_at').eq('active', true)
      .order('id').range(offset, offset + batchSize - 1);
    if (error) throw new Error(`Could not load ${type} sitemap entries: ${error.message}`);
    rows.push(...data);
    if (data.length < batchSize) return rows;
  }
}

export const getActiveApartmentCount = cache(async () => {
  await connection();
  const { count, error } = await anonCatalog().from('apartments')
    .select('id', { count: 'exact', head: true }).eq('active', true);
  if (error) {
    console.error('Could not count active apartments:', error.message);
    return null;
  }
  return count;
});

export type AirportCard = { id: string; name_ar: string; name_en: string; image_url: string | null };

export async function getAirportCards() {
  await connection();
  const { data, error } = await anonCatalog().from('airport_services')
    .select('id,name_ar,name_en,image_url').eq('active', true)
    .order('sort_order').order('name_ar').order('id').returns<AirportCard[]>();
  if (error) console.error('Could not load airport services:', error.message);
  return data;
}
