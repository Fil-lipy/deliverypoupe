"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  RefreshCw, Minus, Plus, Ban, Repeat, CheckCircle2, XCircle, Search, X, ClipboardList,
} from "lucide-react";

interface Item {
  id: string; ean: string | null; produto_nome: string; qtd: number; qtd_original: number;
  preco_unit: number; preco_total: number; exige_receita: boolean; status: string; motivo: string | null;
}
interface Pedido {
  id: string; ref: string; status: string; total: number; total_estornado: number;
  pagamento_status: string; codigo_retirada: string | null; cliente_nome: string | null;
  cliente_celular: string | null; observacoes: string | null;
  a7_enviado: boolean; a7_orcamento_codigo: string | null; a7_erro: string | null; itens: Item[];
}

const STATUS_LABEL: Record<string, string> = {
  aguardando_pagamento: "Aguardando pagamento",
  em_analise_receita: "Análise de receita",
  em_separacao: "Em separação",
  pronto_retirada: "Pronto p/ retirada",
  em_rota: "Em rota",
  retirado: "Retirado",
  cancelado: "Cancelado",
};

const FILTROS: { key: string; label: string }[] = [
  { key: "em_separacao", label: "Separação" },
  { key: "em_analise_receita", label: "Receita" },
  { key: "pronto_retirada", label: "Prontos" },
  { key: "retirado", label: "Retirados" },
  { key: "cancelado", label: "Cancelados" },
  { key: "", label: "Todos" },
];

const itemAtivo = (it: Item) =>
  it.status !== "cancelado" && it.status !== "reprovado" && (!it.exige_receita || it.status === "aprovado");

function brl(n: number) { return "R$ " + Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 }); }

export default function AdminPedidosPage() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [filtro, setFiltro] = useState("em_separacao");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [swap, setSwap] = useState<{ item: Item } | null>(null);

  const carregar = useCallback(async (f = filtro) => {
    try {
      const r = await fetch(`/api/admin/pedidos${f ? `?status=${f}` : ""}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro || "Falha ao carregar");
      setPedidos(j.pedidos || []); setErro("");
    } catch (e) { setErro(e instanceof Error ? e.message : "Falha"); }
    finally { setLoading(false); }
  }, [filtro]);

  useEffect(() => { setLoading(true); carregar(filtro); }, [filtro, carregar]);
  // Atualização automática leve a cada 20s.
  useEffect(() => {
    const t = setInterval(() => carregar(filtro), 20000);
    return () => clearInterval(t);
  }, [filtro, carregar]);

  const acao = useCallback(async (body: Record<string, unknown>, okMsg?: string) => {
    setBusy(JSON.stringify(body));
    try {
      const r = await fetch("/api/admin/pedidos", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) { toast.error(j.erro || "Erro na operação."); return null; }
      if (okMsg) toast.success(okMsg);
      await carregar(filtro);
      return j;
    } catch { toast.error("Erro de rede."); return null; }
    finally { setBusy(null); }
  }, [carregar, filtro]);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ClipboardList className="text-[#CD0301]" size={24} />
          <h1 className="text-2xl font-extrabold text-zinc-900">Separação de Pedidos</h1>
        </div>
        <Button variant="outline" onClick={() => carregar(filtro)} className="gap-2"><RefreshCw size={16} /> Atualizar</Button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <button key={f.key} onClick={() => setFiltro(f.key)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${filtro === f.key ? "bg-[#CD0301] text-white" : "bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50"}`}>
            {f.label}
          </button>
        ))}
      </div>

      {erro && <p className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-600">{erro}</p>}
      {loading && <p className="text-zinc-500">Carregando…</p>}
      {!loading && pedidos.length === 0 && !erro && <p className="text-zinc-500">Nenhum pedido neste filtro.</p>}

      <div className="space-y-3">
        {pedidos.map((p) => (
          <PedidoCard key={p.id} p={p} busy={busy} onAcao={acao} onTrocar={(it) => setSwap({ item: it })} />
        ))}
      </div>

      {swap && (
        <SwapModal
          item={swap.item}
          onClose={() => setSwap(null)}
          onPick={async (ean) => {
            const r = await acao({ acao: "trocar_sku", itemId: swap.item.id, ean }, "Item trocado.");
            if (r) setSwap(null);
          }}
        />
      )}
    </div>
  );
}

