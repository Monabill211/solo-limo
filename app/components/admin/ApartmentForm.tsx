'use client';

import { createClient } from '../../lib/supabase/client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { catalogError, isCatalogMoney, newCatalogId, saveCatalogRecord, uploadCatalogImages } from '../../lib/supabase/admin-catalog';

type ApartmentFields = {
  id: string;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  location_ar: string | null;
  location_en: string | null;
  bedrooms: number | null;
  max_guests: number | null;
  amenities: string[];
  images: string[];
  active: boolean;
};

export type OwnerApartmentRow = ApartmentFields & {
  owner_price_egp: number | null;
  owner_price_usd: number | null;
};

export type ApartmentRow = OwnerApartmentRow & {
  owner_id: string | null;
  price_egp: number;
  price_usd: number;
  cost_egp: number | null;
};

// المفاتيح بتتخزن في الداتابيز، والعربي للعرض هنا بس
export const AMENITIES: Record<string, string> = {
  wifi: 'واي فاي',
  ac: 'تكييف',
  kitchen: 'مطبخ مجهز',
  tv: 'تلفزيون',
  washer: 'غسالة',
  parking: 'جراج',
  pool: 'حمام سباحة',
  gym: 'جيم',
  balcony: 'بلكونة',
  elevator: 'أسانسير',
  security: 'أمن 24 ساعة',
  nile: 'إطلالة على النيل',
};

const inputClass =
  'w-full rounded-xl border border-line bg-navy text-white placeholder:text-muted/60 transition focus:border-gold   focus:outline-none';

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-bold text-white/85">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section
      className="flex flex-col gap-4 rounded-2xl border border-line bg-navy/50"
      style={{ padding: '1.25rem' }}
    >
      <h3 className="font-bold text-gold">{title}</h3>
      {children}
    </section>
  );
}

const money = (n: number, currency = 'EGP', fractionDigits = 0) =>
  new Intl.NumberFormat('ar-EG', { style: 'currency', currency, maximumFractionDigits: fractionDigits }).format(n);

