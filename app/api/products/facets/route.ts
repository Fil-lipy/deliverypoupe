export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { productFacets } from '@/lib/supabase-db';
import { a7CatalogAtivo } from '@/lib/a7-catalog';

/** GET /api/products/facets?q=&categoryId=&subId=&detId= — marcas e faixa de preço do contexto. */
export async function GET(req: NextRequest) {
  try {
    // No modo A7-puro não há facetas do catálogo antigo.
    if (a7CatalogAtivo()) return NextResponse.json({ brands: [], priceMin: 0, priceMax: 0 });
    const url = new URL(req.url);
    const facets = await productFacets({
      q: url.searchParams.get('q') || undefined,
      categoryId: url.searchParams.get('categoryId') || undefined,
      subId: url.searchParams.get('subId') || undefined,
      detId: url.searchParams.get('detId') || undefined,
    });
    return NextResponse.json(facets);
  } catch (e: any) {
    console.error('facets error', e);
    return NextResponse.json({ brands: [], priceMin: 0, priceMax: 0 });
  }
}
