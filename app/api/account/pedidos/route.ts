import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { listarPedidosCliente } from "@/lib/orders-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/account/pedidos — pedidos do cliente logado (acompanhamento). */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return Response.json({ erro: "Não autenticado." }, { status: 401 });
  try {
    const pedidos = await listarPedidosCliente((session.user as any).id);
    return Response.json({ pedidos });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha" }, { status: 500 });
  }
}
