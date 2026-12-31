import { NextResponse, type NextRequest } from "next/server";

import { anosDoPortal, dadosDoPortal, nomesDasEtapas } from "@/lib/emendas/portal";
import { arquivosPublicos } from "@/lib/emendas/portal-documentos";
import { paraCsv } from "@/lib/emendas/portal-csv";

export const dynamic = "force-dynamic";

/** Dados abertos das emendas (CSV ou JSON). Público, sem login, só campos de transparência. */
export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const anos = await anosDoPortal();
  const pedido = Number(p.get("ano"));
  const ano = anos.includes(pedido) ? pedido : anos[0];
  if (!ano) return NextResponse.json({ erro: "Nenhum exercício publicado." }, { status: 404 });
  const [linhas, etapas] = await Promise.all([dadosDoPortal(ano), nomesDasEtapas()]);
  const cabecalhos = { "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" };

  if (p.get("formato") === "json") {
    return NextResponse.json(
      { fonte: "Prefeitura de Cataguases — Emendas impositivas", ano, emendas: linhas.map(({ documentos, docsDrive, ...l }) => ({ ...l, fase: etapas[l.etapa] ?? l.etapa, documentos: arquivosPublicos({ documentos, docsDrive }).map((d) => ({ tipo: d.nome, competencia: d.competencia, url: d.url.startsWith("/") ? `${request.nextUrl.origin}${d.url}` : d.url })) })) },
      { headers: cabecalhos }
    );
  }
  return new NextResponse(paraCsv(linhas, (c) => etapas[c] ?? c, request.nextUrl.origin), {
    headers: { ...cabecalhos, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="emendas-${ano}.csv"` },
  });
}
