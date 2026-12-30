import { adminGuard } from "@/lib/admin-guard";
import {
  listarPedidosPainel, atualizarStatus, getItemComPedido, setItemStatus,
  registrarEstornoParcial, avancarSeReceitaResolvida,
  getPedidoSeparacao, somaItensAtivos, rupturaItem, ajustarQtdItem,
  getItemParaTroca, trocarSkuItem, aplicarEstornoSeparacao,
  marcarSeparacaoConfirmada, marcarPedidoCancelado,
} from "@/lib/orders-db";
import { estornar } from "@/lib/asaas";
import { a7Habilitado, enviarPedidoAoA7, cancelarPedidoNoA7 } from "@/lib/a7-db";
import { a7CatalogAtivo, a7OverlayAtivo, getA7ProductByEan } from "@/lib/a7-catalog";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** GET /api/admin/pedidos?status= — lista pedidos para a retaguarda/separador. */
export async function GET(req: Request) {
  const { error } = await adminGuard("pedidos");
  if (error) return error; // 401/403 se não-admin ou sem permissão
  const status = new URL(req.url).searchParams.get("status") || undefined;
  return Response.json({ pedidos: await listarPedidosPainel(status) });
}

/**
 * PATCH /api/admin/pedidos — ações do separador/retaguarda:
 *  { acao:'status', pedidoId, novoStatus }            (em_rota | retirado)
 *  { acao:'receita_item', itemId, aprovado }          (reprovar => estorno do item)
 *  { acao:'ruptura_item', itemId }                    (tira o item na separação)
 *  { acao:'ajustar_qtd', itemId, qtd }                (muda a quantidade separada)
 *  { acao:'trocar_sku', itemId, ean }                 (troca por item <= preço)
 *  { acao:'confirmar_separacao', pedidoId }           (gera orçamento no A7 + estorna diferença)
 *  { acao:'cancelar_pedido', pedidoId }               (estorno total + cancela no A7 se já enviado)
 */
