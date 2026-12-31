import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { criarClienteAdminBruto } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * "Cancelar inscrição" do próprio programa de e-mail (RFC 8058): o Gmail e o Outlook fazem um POST neste endereço. Sem limite
 * por IP de propósito (o pedido vem dos servidores deles, os mesmos para todos); o token é um UUID aleatório.
 */
export async function POST(request: NextRequest) {
  const t = request.nextUrl.searchParams.get("t") ?? "";
  if (!z.uuid().safeParse(t).success) return NextResponse.json({ ok: false }, { status: 400 });
  const { error } = await criarClienteAdminBruto().schema("emendas").from("portal_assinantes").update({ cancelado_em: new Date().toISOString() }).eq("token", t).is("cancelado_em", null);
  return NextResponse.json({ ok: !error }, { status: error ? 500 : 200 });
}

/** Aberto num navegador, leva à página com o botão (nunca cancela só por abrir o link). */
export async function GET(request: NextRequest) {
  const url = new URL("/transparencia/emendas/boletim", request.nextUrl.origin);
  url.searchParams.set("acao", "cancelar");
  url.searchParams.set("t", request.nextUrl.searchParams.get("t") ?? "");
  return NextResponse.redirect(url);
}
