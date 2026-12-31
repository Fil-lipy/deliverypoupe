'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { CustomerHeader } from '@/components/customer-header';
import { BottomNav } from '@/components/bottom-nav';
import { CustomerFooter } from '@/components/customer-footer';
import { ProductCard } from '@/components/product-card';
import { LoadingSpinner } from '@/components/loading-spinner';
import { useCart } from '@/hooks/use-cart';
import Link from 'next/link';
import { Pill, Sparkles, Bath, Baby, Dumbbell, ShoppingBag, Home, Package, Tag, ArrowRight, Clock, Stethoscope, QrCode } from 'lucide-react';
import { gtmViewItemList } from '@/lib/gtm';

const categoryIcons: Record<string, any> = {
  'medicamentos-e-saude': Pill,
  'beleza-e-cosmeticos': Sparkles,
  'higiene-pessoal-e-cuidados-corporais': Bath,
  'vitaminas-suplementos-e-nutraceuticos': Dumbbell,
  'maternidade-e-infantil': Baby,
  'alimentacao-e-conveniencia': ShoppingBag,
  'produtos-domesticos-e-utilidades': Home,
  outros: Package,
};

export default function HomePage() {
  const { data: session } = useSession() || {};
  const { cart, addToCart, updateItemQuantity, getProductQuantity, getItemByProductId, totalItems } = useCart();
  const [categories, setCategories] = useState<any[]>([]);
  const [promoProducts, setPromoProducts] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/categories').then(r => r.json()),
      fetch('/api/products?promo=true&limit=10').then(r => r.json()),
      fetch('/api/products?limit=20').then(r => r.json()),
      fetch('/api/banners').then(r => r.json()),
    ]).then(([cats, promo, all, bnr]) => {
      setCategories(Array.isArray(cats) ? cats : []);
      setPromoProducts(promo?.products ?? []);
      setAllProducts(all?.products ?? []);
      setBanners(bnr?.banners ?? []);
    }).finally(() => setLoading(false));
  }, []);

  // GTM: view_item_list para ofertas e todos os produtos
  useEffect(() => {
    if (!loading) {
      if (promoProducts.length > 0) gtmViewItemList(promoProducts, 'Ofertas da semana');
      if (allProducts.length > 0) gtmViewItemList(allProducts, 'Todos os produtos');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const heroBanners = banners.filter((b: any) => b?.position === 'home_hero');
  const promoBanners = banners.filter((b: any) => b?.position === 'home_promo');

  const userName = (session?.user as any)?.name?.split(' ')?.[0] ?? '';

  const handleAddToCart = async (productId: string) => {
    await addToCart(productId);
  };

  const handleUpdateQty = async (productId: string, qty: number) => {
    const item = getItemByProductId(productId);
    if (item) await updateItemQuantity(item.id, qty);
  };

  if (loading) return (
    <div className="min-h-screen bg-white">
      <CustomerHeader cartCount={0} userName={userName} />
      <LoadingSpinner />
    </div>
  );

  return (
    <div className="min-h-screen bg-white pb-20 md:pb-8">
      <CustomerHeader cartCount={totalItems} userName={userName} />

      {/* Faixa de confiança (direção "Confiança Clínica") */}
      <div className="border-b border-gray-100 bg-[#FAFAFA]">
        <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2 text-[11px] md:text-sm text-[#444444]">
          <span className="flex items-center gap-1.5"><Clock size={15} className="text-[#CD0301]" /> Retire em ~30 min</span>
          <span className="flex items-center gap-1.5"><Stethoscope size={15} className="text-[#CD0301]" /> Farmacêutico</span>
          <span className="flex items-center gap-1.5"><QrCode size={15} className="text-[#CD0301]" /> Pague no Pix</span>
        </div>
      </div>

      {/* Hero limpo: branco, vermelho só como acento */}
      <div className="max-w-5xl mx-auto px-4 pt-5 pb-1">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A]">Olá, {userName || 'visitante'}!</h1>
            <p className="text-sm text-[#666666] mt-1">Medicamentos, higiene e beleza com retirada rápida na loja.</p>
          </div>
          <Link href="/ofertas" className="hidden sm:inline-flex items-center gap-1.5 text-[#CD0301] text-sm font-semibold hover:underline shrink-0">
            <Tag size={16} /> Ver ofertas
          </Link>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4">
        {/* Custom hero banners */}
        {heroBanners.length > 0 && (
          <section className="pt-4">
            <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1 -mx-4 px-4">
              {heroBanners.map((b: any) => {
                const inner = (
                  <div className="relative min-w-[280px] md:min-w-[360px] h-32 rounded-xl overflow-hidden flex items-center px-5 flex-shrink-0" style={{ backgroundColor: b.bgColor, color: b.textColor }}>
                    {b.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={b.imageUrl} alt={b.title} className="absolute inset-0 w-full h-full object-cover" />
                    )}
                    <div className="relative z-10">
                      <p className="font-bold text-lg leading-tight">{b.title}</p>
                      {b.subtitle && <p className="text-sm opacity-90 mt-0.5">{b.subtitle}</p>}
                    </div>
                  </div>
                );
                return b.linkUrl ? <Link key={b.id} href={b.linkUrl}>{inner}</Link> : <div key={b.id}>{inner}</div>;
              })}
            </div>
          </section>
        )}

        {/* Categories Grid */}
        <section className="py-6">
          <h2 className="text-lg font-bold text-[#1A1A1A] mb-4">Categorias</h2>
          <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
            {(categories ?? []).map((cat: any) => {
              const IconComp = categoryIcons[cat?.slug] ?? Package;
              return (
                <Link key={cat?.id} href={`/categoria/${cat?.slug}`} className="flex flex-col items-center gap-1.5 p-3 bg-white border border-gray-100 rounded-xl hover:border-[#CD0301]/30 hover:bg-[#FFF8F8] transition">
                  <IconComp size={24} className="text-[#CD0301]" strokeWidth={1.75} />
                  <span className="text-[11px] font-medium text-[#1A1A1A] text-center leading-tight">{cat?.name}</span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Promo Products */}
        {(promoProducts ?? []).length > 0 && (
          <section className="py-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#1A1A1A]">Ofertas da semana</h2>
              <Link href="/ofertas" className="text-[#CD0301] text-sm font-medium flex items-center gap-1 hover:underline">
                Ver todas <ArrowRight size={14} />
              </Link>
            </div>
            <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-2 -mx-4 px-4">
              {(promoProducts ?? []).map((p: any) => (
                <div key={p?.id} className="min-w-[160px] max-w-[180px] flex-shrink-0">
                  <ProductCard product={p} cartQuantity={getProductQuantity(p?.id)} onAddToCart={handleAddToCart} onUpdateQuantity={handleUpdateQty} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Promo banners (from admin) — só aparecem quando cadastrados no admin */}
        {promoBanners.length > 0 && (
          <div className="grid gap-3 my-4">
            {promoBanners.map((b: any) => {
              const inner = (
                <div className="relative rounded-xl p-4 flex items-center gap-3 overflow-hidden" style={{ backgroundColor: b.bgColor, color: b.textColor }}>
                  {b.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={b.imageUrl} alt={b.title} className="absolute inset-0 w-full h-full object-cover opacity-90" />
                  )}
                  <Tag size={24} className="flex-shrink-0 relative z-10" />
                  <div className="relative z-10">
                    <p className="font-bold text-sm">{b.title}</p>
                    {b.subtitle && <p className="text-xs opacity-80">{b.subtitle}</p>}
                  </div>
                </div>
              );
              return b.linkUrl ? <Link key={b.id} href={b.linkUrl}>{inner}</Link> : <div key={b.id}>{inner}</div>;
            })}
          </div>
        )}

        {/* All Products */}
        <section className="py-4">
          <h2 className="text-lg font-bold text-[#1A1A1A] mb-4">Todos os produtos</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {(allProducts ?? []).map((p: any) => (
              <ProductCard key={p?.id} product={p} cartQuantity={getProductQuantity(p?.id)} onAddToCart={handleAddToCart} onUpdateQuantity={handleUpdateQty} />
            ))}
          </div>
        </section>
      </div>

      <CustomerFooter />
      <BottomNav cartCount={totalItems} />
    </div>
  );
}
