'use client';

import { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';

export interface Filters {
  sort: string; brand: string; priceMin: string; priceMax: string;
  inStock: boolean; promo: boolean; receita: '' | 'com' | 'sem';
}
export const defaultFilters: Filters = { sort: 'relevance', brand: '', priceMin: '', priceMax: '', inStock: false, promo: false, receita: '' };

/** Monta a query string dos filtros para /api/products. */
export function filtersToParams(f: Filters, params: URLSearchParams) {
  if (f.promo) params.set('promo', 'true');
  if (f.inStock) params.set('inStock', 'true');
  if (f.brand) params.set('brand', f.brand);
  const mn = Number(String(f.priceMin).replace(',', '.'));
  const mx = Number(String(f.priceMax).replace(',', '.'));
  if (f.priceMin !== '' && Number.isFinite(mn)) params.set('priceMin', String(mn));
  if (f.priceMax !== '' && Number.isFinite(mx)) params.set('priceMax', String(mx));
  if (f.receita) params.set('receita', f.receita);
  params.set('sort', f.sort);
}

export function CatalogFilters({ facetContext, value, onChange }: {
  facetContext: { q?: string; categoryId?: string };
  value: Filters;
  onChange: (patch: Partial<Filters>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [brands, setBrands] = useState<{ name: string; count: number }[]>([]);
  const [price, setPrice] = useState<{ min: number; max: number }>({ min: 0, max: 0 });

  useEffect(() => {
    const p = new URLSearchParams();
    if (facetContext.q) p.set('q', facetContext.q);
    if (facetContext.categoryId) p.set('categoryId', facetContext.categoryId);
    fetch(`/api/products/facets?${p}`).then(r => r.json())
      .then(d => { setBrands(d.brands || []); setPrice({ min: d.priceMin || 0, max: d.priceMax || 0 }); })
      .catch(() => {});
  }, [facetContext.q, facetContext.categoryId]);

  const activeCount = [value.brand, value.priceMin, value.priceMax, value.inStock, value.promo, value.receita].filter(Boolean).length;

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => setOpen(o => !o)} className="inline-flex items-center gap-1.5 text-sm border border-gray-200 rounded-lg px-3 py-2 hover:bg-gray-50">
          <SlidersHorizontal size={15} /> Filtros
          {activeCount > 0 && <span className="bg-[#CD0301] text-white text-[10px] font-bold rounded-full px-1.5 py-0.5">{activeCount}</span>}
        </button>
        <select value={value.sort} onChange={e => onChange({ sort: e.target.value })} className="text-sm border border-gray-200 rounded-lg px-3 py-2">
          <option value="relevance">Relevância</option>
          <option value="price_asc">Menor preço</option>
          <option value="price_desc">Maior preço</option>
          <option value="discount">Maior desconto</option>
          <option value="name">Nome (A-Z)</option>
        </select>
        <label className="flex items-center gap-1.5 text-sm cursor-pointer ml-1">
          <input type="checkbox" checked={value.inStock} onChange={e => onChange({ inStock: e.target.checked })} className="accent-[#CD0301]" /> Em estoque
        </label>
      </div>

      {open && (
        <div className="mt-2 border border-gray-100 rounded-xl p-4 space-y-3 bg-white">
          <div>
            <p className="text-xs font-semibold text-[#666666] mb-1.5">Preço {price.max > 0 && <span className="font-normal text-[#999]">(R$ {price.min}–{price.max})</span>}</p>
            <div className="flex items-center gap-2">
              <input type="number" inputMode="decimal" placeholder="mín" value={value.priceMin} onChange={e => onChange({ priceMin: e.target.value })} className="w-24 text-sm border border-gray-200 rounded-lg px-2.5 py-1.5" />
              <span className="text-gray-400">—</span>
              <input type="number" inputMode="decimal" placeholder="máx" value={value.priceMax} onChange={e => onChange({ priceMax: e.target.value })} className="w-24 text-sm border border-gray-200 rounded-lg px-2.5 py-1.5" />
            </div>
          </div>

          {brands.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[#666666] mb-1.5">Marca</p>
              <select value={value.brand} onChange={e => onChange({ brand: e.target.value })} className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2">
                <option value="">Todas as marcas</option>
                {brands.map(b => <option key={b.name} value={b.name}>{b.name} ({b.count})</option>)}
              </select>
            </div>
          )}

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-1.5 text-sm cursor-pointer"><input type="checkbox" checked={value.promo} onChange={e => onChange({ promo: e.target.checked })} className="accent-[#CD0301]" /> Em promoção</label>
            <label className="flex items-center gap-1.5 text-sm cursor-pointer"><input type="checkbox" checked={value.receita === 'sem'} onChange={e => onChange({ receita: e.target.checked ? 'sem' : '' })} className="accent-[#CD0301]" /> Sem receita</label>
          </div>

          {activeCount > 0 && (
            <button onClick={() => onChange({ ...defaultFilters, sort: value.sort })} className="text-xs text-[#CD0301] font-semibold hover:underline">Limpar filtros</button>
          )}
        </div>
      )}
    </div>
  );
}
