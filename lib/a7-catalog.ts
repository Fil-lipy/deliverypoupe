/**
 * Catálogo a partir dos DADOS DA INTEGRAÇÃO A7 (out_embalagem), por loja.
 * Fonte: projeto Supabase "Delivery" (A7_DATABASE_URL), schema A7_SCHEMA (ex.: loja03).
 * Só entra em ação quando CATALOG_SOURCE=a7 (senão o app segue no Hub/cached_products).
 * Devolve EXATAMENTE o mesmo shape de mapProductToAPI pra não quebrar o front.
 *
 * Fase 1: uma loja (A7_SCHEMA). Multi-loja (seletor) vem depois.
 */
import { Pool } from 'pg';
import productImages from '@/data/product-images.json';
import productTemplates from '@/data/product-templates.json';

const SCHEMA = process.env.A7_SCHEMA || 'loja03';
const PRODUCT_IMAGES = productImages as unknown as Record<string, string>;
const PRODUCT_TEMPLATES = productTemplates as unknown as Record<string, string>;

export function a7CatalogAtivo() {
  return process.env.CATALOG_SOURCE === 'a7';
}

declare global {
  var _a7CatalogPool: Pool | undefined;
}
function db(): Pool {
  if (!global._a7CatalogPool) {
    global._a7CatalogPool = new Pool({
      connectionString: process.env.A7_DATABASE_URL || process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 3,
    });
  }
  return global._a7CatalogPool;
}
const T = `"${SCHEMA}"."out_embalagem"`;
// Vendável: tem estoque, não está inativo e tem código de barras (necessário p/ o pedido no A7).
const BASE_WHERE = `o_estoque > 0 and o_inativa = false and o_codigobarras is not null`;

function slugify(s: string): string {
  return (s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'geral';
}

function imageFor(ean: string | null): string | null {
  if (ean && PRODUCT_IMAGES[ean]) return PRODUCT_IMAGES[ean];
  return PRODUCT_TEMPLATES['nao-medicamento'] ?? PRODUCT_TEMPLATES['mip'] ?? null;
}

type ApiProduct = ReturnType<typeof mapRow>;

function mapRow(r: any) {
  const price = Number(r.o_precovenda ?? 0);
  const promo = r.o_precopromocional != null ? Number(r.o_precopromocional) : null;
  const now = Date.now();
  const promoOk =
    promo != null && promo > 0 && promo < price &&
    (!r.o_inicioprecopromocional || new Date(r.o_inicioprecopromocional).getTime() <= now) &&
    (!r.o_fimprecopromocional || new Date(r.o_fimprecopromocional).getTime() >= now);

  const catName = r.o_nomeclassificacaoprimeironivel || 'Geral';
  const subName = r.o_nomeclassificacaosegundonivel || null;
  const detName = r.o_nomeclassificacaoterceironivel || null;
  const catSlug = slugify(catName);

  return {
    id: String(r.o_id),
    name: r.o_descricao || 'Produto',
    brand: r.o_nomefabricante || '',
    presentation: r.o_apresentacao || '',
    description: r.o_nomeprincipioativo || '',
    activeIngredient: r.o_nomeprincipioativo || '',
    price,
    promoPrice: promoOk ? promo : null,
    stock: Number(r.o_estoque ?? 0),
    visible: true,
    requiresPrescription: Boolean(r.o_medicamentosujeitosngpc),
    imageUrl: imageFor(r.o_codigobarras),
    barcode: r.o_codigobarras as string | null,
    category: { id: catSlug, name: catName, slug: catSlug, icon: '📦' },
    categoryId: catSlug,
    subcategory: subName ? { slug: slugify(subName), name: subName } : null,
    detail: detName ? { slug: slugify(detName), name: detName } : null,
  };
}

// Índice slug->nome do 1º nível (p/ filtrar por categoria), cacheado no processo.
let _catCache: { slug: string; name: string }[] | null = null;
async function categoryIndex(): Promise<{ slug: string; name: string }[]> {
  if (!_catCache) {
    const r = await db().query(
      `select distinct o_nomeclassificacaoprimeironivel as name from ${T}
       where ${BASE_WHERE} and o_nomeclassificacaoprimeironivel is not null`,
    );
    _catCache = r.rows.map((x: any) => ({ slug: slugify(x.name), name: x.name }));
  }
  return _catCache;
}
export function invalidateA7CatalogCache() { _catCache = null; }

export async function queryA7Products(opts: {
  q?: string; categoryId?: string; promo?: boolean; sort?: string; page?: number; limit?: number;
}): Promise<{ products: ApiProduct[]; total: number }> {
  const page = Math.max(1, opts.page || 1);
  const limit = Math.min(100, Math.max(1, opts.limit || 40));
  const offset = (page - 1) * limit;

  const conds = [BASE_WHERE];
  const params: any[] = [];
  let i = 1;
  if (opts.q) {
    conds.push(`(o_descricao ilike $${i} or o_codigobarras like $${i + 1})`);
    params.push(`%${opts.q}%`, `${opts.q}%`); i += 2;
  }
  if (opts.promo) conds.push(`o_precopromocional is not null and o_precopromocional < o_precovenda`);
  if (opts.categoryId) {
    const name = (await categoryIndex()).find((c) => c.slug === opts.categoryId)?.name;
    if (name) { conds.push(`o_nomeclassificacaoprimeironivel = $${i}`); params.push(name); i += 1; }
  }
  const where = conds.join(' and ');
  const order =
    opts.sort === 'price_asc' ? 'o_precovenda asc' :
    opts.sort === 'price_desc' ? 'o_precovenda desc' :
    'o_descricao asc';

  const pool = db();
  const [rows, cnt] = await Promise.all([
    pool.query(`select * from ${T} where ${where} order by ${order} limit ${limit} offset ${offset}`, params),
    pool.query(`select count(*)::int as n from ${T} where ${where}`, params),
  ]);
  return { products: rows.rows.map(mapRow), total: cnt.rows[0]?.n ?? 0 };
}

export async function getA7ProductById(id: number): Promise<ApiProduct | null> {
  const r = await db().query(`select * from ${T} where o_id = $1 limit 1`, [id]);
  return r.rows[0] ? mapRow(r.rows[0]) : null;
}

export async function getA7ProductsByIds(ids: number[]): Promise<ApiProduct[]> {
  const clean = ids.filter((n) => Number.isFinite(n));
  if (clean.length === 0) return [];
  const r = await db().query(`select * from ${T} where o_id = any($1::bigint[])`, [clean]);
  return r.rows.map(mapRow);
}

/** Produto por EAN (usado pelo carrinho p/ reconferir preço/estoque no servidor). */
export async function getA7ProductByEan(ean: string): Promise<ApiProduct | null> {
  const r = await db().query(
    `select * from ${T} where o_codigobarras = $1 and ${BASE_WHERE} order by o_estoque desc limit 1`, [ean]);
  return r.rows[0] ? mapRow(r.rows[0]) : null;
}

export async function getA7Categories() {
  const r = await db().query(
    `select o_nomeclassificacaoprimeironivel as name, count(*)::int as n
     from ${T} where ${BASE_WHERE} and o_nomeclassificacaoprimeironivel is not null
     group by o_nomeclassificacaoprimeironivel order by o_nomeclassificacaoprimeironivel`);
  return r.rows.map((x: any) => ({
    id: slugify(x.name), name: x.name, slug: slugify(x.name), icon: '📦',
    active: true, subcategories: [] as any[], _count: { products: x.n },
  }));
}
