import { NextResponse, type NextRequest } from "next/server";

import { enderecosDoBoletim } from "@/lib/emendas/boletim-envio";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { anosDoPortal, dadosDoPortal } from "@/lib/emendas/portal";
import { edicaoDeNovidades } from "@/lib/emendas/portal-boletim";
import { interessa, novidadesDeExemplo } from "@/lib/emendas/portal-novidades";

export const dynamic = "force-dynamic";

/** Uma edição de exemplo, com os lançamentos reais mais recentes, para a pessoa ver o que vai receber antes de se cadastrar. */
export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const previa = p.get("previa") === "1" && (await obterContextoEmendas()).situacao === "ok";
  const anos = await anosDoPortal({ incluirNaoPublicados: previa });
  const ano = anos.includes(Number(p.get("ano"))) ? Number(p.get("ano")) : anos[0];
  if (!ano) return NextResponse.json({ erro: "Nenhum exercício publicado." }, { status: 404 });
  const interesse = { vereador: p.get("vereador"), secretaria: p.get("secretaria") };
  const linhas = (await dadosDoPortal(ano)).filter((l) => interessa(interesse, l));
  const base = enderecosDoBoletim(request.nextUrl.origin, "exemplo");
  const { html } = edicaoDeNovidades({ ano, novidades: novidadesDeExemplo(linhas), linhas, interesse, frequencia: "semanal", enderecos: { ...base, preferencias: base.portal, cancelar: base.portal }, agora: new Date() });
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "no-store" } });
}
