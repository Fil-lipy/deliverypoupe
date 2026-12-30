export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getProductById, mapProductDetail, mapProductToAPI, queryProducts } from '@/lib/supabase-db';
import { a7CatalogAtivo, a7OverlayAtivo, overlayA7Live, getA7ProductById, queryA7Products } from '@/lib/a7-catalog';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const numericId = parseInt(params.id, 10);
    if (isNaN(numericId)) {
      return NextResponse.json({ error: 'Produto não encontrado.' }, { status: 404 });
    }

    if (a7CatalogAtivo()) {
      const mapped = await getA7ProductById(numericId);
      if (!mapped) return NextResponse.json({ error: 'Produto não encontrado.' }, { status: 404 });
      const { products: related } = await queryA7Products({ categoryId: mapped.category.slug || undefined, limit: 8 });
      const relatedProducts = related.filter((r) => r.id !== mapped.id).slice(0, 6);
      return NextResponse.json({ ...mapped, descriptionHtml: '', relatedProducts });
    }

    const product = await getProductById(numericId);
    if (!product) {
      return NextResponse.json({ error: 'Produto não encontrado.' }, { status: 404 });
    }

    const mapped = await mapProductDetail(product);

    // Produtos relacionados da mesma categoria de ecommerce
    const { products: related } = await queryProducts({
      categoryId: mapped.category.slug || undefined,
      limit: 8,
    });
    const relatedMapped = related
      .filter(r => r.id !== product.id)
      .slice(0, 6)
      .map(mapProductToAPI);

    // Modo híbrido: estoque/preço ao vivo do A7 por EAN.
    if (a7OverlayAtivo()) { await overlayA7Live([mapped]); await overlayA7Live(relatedMapped); }

    return NextResponse.json({ ...mapped, relatedProducts: relatedMapped });
  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ error: 'Erro ao buscar produto.' }, { status: 500 });
  }
}
