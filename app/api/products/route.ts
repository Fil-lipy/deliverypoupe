export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { queryProducts, mapProductToAPI } from '@/lib/supabase-db';
import { a7CatalogAtivo, queryA7Products } from '@/lib/a7-catalog';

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

    return NextResponse.json({
      products: serialized,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error: any) {
    console.error('Products error:', error);
    let parsed: any = null;
    try {
      const { parse } = require('pg-connection-string');
      const p = parse(process.env.A7_DATABASE_URL || '');
      parsed = { user: p.user ?? null, host: p.host ?? null, port: p.port ?? null, database: p.database ?? null, hasPassword: !!p.password };
    } catch (e: any) { parsed = { parseError: String(e?.message ?? e) }; }
    return NextResponse.json({ error: 'Erro ao buscar produtos.', debug: String(error?.message ?? error), code: error?.code ?? null, parsed }, { status: 500 });
  }
}
