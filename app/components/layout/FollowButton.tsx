'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SocialIcon } from './SocialLinks';
import { socialAccounts, whatsapp } from '@/app/lib/site';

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
  const channels = ['whatsapp', 'instagram', 'tiktok', 'facebook', 'snapchat'] as const;
  return (
    <div ref={container}
      className="fixed end-4 z-40 [--follow-bottom:calc(16px+max(env(safe-area-inset-bottom),var(--booking-bar-height,0px)))] bottom-(--follow-bottom)"
      style={booking ? { '--booking-bar-height': '8rem' } as React.CSSProperties : undefined}>
      <button ref={toggle} type="button" aria-label={label} aria-expanded={open} aria-controls={panelId}
        onClick={() => setOpen((expanded) => !expanded)}
        className="grid h-[52px] w-[52px] place-items-center rounded-full bg-gold text-navy transition hover:bg-gold-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        style={{ marginBlockEnd: '0.5rem' }}>
        <span className={`text-3xl leading-none transition-transform duration-200 ${open ? 'rotate-45' : ''}`} aria-hidden="true">+</span>
      </button>
      <nav id={panelId} aria-label={label} className="absolute bottom-full end-0 flex flex-col gap-2" style={{ marginBlockEnd: '0.75rem' }}>
        {channels.map((channel, index) => <a key={channel} href={channel === 'whatsapp' ? whatsapp : socialAccounts[channel]}
          target="_blank" rel="noopener noreferrer" aria-label={channel === 'whatsapp' ? t('whatsapp') : channel[0].toUpperCase() + channel.slice(1)}
          tabIndex={open ? 0 : -1} aria-hidden={!open}
          className={`grid h-11 w-11 place-items-center rounded-full border border-gold bg-navy-light text-gold-light transition-all duration-200 hover:bg-navy focus-visible:outline-2 focus-visible:outline-gold ${open ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`}
          style={{ transitionDelay: open ? `${index * 45}ms` : `${(4 - index) * 30}ms` }}>
          <SocialIcon channel={channel} />
        </a>)}
      </nav>
    </div>
  );
}
