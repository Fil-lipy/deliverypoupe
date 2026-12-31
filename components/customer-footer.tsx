'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, Clock, MessageCircle, Mail } from 'lucide-react';

type Legal = { cnpj?: string; farmaceutico_rt?: string; crf?: string; sac?: string; email?: string };

export function CustomerFooter() {
  const [loja, setLoja] = useState<{ store_name?: string; store_address?: string; store_hours?: string; whatsapp_number?: string; legal?: Legal }>({});

  useEffect(() => {
    fetch('/api/settings/public').then(r => r.json()).then(setLoja).catch(() => {});
  }, []);

  const wa = (loja.whatsapp_number || '').replace(/\D/g, '');
  const legal = loja.legal || {};
  const year = new Date().getFullYear();

  return (
    <footer className="mt-8 border-t border-gray-100 bg-[#FAFAFA]">
      <div className="max-w-5xl mx-auto px-4 py-8 grid gap-6 sm:grid-cols-3 text-sm">
        <div>
          <p className="font-bold text-[#CD0301]">Poupefarma</p>
          <p className="text-xs text-[#666666] mt-1 leading-relaxed">Sua farmácia com retirada rápida em Parauapebas/PA.</p>
        </div>

        <div className="space-y-1.5 text-[#444444]">
          <p className="font-semibold text-[#1A1A1A]">A loja</p>
          {loja.store_name && <p className="text-xs flex items-start gap-1.5"><MapPin size={14} className="text-[#CD0301] mt-0.5 shrink-0" /> {loja.store_name}{loja.store_address ? ` — ${loja.store_address}` : ''}</p>}
          {loja.store_hours && <p className="text-xs flex items-center gap-1.5"><Clock size={14} className="text-[#CD0301] shrink-0" /> {loja.store_hours}</p>}
          {wa && <a href={`https://wa.me/${wa}`} className="text-xs flex items-center gap-1.5 text-[#CD0301] hover:underline"><MessageCircle size={14} /> Falar no WhatsApp</a>}
          {legal.sac && <p className="text-xs">SAC: {legal.sac}</p>}
          {legal.email && <a href={`mailto:${legal.email}`} className="text-xs flex items-center gap-1.5 text-[#444444] hover:text-[#CD0301]"><Mail size={14} /> {legal.email}</a>}
        </div>

        <div className="space-y-1.5">
          <p className="font-semibold text-[#1A1A1A]">Navegar</p>
          <Link href="/categorias" className="block text-xs text-[#444444] hover:text-[#CD0301]">Categorias</Link>
          <Link href="/ofertas" className="block text-xs text-[#444444] hover:text-[#CD0301]">Ofertas</Link>
          <Link href="/conta/pedidos" className="block text-xs text-[#444444] hover:text-[#CD0301]">Meus pedidos</Link>
          <Link href="/favoritos" className="block text-xs text-[#444444] hover:text-[#CD0301]">Favoritos</Link>
        </div>
      </div>

      <div className="border-t border-gray-100">
        <div className="max-w-5xl mx-auto px-4 py-3 text-[11px] text-[#888888] flex flex-wrap gap-x-3 gap-y-1">
          <span>© {year} Poupefarma</span>
          {legal.cnpj && <span>· CNPJ {legal.cnpj}</span>}
          {legal.farmaceutico_rt && <span>· Farmacêutico(a) responsável: {legal.farmaceutico_rt}{legal.crf ? ` (${legal.crf})` : ''}</span>}
          <span>· Parauapebas/PA</span>
        </div>
      </div>
    </footer>
  );
}
