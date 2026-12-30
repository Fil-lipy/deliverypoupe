export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { queryProducts, mapProductToAPI } from '@/lib/supabase-db';
import { a7CatalogAtivo, a7OverlayAtivo, overlayA7Live, queryA7Products } from '@/lib/a7-catalog';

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

    // Catálogo dos dados da integração A7 (quando CATALOG_SOURCE=a7)
    if (a7CatalogAtivo()) {
      const { products, total } = await queryA7Products({ q: q || undefined, categoryId: categoryId || undefined, promo, sort, page, limit });
      return NextResponse.json({ products, total, page, totalPages: Math.ceil(total / limit) });
    }

    const { products, total } = await queryProducts({
      q: q || undefined,
      categoryId: categoryId || undefined,
      subId: subId || undefined,
      detId: detId || undefined,
      promo,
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
