'use client';

import Image from 'next/image';
import { t } from './ar';

const singleImageTypes = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;

export function singleImageError(file: File) {
  if (!Object.hasOwn(singleImageTypes, file.type)) return t('imageTypeError');
  if (!file.size || file.size > 5 * 1024 * 1024) return t('imageSizeError');
  return '';
}

export default function SingleImageField({ url, alt, disabled, onSelect, onRemove }: {
  url: string | null;
  alt: string;
  disabled?: boolean;
  onSelect: (file: File) => void;
  onRemove: () => void;
}) {
  const button = 'rounded-xl border border-line text-sm font-bold text-gold-light disabled:opacity-50';
  const spacing = { padding: '0.5rem 0.75rem' };

  return (
    <div className="grid gap-3">
      {url && <div className="relative aspect-[16/7] w-full max-w-sm overflow-hidden rounded-lg bg-navy">
        <Image src={url} alt={alt} fill unoptimized sizes="384px" className="object-cover" />
      </div>}
      <div className="flex flex-wrap gap-2">
        <label className={`${button} cursor-pointer focus-within:ring-2 focus-within:ring-gold ${disabled ? 'opacity-50' : ''}`} style={spacing}>
          {t(url ? 'imageReplace' : 'imageUpload')}
          <input type="file" className="sr-only" accept={Object.keys(singleImageTypes).join(',')}
            disabled={disabled} onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) onSelect(file);
            }} />
        </label>
        {url && <button type="button" className={button} style={spacing} disabled={disabled} onClick={onRemove}>{t('imageRemove')}</button>}
      </div>
    </div>
  );
}
