'use client';

import { useId, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { airportFromName, airportLabel, airports, findAirport, type AirportChoice } from '@/app/lib/airports';

const spacing = { padding: '0.7rem 0.9rem' };
const field = 'w-full min-w-0 rounded-xl border border-line bg-navy text-white focus:border-gold focus:outline-none';

export default function AirportSelect({ label, name, choice, onChange }: {
  label: string;
  name: string;
  choice?: AirportChoice | null;
  onChange: (choice: AirportChoice, name: string) => void;
}) {
  const t = useTranslations('Order');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const airport = choice === 'other' ? undefined : findAirport(choice) ?? airportFromName(name);
  const selected = airport?.code ?? (choice === 'other' || name ? 'other' : undefined);
  const selectedLabel = airport ? airportLabel(airport, locale) : selected ? t('otherAirport') : '';
  const search = query.trim().toLowerCase();
  const options = [
    ...airports.filter((entry) => [entry.code, entry.name_ar, entry.name_en].some((value) => value.toLowerCase().includes(search)))
      .map((entry) => ({ code: entry.code, label: airportLabel(entry, locale), name: airportLabel(entry, 'ar') })),
    { code: 'other', label: t('otherAirport'), name: selected === 'other' ? name : '' },
  ] as const;

  function show() {
    if (open) return;
    setOpen(true);
    setQuery('');
    setActive(-1);
  }

  function select(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.code, option.name);
    setOpen(false);
  }

  return <div className="grid gap-2">
    <label htmlFor={id} className="text-sm font-bold">{label}</label>
    <div className="relative">
      <input id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-required="true" autoComplete="off" className={field} style={spacing}
        value={open ? query : selectedLabel} placeholder={selectedLabel || t('searchAirport')}
        onFocus={show} onClick={show} onBlur={() => setOpen(false)}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(-1); }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            setOpen(false);
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const next = !open || active < 0 ? (event.key === 'ArrowDown' ? 0 : (open ? options.length - 1 : airports.length))
              : Math.max(0, Math.min(options.length - 1, active + (event.key === 'ArrowDown' ? 1 : -1)));
            show();
            setActive(next);
            if (open) document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
          } else if (event.key === 'Enter' && open) {
            event.preventDefault();
            if (active >= 0) select(active);
          }
        }} />
      <ul id={listId} role="listbox" aria-label={label} hidden={!open}
        className="absolute inset-x-0 top-full z-20 max-h-64 overflow-y-auto rounded-xl border border-line bg-navy shadow-lg">
        {options.map((option, index) => <li key={option.code} id={`${listId}-${index}`} role="option"
          aria-selected={option.code === selected} style={spacing}
          className={`cursor-pointer border-b border-line last:border-b-0 ${index === active ? 'bg-gold/20' : 'hover:bg-gold/10'}`}
          onMouseDown={(event) => event.preventDefault()} onClick={() => select(index)}>
          <bdi>{option.label}</bdi>
        </li>)}
      </ul>
    </div>
    {selected === 'other' && <label className="grid gap-2 text-sm font-bold">
      {t('otherAirportName')}
      <input required value={name} maxLength={200} className={field} style={spacing}
        onChange={(event) => onChange('other', event.target.value)} />
    </label>}
  </div>;
}
