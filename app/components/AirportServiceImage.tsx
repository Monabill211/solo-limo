import Image from 'next/image';

export default function AirportServiceImage({ src, name }: { src?: string | null; name: string }) {
  if (!src) return null;
  return (
    <div className="relative aspect-video w-full shrink-0 overflow-hidden">
      <Image src={src} alt={name} fill unoptimized sizes="(min-width: 768px) 360px, 100vw" className="object-cover" />
    </div>
  );
}
