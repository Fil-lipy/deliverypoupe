'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CustomerHeader } from '@/components/customer-header';
import { BottomNav } from '@/components/bottom-nav';
import { LoadingSpinner } from '@/components/loading-spinner';
import { useCart } from '@/hooks/use-cart';
import { ArrowLeft, Package, Clock, CheckCircle2, ShoppingBag, XCircle, FileText } from 'lucide-react';

interface Item { produto_nome: string; qtd: number; preco_total: number; status: string }
interface Pedido {
  id: string; ref: string; status: string; total: number; total_estornado: number;
  pagamento_status: string; codigo_retirada: string | null; created_at: string;
  a7_orcamento_codigo: string | null; itens: Item[];
}

const STEPS = [
  { key: 'pago', label: 'Pago', icon: CheckCircle2 },
  { key: 'separando', label: 'Separando', icon: Package },
  { key: 'pronto', label: 'Pronto', icon: ShoppingBag },
  { key: 'retirado', label: 'Retirado', icon: CheckCircle2 },
];

function stepIndex(status: string): number {
  switch (status) {
    case 'aguardando_pagamento': return -1;
    case 'em_analise_receita':
    case 'em_separacao': return 1;
    case 'pronto_retirada':
    case 'em_rota': return 2;
    case 'retirado': return 3;
    default: return 0;
  }
}

const brl = (n: number) => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
const dataBR = (s: string) => new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });

export default function MeusPedidosPage() {
  const { totalItems } = useCart();
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    fetch('/api/account/pedidos')
      .then(r => r.json().then(j => ({ ok: r.ok, j })))
      .then(({ ok, j }) => { if (!ok) setErro(j.erro || 'Falha'); else setPedidos(j.pedidos || []); })
      .catch(() => setErro('Falha ao carregar'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-white pb-20 md:pb-8">
      <CustomerHeader cartCount={totalItems} />
      <div className="max-w-2xl mx-auto px-4 pt-4">
        <Link href="/conta" className="inline-flex items-center gap-1.5 text-sm text-[#666666] hover:text-[#1A1A1A] mb-4">
          <ArrowLeft size={16} /> Minha conta
        </Link>
        <h1 className="text-2xl font-bold text-[#1A1A1A] mb-4">Meus pedidos</h1>

        {loading && <LoadingSpinner />}
        {!loading && erro && <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-600">{erro}</p>}
        {!loading && !erro && pedidos.length === 0 && (
          <div className="text-center py-16 text-[#666666]">
            <Package size={40} className="mx-auto mb-3 text-gray-300" />
            <p className="text-sm">Você ainda não tem pedidos.</p>
            <Link href="/home" className="inline-block mt-4 bg-[#CD0301] text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#b00201]">Começar a comprar</Link>
          </div>
        )}

        <div className="space-y-3">
          {pedidos.map((p) => {
            const cancelado = p.status === 'cancelado';
            const receita = p.status === 'em_analise_receita';
            const pronto = p.status === 'pronto_retirada';
            const cur = stepIndex(p.status);
            return (
              <div key={p.id} className="bg-white border border-gray-100 rounded-xl p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#1A1A1A]">{p.ref}</p>
                    <p className="text-xs text-[#666666]">{dataBR(p.created_at)} · {brl(p.total)}{p.total_estornado > 0 && <> · estorno {brl(p.total_estornado)}</>}</p>
                  </div>
                  {cancelado
                    ? <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 px-2 py-1 rounded"><XCircle size={13} /> Cancelado</span>
                    : receita
                    ? <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 bg-sky-50 px-2 py-1 rounded"><FileText size={13} /> Analisando receita</span>
                    : <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-[#CD0301] bg-red-50 px-2 py-1 rounded"><Clock size={13} /> {STEPS[Math.max(0, cur)]?.label}</span>}
                </div>

                {/* Código de retirada em destaque quando pronto */}
                {pronto && p.codigo_retirada && (
                  <div className="mt-3 rounded-lg bg-[#FFF8E6] border border-[#FFE0A3] px-3 py-2.5 text-center">
                    <p className="text-[11px] text-[#8A6400] font-semibold">Pronto pra retirar! Mostre o código na loja</p>
                    <p className="text-2xl font-extrabold tracking-widest text-[#1A1A1A]">{p.codigo_retirada}</p>
                  </div>
                )}

                {/* Stepper */}
                {!cancelado && (
                  <div className="mt-4 flex items-center">
                    {STEPS.map((s, i) => {
                      const done = i <= cur;
                      const Ic = s.icon;
                      return (
                        <div key={s.key} className="flex-1 flex flex-col items-center relative">
                          {i > 0 && <div className={`absolute right-1/2 top-3.5 h-0.5 w-full ${i <= cur ? 'bg-[#CD0301]' : 'bg-gray-200'}`} />}
                          <div className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center ${done ? 'bg-[#CD0301] text-white' : 'bg-gray-100 text-gray-400'}`}>
                            <Ic size={15} />
                          </div>
                          <span className={`mt-1 text-[10px] ${done ? 'text-[#1A1A1A] font-semibold' : 'text-gray-400'}`}>{s.label}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Itens */}
                <div className="mt-3 border-t border-gray-100 pt-2 space-y-0.5">
                  {p.itens.map((it, idx) => (
                    <div key={idx} className={`flex justify-between text-xs ${it.status === 'cancelado' || it.status === 'reprovado' ? 'text-gray-400 line-through' : 'text-[#444444]'}`}>
                      <span>{it.qtd}× {it.produto_nome}</span>
                      <span>{brl(it.preco_total)}</span>
                    </div>
                  ))}
                </div>
                {p.a7_orcamento_codigo && <p className="mt-2 text-[11px] text-[#999]">Orçamento {p.a7_orcamento_codigo}</p>}
              </div>
            );
          })}
        </div>
      </div>
      <BottomNav cartCount={totalItems} />
    </div>
  );
}
