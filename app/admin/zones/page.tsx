'use client';

import { AdminZones as t } from '@/messages/ar.json';
import { useEffect, useState, type FormEvent } from 'react';

type Zone = {
  id: string; name_ar: string; name_en: string; fee_egp: number; fee_usd: number; sort_order: number; active: boolean;
};
const empty: Omit<Zone, 'id'> = { name_ar: '', name_en: '', fee_egp: 0, fee_usd: 0, sort_order: 0, active: false };
const spacing = { padding: '0.6rem 0.85rem' };
const field = 'w-full rounded-xl border border-line bg-navy text-white focus:border-gold focus:outline-none';
const outline = 'rounded-xl border border-line text-gold-light hover:border-gold disabled:opacity-50';
const gold = 'rounded-xl bg-gold font-bold text-navy hover:bg-gold-light disabled:opacity-50';

async function mutate(payload: object) {
  const response = await fetch('/api/admin/zones', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
}

export default function ZonesPage() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [draft, setDraft] = useState<Omit<Zone, 'id'>>(empty);
  const [editing, setEditing] = useState<string>();
  const [pendingDelete, setPendingDelete] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    try {
      const response = await fetch('/api/admin/zones');
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setZones(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.loadError);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void Promise.resolve().then(load); }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = { ...draft, name_ar: draft.name_ar.trim(), name_en: draft.name_en.trim() };
    if (!payload.name_ar || !payload.name_en) {
      setError(t.nameRequired);
      return;
    }
    setError('');
    setBusy(true);
    try {
      await mutate({ ...payload, id: editing, action: 'save' });
      setDraft(empty);
      setEditing(undefined);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.saveError);
    } finally {
      setBusy(false);
    }
  }

  async function change(zone: Zone, remove: boolean) {
    setError('');
    setBusy(true);
    try {
      await mutate({ id: zone.id, action: remove ? 'delete' : 'toggle', active: !zone.active });
      if (remove && editing === zone.id) { setEditing(undefined); setDraft(empty); }
      if (!remove && editing === zone.id) setDraft((current) => ({ ...current, active: !zone.active }));
      setPendingDelete(undefined);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.updateError);
    } finally {
      setBusy(false);
    }
  }

  return <main dir="rtl" className="grid gap-5">
    <h1 className="text-2xl font-bold text-gold">{t.title}</h1>
    {error && <p role="alert" className="break-words rounded-xl border border-line text-gold-light" style={spacing}>{error}</p>}
    <form onSubmit={save} className="grid gap-3 rounded-2xl border border-line bg-navy-light" style={{ padding: '1rem' }}>
      <h2 className="font-bold text-gold">{editing ? t.editTitle : t.addTitle}</h2>
      <fieldset disabled={busy || loading} className="grid gap-3 sm:grid-cols-2">
        {([['name_ar', t.nameAr], ['name_en', t.nameEn]] as const).map(([key, label]) =>
          <label key={key} className="grid gap-1">{label}
            <input style={spacing} className={field} required maxLength={120} value={draft[key]} dir={key === 'name_en' ? 'ltr' : 'rtl'}
              onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} />
          </label>)}
        {([['fee_egp', t.feeEgp], ['fee_usd', t.feeUsd], ['sort_order', t.sort]] as const).map(([key, label]) =>
          <label key={key} className="grid gap-1">{label}
            <input style={spacing} className={field} required type="number" min={0} step={key === 'sort_order' ? 1 : '0.01'} value={draft[key]}
              onChange={(event) => setDraft({ ...draft, [key]: Number(event.target.value) })} />
          </label>)}
        <label className="flex items-center gap-2">
          <input type="checkbox" className="accent-gold" checked={draft.active} onChange={(event) => setDraft({ ...draft, active: event.target.checked })} /> مفعّلة
        </label>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button className={gold} style={spacing} disabled={busy || loading}>{editing ? t.save : t.add}</button>
        {editing && <button type="button" className={outline} style={spacing} disabled={busy}
          onClick={() => { setEditing(undefined); setDraft(empty); setError(''); }}>{t.cancel}</button>}
      </div>
    </form>
    {loading ? <p role="status" className="text-muted">{t.loading}</p> : !zones.length ? <p className="text-muted">{t.empty}</p> : null}
    {zones.map((zone) => <article key={zone.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-navy-light" style={{ padding: '1rem' }}>
      <div className="grid gap-1">
        <h2 className="font-bold">{zone.name_ar} · <span lang="en" dir="ltr">{zone.name_en}</span></h2>
        <p className="text-sm text-muted">{zone.fee_egp} {t.egp} · {zone.fee_usd} {t.usd} · {zone.active ? t.active : t.inactive} · {t.sortLabel} {zone.sort_order}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={outline} style={spacing} disabled={busy} onClick={() => {
          const { name_ar, name_en, fee_egp, fee_usd, sort_order, active } = zone;
          setEditing(zone.id); setDraft({ name_ar, name_en, fee_egp, fee_usd, sort_order, active }); setError('');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}>{t.edit}</button>
        <button type="button" className={outline} style={spacing} disabled={busy} onClick={() => void change(zone, false)}>{zone.active ? t.disable : t.enable}</button>
        {pendingDelete === zone.id ? <>
          <button type="button" className={gold} style={spacing} disabled={busy} onClick={() => void change(zone, true)}>{t.confirmDelete}</button>
          <button type="button" className={outline} style={spacing} disabled={busy} onClick={() => setPendingDelete(undefined)}>{t.cancel}</button>
        </> : <button type="button" className={outline} style={spacing} disabled={busy} onClick={() => setPendingDelete(zone.id)}>{t.delete}</button>}
      </div>
    </article>)}
  </main>;
}