export default function ApartmentForm({
  initial,
  ownerId,
  onClose,
  onSaved,
}: {
  initial: ApartmentRow | OwnerApartmentRow | null;
  ownerId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const labels = useTranslations('ApartmentAdmin');
  const isEdit = !!initial;
  const adminApartment = initial && 'owner_id' in initial ? initial : null;
  const apartmentOwnerId = ownerId ?? adminApartment?.owner_id;
  const ownerPricing = !!apartmentOwnerId;

  const [f, setF] = useState({
    name_ar: initial?.name_ar ?? '',
    name_en: initial?.name_en ?? '',
    location_ar: initial?.location_ar ?? '',
    location_en: initial?.location_en ?? '',
    bedrooms: initial?.bedrooms?.toString() ?? '',
    max_guests: initial?.max_guests?.toString() ?? '',
    nightlyEgp: (ownerPricing ? initial?.owner_price_egp : adminApartment?.price_egp)?.toString() ?? '',
    nightlyUsd: (ownerPricing ? initial?.owner_price_usd : adminApartment?.price_usd)?.toString() ?? '',
    cost_egp: ownerPricing ? '' : adminApartment?.cost_egp?.toString() ?? '',
    description_ar: initial?.description_ar ?? '',
    description_en: initial?.description_en ?? '',
    active: initial?.active ?? true,
  });
  const [amenities, setAmenities] = useState<string[]>(initial?.amenities ?? []);
  const [custom, setCustom] = useState('');
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const recordId = useRef(initial?.id);
  const busy = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  // قفل سكرول الصفحة + Esc
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy.current && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, saving]);

  const toggleAmenity = (k: string) =>
    setAmenities((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));

  function addCustom() {
    const v = custom.trim();
    if (!v) return;
    if (!amenities.includes(v)) setAmenities((p) => [...p, v]);
    setCustom('');
  }

  async function upload(files: FileList | null) {
    if (!files?.length || busy.current) return;
    busy.current = true;
    setError('');
    setUploading(true);
    try {
      const uploadError = await uploadCatalogImages('apartments', files, 10 - images.length, (url) => {
        setImages((current) => [...current, url]);
      });
      setError(uploadError.replace('invalid_apartment_image', labels('invalidImageType')));
    } catch (error) {
      setError(catalogError(error));
    } finally {
      busy.current = false;
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const makeCover = (i: number) =>
    setImages((p) => [p[i], ...p.filter((_, idx) => idx !== i)]);
  const moveImage = (i: number, direction: -1 | 1) => setImages((p) => {
    const target = i + direction;
    if (target < 0 || target >= p.length) return p;
    const next = [...p];
    [next[i], next[target]] = [next[target], next[i]];
    return next;
  });
  const removeImage = (i: number) => setImages((p) => p.filter((_, idx) => idx !== i));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy.current) return;
    setError('');

    const priceEgp = Number(f.nightlyEgp);
    const priceUsd = Number(f.nightlyUsd);
    const cost = f.cost_egp.trim() === '' ? null : Number(f.cost_egp);

    if (!f.name_ar.trim() || !f.name_en.trim())
      return setError('اكتب اسم الشقة بالعربي والإنجليزي.');
    if (f.nightlyEgp === '' || f.nightlyUsd === '' || !isCatalogMoney(priceEgp) || !isCatalogMoney(priceUsd))
      return setError('اكتب سعر الليلة بالجنيه وبالدولار.');
    if (cost !== null && !isCatalogMoney(cost))
      return setError('تكلفة الليلة لازم تكون رقم صحيح.');

    const bedrooms = f.bedrooms === '' ? null : Number(f.bedrooms);
    const max_guests = f.max_guests === '' ? null : Number(f.max_guests);
    if ((bedrooms !== null && (!Number.isInteger(bedrooms) || bedrooms < 0 || bedrooms > 20)) ||
        (max_guests !== null && (!Number.isInteger(max_guests) || max_guests < 1 || max_guests > 50))) {
      return setError('راجع عدد الغرف والحد الأقصى للضيوف.');
    }

    const payload = {
      name_ar: f.name_ar.trim(),
      name_en: f.name_en.trim(),
      description_ar: f.description_ar.trim() || null,
      description_en: f.description_en.trim() || null,
      location_ar: f.location_ar.trim() || null,
      location_en: f.location_en.trim() || null,
      bedrooms,
      max_guests,
      amenities,
      images,
      active: f.active,
    };

    busy.current = true;
    setSaving(true);
    try {
      recordId.current ??= newCatalogId();
      let error: string;
      if (apartmentOwnerId) {
        const apartments = createClient().from('apartments');
        const ownerPayload = { ...payload, owner_price_egp: priceEgp, owner_price_usd: priceUsd };
        const result = isEdit
          ? await apartments.update({ ...ownerPayload, updated_at: new Date().toISOString() })
            .eq('id', recordId.current).eq('owner_id', apartmentOwnerId).select('id').single()
          : await apartments.insert({ ...ownerPayload, id: recordId.current, owner_id: apartmentOwnerId }).select('id').single();
        error = result.error ? catalogError(result.error) : '';
      } else {
        error = await saveCatalogRecord('apartments', recordId.current, isEdit, {
          ...payload, price_egp: priceEgp, price_usd: priceUsd,
        }, cost);
      }
      if (error) setError(error);
      else onSaved();
    } catch (error) {
      setError(catalogError(error));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const profit =
    f.nightlyEgp !== '' && f.cost_egp !== '' ? Number(f.nightlyEgp) - Number(f.cost_egp) : null;

  const customAmenities = amenities.filter((a) => !(a in AMENITIES));

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
      <div
        onClick={() => !saving && onClose()}
        className="absolute inset-0 bg-black/75 "
      />

      <form
        onSubmit={onSubmit}
        className="relative flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-line bg-navy-light shadow-2xl shadow-black/60 sm:rounded-3xl"
      >
        {/* ----- الهيدر ----- */}
        <div
          className="flex items-center justify-between gap-3 border-b border-line"
          style={{ padding: '1rem 1.25rem' }}
        >
          <h2 className="text-xl font-extrabold text-white">
            {isEdit ? 'تعديل الشقة' : 'إضافة شقة جديدة'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving || uploading}
            aria-label="إغلاق"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line text-muted transition hover:border-gold hover:text-gold-light"
          >
            ✕
          </button>
        </div>

        {/* ----- المحتوى ----- */}
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto" style={{ padding: '1.25rem' }}>
          <Section title="البيانات الأساسية">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="اسم الشقة (عربي) *">
                <input
                  value={f.name_ar}
                  onChange={(e) => set('name_ar', e.target.value)}
                  placeholder="مثال: جناح بإطلالة على النيل"
                  style={{ padding: '0.75rem 1rem' }}
                  className={inputClass}
                />
              </Field>
              <Field label="اسم الشقة (إنجليزي) *">
                <input
                  dir="ltr"
                  value={f.name_en}
                  onChange={(e) => set('name_en', e.target.value)}
                  placeholder="Nile View Suite"
                  style={{ padding: '0.75rem 1rem' }}
                  className={`${inputClass} text-start`}
                />
              </Field>
              <Field label="الموقع (عربي)">
                <input
                  value={f.location_ar}
                  onChange={(e) => set('location_ar', e.target.value)}
                  placeholder="الزمالك، القاهرة"
                  style={{ padding: '0.75rem 1rem' }}
                  className={inputClass}
                />
              </Field>
              <Field label="الموقع (إنجليزي)">
                <input
                  dir="ltr"
                  value={f.location_en}
                  onChange={(e) => set('location_en', e.target.value)}
                  placeholder="Zamalek, Cairo"
                  style={{ padding: '0.75rem 1rem' }}
                  className={`${inputClass} text-start`}
                />
              </Field>
              <Field label="عدد الغرف">
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  max={20}
                  value={f.bedrooms}
                  onChange={(e) => set('bedrooms', e.target.value)}
                  placeholder="2"
                  style={{ padding: '0.75rem 1rem' }}
                  className={`${inputClass} text-start`}
                />
              </Field>
              <Field label="أقصى عدد ضيوف">
                <input
                  type="number"
                  dir="ltr"
                  min={1}
                  max={50}
                  value={f.max_guests}
                  onChange={(e) => set('max_guests', e.target.value)}
                  placeholder="4"
                  style={{ padding: '0.75rem 1rem' }}
                  className={`${inputClass} text-start`}
                />
              </Field>
            </div>
          </Section>

          <Section title={ownerPricing ? "الأسعار (لليلة الواحدة)" : "الأسعار والتكلفة (لليلة الواحدة)"}>
            <div className={`grid gap-4 ${ownerPricing ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
              <Field label={ownerId ? 'سعرك في الليلة بالجنيه *' : ownerPricing ? 'سعر المالك في الليلة بالجنيه *' : 'السعر بالجنيه *'}
                hint={!ownerId && adminApartment?.owner_id ? `سعر الموقع الحالي ${money(adminApartment.price_egp, 'EGP', 2)}` : undefined}>
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  step="0.01"
                  value={f.nightlyEgp}
                  onChange={(e) => set('nightlyEgp', e.target.value)}
                  placeholder="3000"
                  style={{ padding: '0.75rem 1rem' }}
                  className={`${inputClass} text-start`}
                />
              </Field>
              <Field label={ownerId ? 'سعرك في الليلة بالدولار *' : ownerPricing ? 'سعر المالك في الليلة بالدولار *' : 'السعر بالدولار *'}
                hint={!ownerId && adminApartment?.owner_id ? `سعر الموقع الحالي ${money(adminApartment.price_usd, 'USD', 2)}` : undefined}>
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  step="0.01"
                  value={f.nightlyUsd}
                  onChange={(e) => set('nightlyUsd', e.target.value)}
                  placeholder="65"
                  style={{ padding: '0.75rem 1rem' }}
                  className={`${inputClass} text-start`}
                />
              </Field>
              {!ownerPricing && (
                <Field label="تكلفة الليلة بالجنيه" hint="مخفية عن العملاء، للماليات بس">
                  <input
                    type="number"
                    dir="ltr"
                    min={0}
                    step="0.01"
                    value={f.cost_egp}
                    onChange={(e) => set('cost_egp', e.target.value)}
                    placeholder="1500"
                    style={{ padding: '0.75rem 1rem' }}
                    className={`${inputClass} text-start`}
                  />
                </Field>
              )}
            </div>

            {!ownerPricing && profit !== null && !Number.isNaN(profit) && (
              <p
                className={`rounded-xl border text-sm font-bold ${
                  profit >= 0
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-red-500/40 bg-red-500/10 text-red-300'
                }`}
                style={{ padding: '0.7rem 1rem' }}
              >
                الربح المتوقع في الليلة: {money(profit)}
              </p>
            )}
          </Section>

          <Section title="المرافق والخدمات">
            <div className="flex flex-wrap gap-2">
              {Object.entries(AMENITIES).map(([k, label]) => {
                const on = amenities.includes(k);
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleAmenity(k)}
                    style={{ padding: '0.4rem 1rem' }}
                    className={`rounded-full border text-sm font-bold transition ${
                      on
                        ? 'border-gold bg-gold text-navy '
                        : 'border-line text-muted hover:border-gold hover:text-gold-light'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}

              {customAmenities.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAmenity(a)}
                  title="اضغط للحذف"
                  style={{ padding: '0.4rem 1rem' }}
                  className="rounded-full border border-gold bg-gold/15 text-sm font-bold text-gold-light transition hover:border-red-400 hover:bg-red-500/10 hover:text-red-300"
                >
                  {a} ✕
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustom();
                  }
                }}
                placeholder="مرفق تاني (مثال: شاطئ خاص)"
                style={{ padding: '0.65rem 1rem' }}
                className={inputClass}
              />
              <button
                type="button"
                onClick={addCustom}
                style={{ padding: '0.65rem 1.25rem' }}
                className="shrink-0 rounded-xl border border-gold/50 font-bold text-gold transition hover:bg-gold hover:text-navy"
              >
                إضافة
              </button>
            </div>
          </Section>

          <Section title="الوصف">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="الوصف (عربي)">
                <textarea
                  rows={4}
                  value={f.description_ar}
                  onChange={(e) => set('description_ar', e.target.value)}
                  placeholder="اكتب وصف مختصر للشقة..."
                  style={{ padding: '0.75rem 1rem' }}
                  className={`${inputClass} resize-y`}
                />
              </Field>
              <Field label="الوصف (إنجليزي)">
                <textarea
                  rows={4}
                  dir="ltr"
                  value={f.description_en}
                  onChange={(e) => set('description_en', e.target.value)}
                  placeholder="Short description of the apartment..."
                  style={{ padding: '0.75rem 1rem' }}
                  className={`${inputClass} resize-y text-start`}
                />
              </Field>
            </div>
          </Section>

          <Section title="الصور">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images.map((url, i) => (
                <div
                  key={url}
                  className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-navy"
                >
                  <Image src={url} alt="" fill unoptimized sizes="(min-width: 640px) 33vw, 50vw" className="object-cover" />

                  {i === 0 && (
                    <span
                      className="absolute start-2 top-2 rounded-full bg-gold text-xs font-bold text-navy"
                      style={{ padding: '0.15rem 0.6rem' }}
                    >
                      الغلاف
                    </span>
                  )}

                  <div
                    className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-black/70 opacity-100 transition"
                    style={{ padding: '0.5rem' }}
                  >
                    {i !== 0 ? (
                      <button
                        type="button"
                        onClick={() => makeCover(i)}
                        className="rounded-lg bg-white/15 text-xs font-bold text-white  hover:bg-gold hover:text-navy"
                        style={{ padding: '0.25rem 0.6rem' }}
                      >
                        اجعلها الغلاف
                      </button>
                    ) : (
                      <span />
                    )}
                    <div className="flex gap-1">
                    <button type="button" aria-label={labels('moveImageLeft')} disabled={i === 0} onClick={() => moveImage(i, -1)} className="rounded-lg bg-navy text-xs text-white disabled:opacity-40" style={{ padding: '0.25rem 0.5rem' }}>←</button>
                    <button type="button" aria-label={labels('moveImageRight')} disabled={i === images.length - 1} onClick={() => moveImage(i, 1)} className="rounded-lg bg-navy text-xs text-white disabled:opacity-40" style={{ padding: '0.25rem 0.5rem' }}>→</button>
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      className="rounded-lg bg-red-500/80 text-xs font-bold text-white hover:bg-red-500"
                      style={{ padding: '0.25rem 0.6rem' }}
                    >
                      حذف
                    </button>
                    </div>
                  </div>
                </div>
              ))}

              {images.length < 10 && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading || saving}
                  className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gold/40 text-gold transition hover:border-gold hover:bg-gold/5 disabled:opacity-60"
                >
                  <span className="text-sm font-bold">
                    {uploading ? 'جاري الرفع...' : 'إضافة صور'}
                  </span>
                </button>
              )}
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              hidden
              onChange={(e) => upload(e.target.files)}
            />
            <p className="text-xs text-muted">
              {labels('imageUploadHint')}
            </p>
          </Section>

          <button
            type="button"
            role="switch"
            aria-checked={f.active}
            onClick={() => set('active', !f.active)}
            className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-navy/50 text-start transition hover:border-gold/60"
            style={{ padding: '1rem 1.25rem' }}
          >
            <span className="flex flex-col gap-0.5">
              <span className="font-bold text-white">إظهار الشقة في الموقع</span>
              <span className="text-sm text-muted">
                {f.active ? 'ظاهرة للعملاء ويقدروا يحجزوها' : 'مخفية، مش هتظهر للعملاء'}
              </span>
            </span>
            <span
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                f.active ? 'bg-gold' : 'bg-line'
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  f.active ? 'right-1' : 'right-6'
                }`}
              />
            </span>
          </button>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-500/40 bg-red-500/10 text-center text-sm text-red-300"
              style={{ padding: '0.75rem 1rem' }}
            >
              {error}
            </p>
          )}
        </div>

        {/* ----- الأزرار ----- */}
        <div
          className="flex flex-col-reverse gap-3 border-t border-line bg-navy-light sm:flex-row sm:justify-end"
          style={{ padding: '1rem 1.25rem' }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={saving || uploading}
            style={{ padding: '0.75rem 1.75rem' }}
            className="rounded-xl border border-line font-bold text-muted transition hover:border-gold hover:text-gold-light"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving || uploading}
            style={{ padding: '0.75rem 2rem' }}
            className="rounded-xl bg-gold font-bold text-navy transition   disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'جاري الحفظ...' : isEdit ? 'حفظ التعديلات' : 'إضافة الشقة'}
          </button>
        </div>
      </form>
    </div>
  );
}
