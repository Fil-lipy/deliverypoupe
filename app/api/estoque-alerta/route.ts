import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { criarAlertaEstoque } from "@/lib/orders-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/estoque-alerta { ean, nome } — registra interesse "me avise quando chegar". */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return Response.json({ erro: "login", mensagem: "Entre para ser avisado." }, { status: 401 });
  try {
    const { ean, nome } = await req.json();
    const cleanEan = String(ean || "").trim();
    if (!cleanEan) return Response.json({ erro: "EAN obrigatório" }, { status: 400 });
    await criarAlertaEstoque({
      ean: cleanEan,
      nome: nome ?? null,
      clienteRef: (session.user as any).id ?? null,
      email: session.user.email ?? null,
    });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha" }, { status: 500 });
  }
}
