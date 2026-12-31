export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { adminGuard } from '@/lib/admin-guard';
import { prisma } from '@/lib/prisma';
import { getDeliveryLoja, updateDeliveryLojaLegal } from '@/lib/supabase-db';

/**
 * Configurações do APP (editáveis pelo admin).
 * - min_order_value → tabela Setting (Prisma).
 * - legal (CNPJ, farmacêutico RT, CRF, SAC, e-mail) → por loja, em delivery_lojas.
 */

export async function GET() {
  const { error } = await adminGuard();
  if (error) return error;

  const row = await prisma.setting.findUnique({ where: { key: 'min_order_value' } });
  const loja = await getDeliveryLoja().catch(() => null as any);
  return NextResponse.json({
    min_order_value: row?.value ?? '0',
    legal: {
      cnpj: (loja as any)?.cnpj ?? '',
      farmaceutico_rt: (loja as any)?.farmaceutico_rt ?? '',
      crf: (loja as any)?.crf ?? '',
      sac: (loja as any)?.sac ?? '',
      email: (loja as any)?.email ?? '',
    },
  });
}

export async function PUT(req: Request) {
  const { error } = await adminGuard();
  if (error) return error;

  const body = await req.json().catch(() => ({} as any));

  // Dados legais (rodapé), por loja.
  if (body?.legal && typeof body.legal === 'object') {
    const l = body.legal;
    const clean = (v: unknown) => { const s = String(v ?? '').trim(); return s === '' ? null : s; };
    await updateDeliveryLojaLegal({
      cnpj: clean(l.cnpj),
      farmaceutico_rt: clean(l.farmaceutico_rt),
      crf: clean(l.crf),
      sac: clean(l.sac),
      email: clean(l.email),
    });
    return NextResponse.json({ ok: true });
  }

  // Pedido mínimo.
  const raw = String(body?.min_order_value ?? '').replace(',', '.').trim();
  const n = raw === '' ? 0 : Number(raw);
  if (!Number.isFinite(n) || n < 0) {
    return NextResponse.json({ error: 'Valor inválido. Use um número maior ou igual a zero.' }, { status: 400 });
  }
  const value = String(n);
  await prisma.setting.upsert({
    where: { key: 'min_order_value' },
    update: { value },
    create: { key: 'min_order_value', value },
  });
  return NextResponse.json({ ok: true, min_order_value: value });
}
