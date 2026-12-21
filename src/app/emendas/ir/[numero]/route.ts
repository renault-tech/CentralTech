import { NextResponse, type NextRequest } from "next/server";

import { listarEmendasEmCache, obterContextoEmendas, resolverExercicio } from "@/lib/emendas/dados";

export const dynamic = "force-dynamic";

/**
 * Atalho `/emendas/ir/18`: abre a emenda de número 18 do exercício escolhido (ou `?ano=`). É o destino dos links
 * "emenda 18" / "E18" escritos nas notas. Lê sob a sessão de quem pede (RLS): sem permissão ou sem a emenda, cai na lista
 * já com o número na busca, nunca revela se ela existe.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ numero: string }> }) {
  const { numero } = await params;
  const n = Number(numero);
  const base = new URL(request.url);
  const voltar = (q?: string) => NextResponse.redirect(new URL(`/emendas/lista${q ? `?q=${encodeURIComponent(q)}` : ""}`, base));
  if (!Number.isInteger(n) || n < 1 || n > 9999) return voltar();
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return voltar(String(n));
  const { exercicio } = await resolverExercicio(base.searchParams.get("ano"));
  if (!exercicio) return voltar(String(n));
  const achada = (await listarEmendasEmCache(exercicio.ano)).find((e) => e.numero === n);
  return achada ? NextResponse.redirect(new URL(`/emendas/${achada.id}`, base)) : voltar(String(n));
}
