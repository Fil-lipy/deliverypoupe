export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { queryProducts, mapProductToAPI } from '@/lib/supabase-db';
import { a7CatalogAtivo, a7OverlayAtivo, overlayA7Live, a7InStockEans, queryA7Products } from '@/lib/a7-catalog';

const num = (v: string | null) => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) ? n : undefined; };

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get('q') ?? '';
    const categoryId = url.searchParams.get('categoryId') ?? '';
    const subId = url.searchParams.get('subId') ?? '';
    const detId = url.searchParams.get('detId') ?? '';
    const promo = url.searchParams.get('promo') === 'true';
    const page = parseInt(url.searchParams.get('page') ?? '1', 10);
    const limit = parseInt(url.searchParams.get('limit') ?? '40', 10);
    const sort = url.searchParams.get('sort') ?? 'relevance';
    // Filtros adicionais
    const priceMin = num(url.searchParams.get('priceMin'));
    const priceMax = num(url.searchParams.get('priceMax'));
    const brand = url.searchParams.get('brand') || undefined;
    const receitaParam = url.searchParams.get('receita');
    const receita = receitaParam === 'com' || receitaParam === 'sem' ? receitaParam : undefined;
    const inStock = url.searchParams.get('inStock') === 'true';

    // Catálogo dos dados da integração A7 (quando CATALOG_SOURCE=a7)
    if (a7CatalogAtivo()) {
      const { products, total } = await queryA7Products({ q: q || undefined, categoryId: categoryId || undefined, promo, sort, page, limit });
      return NextResponse.json({ products, total, page, totalPages: Math.ceil(total / limit) });
    }

    // Modo híbrido: "só em estoque" = EANs com estoque vivo no A7.
    const eans = a7OverlayAtivo() && inStock ? await a7InStockEans() : undefined;

    const { products, total } = await queryProducts({
      q: q || undefined,
      categoryId: categoryId || undefined,
      subId: subId || undefined,
      detId: detId || undefined,
      promo,
      priceMin, priceMax, brand, receita, eans,
      sort,
      page,
      limit,
    });

    const serialized = products.map(mapProductToAPI);
    // Modo híbrido: estoque/preço ao vivo do A7 por EAN (sem A7 = indisponível).
    if (a7OverlayAtivo()) await overlayA7Live(serialized);

    return NextResponse.json({
      products: serialized,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error: any) {
    console.error('Products error:', error);
    return NextResponse.json({ error: 'Erro ao buscar produtos.' }, { status: 500 });
  }
}
