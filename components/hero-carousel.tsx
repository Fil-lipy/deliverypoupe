'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, QrCode } from 'lucide-react';

interface Banner { id: string; title: string; subtitle?: string | null; imageUrl?: string | null; linkUrl?: string | null; bgColor?: string | null; textColor?: string | null }

// Slide padrão (quando o admin ainda não cadastrou banners): promo da própria operação.
const DEFAULT_SLIDE: Banner = {
  id: '_default', title: 'Retire grátis em ~30 min', subtitle: 'Peça pelo site e retire na loja. Pague no Pix.',
  bgColor: '#CD0301', textColor: '#FFFFFF', linkUrl: '/ofertas',
};

export function HeroCarousel({ banners }: { banners: Banner[] }) {
  const slides = banners && banners.length > 0 ? banners : [DEFAULT_SLIDE];
  const [i, setI] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const t = setInterval(() => setI((p) => (p + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [slides.length]);

  const b = slides[Math.min(i, slides.length - 1)];
  const isDefault = b.id === '_default';

  const inner = (
    <div
      className="relative h-40 md:h-56 rounded-2xl overflow-hidden flex items-center px-6"
      style={{ backgroundColor: b.bgColor || '#CD0301', color: b.textColor || '#FFFFFF' }}
    >
      {b.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={b.imageUrl} alt={b.title} className="absolute inset-0 w-full h-full object-cover" />
      )}
      <div className="relative z-10 max-w-[80%]">
        <p className="text-xl md:text-2xl font-extrabold leading-tight">{b.title}</p>
        {b.subtitle && <p className="text-sm md:text-base opacity-90 mt-1">{b.subtitle}</p>}
        {isDefault && (
          <div className="mt-3 flex gap-3 text-xs md:text-sm font-semibold">
            <span className="inline-flex items-center gap-1.5 bg-white/15 rounded-full px-3 py-1"><Clock size={14} /> 30 min</span>
            <span className="inline-flex items-center gap-1.5 bg-white/15 rounded-full px-3 py-1"><QrCode size={14} /> Pix</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <section className="pt-4">
      {b.linkUrl ? <Link href={b.linkUrl}>{inner}</Link> : inner}
      {slides.length > 1 && (
        <div className="flex justify-center gap-1.5 mt-2.5">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              aria-label={`Ir para o banner ${idx + 1}`}
              onClick={() => setI(idx)}
              className={`h-1.5 rounded-full transition-all ${idx === i ? 'w-5 bg-[#CD0301]' : 'w-1.5 bg-gray-300'}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
