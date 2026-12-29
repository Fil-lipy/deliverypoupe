export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getProductById, mapProductToAPI } from '@/lib/supabase-db';
import { resolveRelatedForProducts } from '@/lib/relation-rules';
import { a7CatalogAtivo } from '@/lib/a7-catalog';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    // Regras de cross/up-sell dependem do catálogo do Hub; no modo A7 ficam vazias (Fase 1).
    if (a7CatalogAtivo()) return NextResponse.json({ crossSell: [], upSell: [] });
    const id = parseInt(params.id, 10);
    if (isNaN(id)) return NextResponse.json({ crossSell: [], upSell: [] });
    const row = await getProductById(id);
    if (!row) return NextResponse.json({ crossSell: [], upSell: [] });
    const base = mapProductToAPI(row);
    const { crossSell, upSell } = await resolveRelatedForProducts([base], { excludeIds: [String(params.id)] });
    return NextResponse.json({ crossSell, upSell });
  } catch (e: any) {
    console.error(e);
    return NextResponse.json({ crossSell: [], upSell: [] });
  }
}
