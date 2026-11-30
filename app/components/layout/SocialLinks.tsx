import type { ComponentPropsWithoutRef } from 'react';
import { useTranslations } from 'next-intl';
import { socialAccounts, whatsapp } from '@/app/lib/site';

const accountNames = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  snapchat: 'Snapchat',
} as const;
type Account = keyof typeof socialAccounts;
type Channel = Account | 'whatsapp';
const accounts = Object.keys(socialAccounts) as Account[];

const icons = {
  instagram: <>
    <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <path d="M17.5 6.5h.01" />
  </>,
  tiktok: <path d="M14.5 3v12.5a4.5 4.5 0 1 1-4.5-4.5v3a1.5 1.5 0 1 0 1.5 1.5V3zm0 0c.4 3 2.4 4.9 5.5 5v3a8.3 8.3 0 0 1-5.5-2" />,
  facebook: <path d="M18 3h-3a5 5 0 0 0-5 5v3H7v4h3v6h4v-6h3l1-4h-4V8a1 1 0 0 1 1-1h3Z" />,
  snapchat: <path d="M12 3c-2.6 0-4.3 2-4.3 4.7v2.7l-1.9-.6c-.7-.2-1.2.8-.6 1.2l2.1 1.3c-.8 2-2.5 3.1-4.1 3.6.4 1.1 1.6 1.4 3 1.6l.4 1.3c.8 0 1.8-.3 2.7.2l1.2.8a2.7 2.7 0 0 0 3 0l1.2-.8c.9-.5 1.9-.2 2.7-.2l.4-1.3c1.4-.2 2.6-.5 3-1.6-1.6-.5-3.3-1.6-4.1-3.6l2.1-1.3c.6-.4.1-1.4-.6-1.2l-1.9.6V7.7C16.3 5 14.6 3 12 3Z" />,
  whatsapp: <>
    <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    <path d="M9 10c.5 2 2 3.5 4 4l1.3-1.2 2 1-.5 1.3c-2.8.6-6.3-2.9-6.8-6.1l1.3-.5 1 2z" />
  </>,
};

export function SocialIcon({ channel, className = 'h-5 w-5' }: { channel: Channel; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}>
      {icons[channel]}
    </svg>
  );
}

export function SocialIconLinks({ className }: { className: string }) {
  return accounts.map((channel) => (
    <a key={channel} href={socialAccounts[channel]} target="_blank" rel="noopener noreferrer"
      aria-label={accountNames[channel]} className={className}>
      <SocialIcon channel={channel} />
    </a>
  ));
}

export function SocialChannelLinks() {
  const t = useTranslations('Social');
  const channels = ['whatsapp', ...accounts] as const;

  return channels.map((channel) => (
    <a key={channel} href={channel === 'whatsapp' ? whatsapp : socialAccounts[channel]}
      target="_blank" rel="noopener noreferrer" aria-label={t(channel)}
      className="flex min-h-11 items-center gap-3 rounded-lg text-sm font-semibold text-gold-light transition hover:bg-navy hover:text-gold focus-visible:outline-2 focus-visible:outline-gold"
      style={{ padding: '0.5rem 0.75rem' }}>
      <SocialIcon channel={channel} />
      {t(channel)}
    </a>
  ));
}

type WhatsAppLinkProps = Omit<ComponentPropsWithoutRef<'a'>, 'target' | 'rel' | 'aria-label'>;

export function WhatsAppLink({ href = whatsapp, ...props }: WhatsAppLinkProps) {
  const t = useTranslations('Social');
  return <a {...props} href={href} target="_blank" rel="noopener noreferrer" aria-label={t('whatsapp')} />;
}