export async function PATCH(req: Request) {
  const { error } = await adminGuard("pedidos");
  if (error) return error;
  const body = await req.json();

  // ---- Transições operacionais simples (retirada/entrega), sem A7/estorno ----
  if (body.acao === "status") {
    const ok = ["em_rota", "retirado"];
    if (!ok.includes(body.novoStatus)) return Response.json({ erro: "status inválido" }, { status: 400 });
    await atualizarStatus(body.pedidoId, body.novoStatus);
    return Response.json({ ok: true });
  }

  // ---- Receita (etapa anterior à separação) ----
  if (body.acao === "receita_item") {
    const item = await getItemComPedido(body.itemId);
    if (!item) return Response.json({ erro: "item não encontrado" }, { status: 404 });
    if (body.aprovado) {
      await setItemStatus(body.itemId, "aprovado");
    } else {
      let estornoId: string | null = null;
      if (item.pagamento_id) {
        const r = await estornar(item.pagamento_id, Number(item.preco_total));
        estornoId = r.id;
        await registrarEstornoParcial(item.pedido_id, Number(item.preco_total), Number(item.total_estornado || 0));
      }
      await setItemStatus(body.itemId, "reprovado", estornoId);
    }
    await avancarSeReceitaResolvida(item.pedido_id);
    return Response.json({ ok: true });
  }

  // ---- Ruptura: tira o item (estorno sai no confirmar_separacao) ----
  if (body.acao === "ruptura_item") {
    const ok = await rupturaItem(String(body.itemId));
    if (!ok) return Response.json({ erro: "Item não pôde receber ruptura (pedido não está em separação?)." }, { status: 400 });
    return Response.json({ ok: true });
  }

  // ---- Ajuste de quantidade separada ----
  if (body.acao === "ajustar_qtd") {
    const qtd = Math.floor(Number(body.qtd));
    if (!Number.isFinite(qtd) || qtd < 1) return Response.json({ erro: "quantidade inválida" }, { status: 400 });
    const ok = await ajustarQtdItem(String(body.itemId), qtd);
    if (!ok) return Response.json({ erro: "Quantidade fora do permitido (1 até o pedido original) ou pedido não está em separação." }, { status: 400 });
    return Response.json({ ok: true });
  }

  // ---- Troca de SKU (por item de preço igual ou menor) ----
  if (body.acao === "trocar_sku") {
    const item = await getItemParaTroca(String(body.itemId));
    if (!item) return Response.json({ erro: "item não encontrado" }, { status: 404 });
    if (item.pedido_status !== "em_separacao") return Response.json({ erro: "pedido não está em separação" }, { status: 400 });
    if (item.status === "cancelado") return Response.json({ erro: "item já teve ruptura" }, { status: 400 });
    if (!a7CatalogAtivo() && !a7OverlayAtivo()) return Response.json({ erro: "Troca de SKU disponível apenas com dados do A7." }, { status: 400 });
    const novo = await getA7ProductByEan(String(body.ean || ""));
    if (!novo || !novo.barcode) return Response.json({ erro: "Produto de troca não encontrado ou sem estoque." }, { status: 400 });
    const novoPreco = Number(novo.promoPrice ?? novo.price);
    if (novoPreco > Number(item.preco_unit) + 0.004) {
      return Response.json({ erro: "A troca só é permitida por item de preço igual ou menor (sem cobrança extra)." }, { status: 400 });
    }
    const ok = await trocarSkuItem(String(body.itemId), { ean: novo.barcode, nome: novo.name, precoUnit: novoPreco });
    if (!ok) return Response.json({ erro: "Não foi possível trocar o item." }, { status: 400 });
    return Response.json({ ok: true, novo: { nome: novo.name, preco: novoPreco } });
  }

  // ---- Confirmar separação: PONTO DE TRAVA (gera orçamento no A7 + estorno da diferença) ----
  if (body.acao === "confirmar_separacao") {
    const pedido = await getPedidoSeparacao(String(body.pedidoId));
    if (!pedido) return Response.json({ erro: "pedido não encontrado" }, { status: 404 });
    if (pedido.status !== "em_separacao") return Response.json({ erro: "pedido não está em separação" }, { status: 400 });

    const { total: novoTotal, n } = await somaItensAtivos(pedido.id);

    // Tudo saiu (ruptura total) → vira cancelamento com estorno integral.
    if (n === 0 || novoTotal <= 0.004) {
      const remaining = r2(pedido.total - pedido.total_estornado);
      if (pedido.pagamento_id && remaining > 0.004) await estornar(pedido.pagamento_id, remaining);
      await marcarPedidoCancelado(pedido.id, pedido.total, true);
      return Response.json({ ok: true, cancelado: true, estornado: Math.max(0, remaining) });
    }

    // Gera o orçamento no A7 com os itens FINAIS (se a integração estiver ligada).
    if (a7Habilitado()) {
      const r = await enviarPedidoAoA7(pedido.id);
      if (!r.ok) return Response.json({ erro: "Falha ao gerar orçamento no A7: " + (r.motivo || "erro") }, { status: 502 });
    }

    // Estorna a diferença do que já foi pago (se o pedido ficou mais barato).
    const liquidoPago = r2(pedido.total - pedido.total_estornado);
    const aEstornar = r2(liquidoPago - novoTotal);
    let estornado = 0;
    if (aEstornar > 0.004 && pedido.pagamento_id) {
      await estornar(pedido.pagamento_id, aEstornar);
      await aplicarEstornoSeparacao(pedido.id, aEstornar, pedido.total_estornado);
      estornado = aEstornar;
    }

    await marcarSeparacaoConfirmada(pedido.id);
    return Response.json({ ok: true, novoTotal, estornado });
  }

  // ---- Cancelamento total (inclusive no-show após orçamento) ----
  if (body.acao === "cancelar_pedido") {
    const pedido = await getPedidoSeparacao(String(body.pedidoId));
    if (!pedido) return Response.json({ erro: "pedido não encontrado" }, { status: 404 });
    if (["retirado", "cancelado"].includes(pedido.status)) return Response.json({ erro: "pedido já finalizado/cancelado" }, { status: 400 });

    const remaining = r2(pedido.total - pedido.total_estornado);
    const pago = pedido.pagamento_status === "confirmado" || pedido.pagamento_status === "parcial_estornado";
    let estornado = 0;
    if (pago && pedido.pagamento_id && remaining > 0.004) {
      await estornar(pedido.pagamento_id, remaining);
      estornado = remaining;
    }
    if (pedido.a7_enviado) await cancelarPedidoNoA7(pedido.id); // best-effort
    await marcarPedidoCancelado(pedido.id, pedido.total, estornado > 0);
    return Response.json({ ok: true, estornado });
  }

  return Response.json({ erro: "ação desconhecida" }, { status: 400 });
}
