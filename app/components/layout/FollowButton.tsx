'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SocialChannelLinks } from './SocialLinks';

export default function FollowButton({ booking }: { booking: boolean }) {
  const t = useTranslations('Social');
  const panelId = useId();
  const container = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      setOpen(false);
      toggle.current?.focus();
    }

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    const root = container.current;
    if (!booking || !root) return;

    let bar: HTMLElement | null = null;
    const measure = () => {
      root.style.setProperty('--booking-bar-height', `${bar?.getBoundingClientRect().height ?? 0}px`);
    };
    const resize = new ResizeObserver(measure);
    const findBar = () => {
      const current = document.querySelector<HTMLElement>('[data-booking-actions]');
      if (bar === current) return;
      resize.disconnect();
      bar = current;
      if (bar) resize.observe(bar);
      measure();
    };

    findBar();
    measure();
    const mutation = new MutationObserver(findBar);
    mutation.observe(document.body, { childList: true, subtree: true });
    return () => {
      mutation.disconnect();
      resize.disconnect();
    };
  }, [booking]);

  const label = t('follow');
  return (
    <div ref={container}
      className="fixed end-4 z-40 [--follow-bottom:calc(16px+max(env(safe-area-inset-bottom),var(--booking-bar-height,0px)))] bottom-(--follow-bottom)"
      style={booking ? { '--booking-bar-height': '8rem' } as React.CSSProperties : undefined}>
      <button ref={toggle} type="button" aria-label={label} aria-expanded={open} aria-controls={panelId}
        onClick={() => setOpen((expanded) => !expanded)}
        className="min-h-11 rounded-full bg-gold text-sm font-bold text-navy shadow-lg transition hover:bg-gold-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        style={{ padding: '0.625rem 1rem' }}>
        {label}
      </button>
      <nav id={panelId} hidden={!open} aria-label={label}
        className="absolute end-0 bottom-full w-44 max-h-[calc(100dvh-var(--follow-bottom)-3.5rem)] overflow-y-auto rounded-2xl border border-gold bg-navy-light shadow-xl motion-safe:animate-[fadeIn_180ms_ease-out_both]"
        style={{ marginBlockEnd: '0.5rem', padding: '0.375rem' }}>
        {open && <SocialChannelLinks />}
      </nav>
    </div>
  );
}