function PedidoCard({ p, busy, onAcao, onTrocar }: {
  p: Pedido; busy: string | null;
  onAcao: (b: Record<string, unknown>, okMsg?: string) => Promise<any>;
  onTrocar: (it: Item) => void;
}) {
  const emSeparacao = p.status === "em_separacao";
  const emReceita = p.status === "em_analise_receita";

  const novoTotal = useMemo(
    () => p.itens.filter(itemAtivo).reduce((s, i) => s + Number(i.preco_total), 0),
    [p.itens],
  );
  const liquidoPago = Number(p.total) - Number(p.total_estornado);
  const estornoPrevisto = Math.max(0, Math.round((liquidoPago - novoTotal) * 100) / 100);
  const ativos = p.itens.filter(itemAtivo).length;

  const confirmarSeparacao = async () => {
    const msg = ativos === 0
      ? `Todos os itens saíram. Isso vai CANCELAR o pedido e estornar ${brl(liquidoPago)}. Confirmar?`
      : `Confirmar separação?\n\nNovo total: ${brl(novoTotal)}` +
        (estornoPrevisto > 0 ? `\nEstorno ao cliente: ${brl(estornoPrevisto)}` : "\nSem estorno (valor manteve).") +
        `\n\nIsso gera o orçamento no A7.`;
    if (!window.confirm(msg)) return;
    const r = await onAcao({ acao: "confirmar_separacao", pedidoId: p.id });
    if (r?.cancelado) toast.success(`Pedido cancelado. Estorno de ${brl(r.estornado)}.`);
    else if (r?.ok) toast.success(`Separação confirmada.` + (r.estornado > 0 ? ` Estorno de ${brl(r.estornado)}.` : ""));
  };

  const cancelarPedido = async () => {
    if (!window.confirm(`Cancelar o pedido ${p.ref}?\n\nO cliente será estornado em ${brl(liquidoPago)}.` +
      (p.a7_enviado ? "\nO orçamento no A7 será cancelado." : ""))) return;
    const r = await onAcao({ acao: "cancelar_pedido", pedidoId: p.id });
    if (r?.ok) toast.success(`Pedido cancelado.` + (r.estornado > 0 ? ` Estorno de ${brl(r.estornado)}.` : ""));
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-extrabold text-zinc-900">{p.ref} · {p.cliente_nome || "—"}</div>
            <div className="text-xs text-zinc-500">
              Retirada: <b>{p.codigo_retirada}</b> · Total {brl(p.total)}
              {Number(p.total_estornado) > 0 && <> · estornado {brl(p.total_estornado)}</>}
              {p.a7_orcamento_codigo && <> · Orçamento A7 <b>{p.a7_orcamento_codigo}</b></>}
            </div>
            {p.cliente_celular && <div className="text-xs text-zinc-400">{p.cliente_celular}</div>}
          </div>
          <Badge className="shrink-0 bg-[#CD0301]">{STATUS_LABEL[p.status] ?? p.status}</Badge>
        </div>

        {p.observacoes && <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">Obs.: {p.observacoes}</p>}
        {p.a7_erro && <p className="mt-2 rounded bg-red-50 px-2 py-1 text-xs text-red-700">A7: {p.a7_erro}</p>}

        <div className="mt-3 divide-y">
          {p.itens.map((it) => {
            const ativo = itemAtivo(it);
            const buscaBusy = (b: object) => busy === JSON.stringify(b);
            return (
              <div key={it.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className={`flex-1 min-w-[160px] ${!ativo ? "text-zinc-400 line-through" : ""}`}>
                  {it.qtd}× {it.produto_nome}
                  <span className="text-zinc-400"> · {brl(it.preco_total)}</span>
                  {it.motivo === "troca" && ativo && <span className="ml-1 text-[11px] text-sky-600">(trocado)</span>}
                  {Number(it.qtd) < Number(it.qtd_original) && ativo && (
                    <span className="ml-1 text-[11px] text-amber-600">(de {it.qtd_original})</span>
                  )}
                </span>

                {it.exige_receita && <Badge variant="outline" className="border-sky-300 text-sky-700">RECEITA · {it.status}</Badge>}

                {/* Ações de receita (etapa anterior) */}
                {emReceita && it.exige_receita && it.status === "incluido" && (
                  <>
                    <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" disabled={!!busy}
                      onClick={() => onAcao({ acao: "receita_item", itemId: it.id, aprovado: true })}>Aprovar</Button>
                    <Button size="sm" variant="destructive" disabled={!!busy}
                      onClick={() => onAcao({ acao: "receita_item", itemId: it.id, aprovado: false }, "Item reprovado e estornado.")}>Reprovar</Button>
                  </>
                )}

                {/* Ações de separação */}
                {emSeparacao && ativo && (
                  <div className="flex items-center gap-1">
                    <button title="Diminuir" disabled={!!busy || it.qtd <= 1}
                      onClick={() => onAcao({ acao: "ajustar_qtd", itemId: it.id, qtd: it.qtd - 1 })}
                      className="rounded border border-zinc-200 p-1 disabled:opacity-40 hover:bg-zinc-50"><Minus size={14} /></button>
                    <span className="w-6 text-center tabular-nums">{it.qtd}</span>
                    <button title="Aumentar (até o pedido original)" disabled={!!busy || it.qtd >= it.qtd_original}
                      onClick={() => onAcao({ acao: "ajustar_qtd", itemId: it.id, qtd: it.qtd + 1 })}
                      className="rounded border border-zinc-200 p-1 disabled:opacity-40 hover:bg-zinc-50"><Plus size={14} /></button>
                    <button title="Trocar SKU" disabled={!!busy} onClick={() => onTrocar(it)}
                      className="ml-1 rounded border border-sky-200 p-1 text-sky-600 disabled:opacity-40 hover:bg-sky-50"><Repeat size={14} /></button>
                    <button title="Ruptura (tirar item)" disabled={buscaBusy({ acao: "ruptura_item", itemId: it.id })}
                      onClick={() => { if (window.confirm(`Dar ruptura em "${it.produto_nome}"? O valor é devolvido ao confirmar a separação.`)) onAcao({ acao: "ruptura_item", itemId: it.id }, "Ruptura registrada."); }}
                      className="rounded border border-red-200 p-1 text-red-600 disabled:opacity-40 hover:bg-red-50"><Ban size={14} /></button>
                  </div>
                )}

                {!ativo && it.status === "cancelado" && <span className="text-[11px] text-red-500">ruptura</span>}
                {!ativo && it.status === "reprovado" && <span className="text-[11px] text-red-500">reprovado</span>}
              </div>
            );
          })}
        </div>

        {/* Rodapé por status */}
        {emSeparacao && (
          <div className="mt-3 border-t pt-3">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-zinc-500">Novo total</span>
              <span className="font-bold">{brl(novoTotal)}
                {estornoPrevisto > 0 && <span className="ml-2 text-amber-600">estorno {brl(estornoPrevisto)}</span>}
              </span>
            </div>
            <div className="flex gap-2">
              <Button className="flex-1 gap-2 bg-emerald-600 hover:bg-emerald-700" disabled={!!busy} onClick={confirmarSeparacao}>
                <CheckCircle2 size={16} /> Confirmar separação
              </Button>
              <Button variant="destructive" className="gap-2" disabled={!!busy} onClick={cancelarPedido}>
                <XCircle size={16} /> Cancelar
              </Button>
            </div>
          </div>
        )}

        {p.status === "pronto_retirada" && (
          <div className="mt-3 flex gap-2 border-t pt-3">
            <Button className="flex-1 bg-[#CD0301] hover:bg-[#B00301]" disabled={!!busy}
              onClick={() => onAcao({ acao: "status", pedidoId: p.id, novoStatus: "retirado" }, "Pedido marcado como retirado.")}>
              Marcar retirado
            </Button>
            <Button variant="destructive" className="gap-2" disabled={!!busy} onClick={cancelarPedido}>
              <XCircle size={16} /> Cancelar (no-show)
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SwapModal({ item, onClose, onPick }: { item: Item; onClose: () => void; onPick: (ean: string) => void }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch(`/api/products?q=${encodeURIComponent(q.trim())}&limit=20`);
        const j = await r.json();
        setRes(Array.isArray(j.products) ? j.products : []);
      } catch { setRes([]); }
      finally { setLoading(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const limite = Number(item.preco_unit);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b p-4">
          <div>
            <h2 className="font-bold">Trocar SKU</h2>
            <p className="text-xs text-zinc-500">Substituir “{item.produto_nome}” · até {brl(limite)}/un.</p>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-900"><X size={20} /></button>
        </div>
        <div className="border-b p-3">
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3">
            <Search size={16} className="text-zinc-400" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome ou código de barras…"
              className="w-full py-2.5 text-sm outline-none" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {loading && <p className="p-3 text-sm text-zinc-400">Buscando…</p>}
          {!loading && q.trim().length >= 2 && res.length === 0 && <p className="p-3 text-sm text-zinc-400">Nada encontrado.</p>}
          {res.map((pr) => {
            const preco = Number(pr.promoPrice ?? pr.price);
            const caro = preco > limite + 0.004;
            return (
              <button key={pr.id} disabled={caro} onClick={() => onPick(String(pr.barcode))}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm ${caro ? "cursor-not-allowed opacity-50" : "hover:bg-zinc-50"}`}>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-zinc-800">{pr.name}</span>
                  <span className="text-xs text-zinc-400">EAN {pr.barcode} · estoque {pr.stock}</span>
                </span>
                <span className={`shrink-0 font-semibold ${caro ? "text-zinc-400" : "text-emerald-600"}`}>{brl(preco)}{caro && " ✕"}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
