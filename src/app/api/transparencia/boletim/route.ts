import { NextResponse, type NextRequest } from "next/server";

import { entregarBoletins, registrarNovidades } from "@/lib/emendas/boletim-envio";
import { anosDoPortal } from "@/lib/emendas/portal";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Boletim do portal (Vercel Cron diário, ver `vercel.json`): registra o que mudou em cada exercício publicado e entrega a
 * cada pessoa o que ela ainda não recebeu (ver `boletim-envio.ts`). Protegido por `CRON_SECRET` (a Vercel envia
 * `Authorization: Bearer …`). Na primeira execução de um exercício só tira a fotografia, sem enviar nada.
 */
export async function GET(request: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return NextResponse.json({ erro: "CRON_SECRET não configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${segredo}`) return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });

  const exercicios: Record<number, { novidades: number; fotografia?: boolean } | { erro: string }> = {};
  for (const ano of await anosDoPortal()) {
    try {
      exercicios[ano] = await registrarNovidades(ano);
    } catch (e) {
      console.error("[boletim]", e);
      exercicios[ano] = { erro: "falha ao registrar as novidades" };
    }
  }
  const entrega = await entregarBoletins(request.nextUrl.origin);
  console.log("[boletim]", JSON.stringify({ exercicios, entrega }));
  return NextResponse.json({ ok: true, exercicios, entrega });
}
