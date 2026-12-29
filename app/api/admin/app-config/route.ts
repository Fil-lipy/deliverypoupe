export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { adminGuard } from '@/lib/admin-guard';
import { prisma } from '@/lib/prisma';

/**
 * Configurações do APP (editáveis pelo admin), guardadas na tabela Setting (Prisma).
 * Diferente de /api/admin/settings, que mostra dados da loja vindos do ERP (só leitura).
 */

export async function GET() {
  const { error } = await adminGuard();
  if (error) return error;

  const row = await prisma.setting.findUnique({ where: { key: 'min_order_value' } });
  return NextResponse.json({
    // string vazia = ainda não configurado (o app usa 0 = sem mínimo quando vazio)
    min_order_value: row?.value ?? '0',
  });
}

export async function PUT(req: Request) {
  const { error } = await adminGuard();
  if (error) return error;

  const body = await req.json().catch(() => ({} as any));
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
