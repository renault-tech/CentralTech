import { NextResponse, type NextRequest } from "next/server";

import { obterContextoEmendas, resolverExercicio } from "@/lib/emendas/dados";
import { RELATORIOS, montarRelatorio, type Relatorio } from "@/lib/emendas/relatorios-dados";
import { xlsxDeTabelas } from "@/lib/emendas/xlsx-tabelas";

export const dynamic = "force-dynamic";

/** Excel dos relatórios: `?r=<relatório>` (uma aba) ou sem `r` (uma aba por relatório), sempre sob a RLS de quem pede. */
export async function GET(request: NextRequest) {
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return NextResponse.redirect(new URL("/emendas", request.url));
  const r = request.nextUrl.searchParams.get("r");
  if (r && !RELATORIOS.includes(r as Relatorio)) return NextResponse.json({ erro: "Relatório inválido." }, { status: 400 });
  const { exercicio } = await resolverExercicio(request.nextUrl.searchParams.get("ano"));
  if (!exercicio) return NextResponse.redirect(new URL("/emendas", request.url));

  const quais = r ? [r as Relatorio] : RELATORIOS;
  const tabelas = await Promise.all(quais.map((q) => montarRelatorio(q, exercicio.ano)));
  const buf = await xlsxDeTabelas(tabelas);
  return new NextResponse(buf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="emendas-${r ?? "relatorios"}-${exercicio.ano}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
