import { NextResponse, type NextRequest } from "next/server";

import { obterContextoEmendas } from "@/lib/emendas/dados";
import { montarOficioCamara } from "@/lib/emendas/oficio-camara";
import { gerarPdfOficioCamara } from "@/lib/emendas/oficio-camara-pdf";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

export const dynamic = "force-dynamic";

/**
 * Ofício final do impedimento, à Câmara e ao vereador autor, com a ciência do vereador no pé (PDF no papel timbrado da Administração). Só o gestor, e só depois de emitido
 * (número e data vêm da emissão, em "Emitir ofício"). Pode ser baixado de novo quantas vezes for preciso.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const imp = req.nextUrl.searchParams.get("i") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(imp)) return new NextResponse("Pedido inválido.", { status: 400 });
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return new NextResponse("Entre na plataforma para gerar o ofício.", { status: 401 });
  if (!ehGestor(ctx.perfil)) return new NextResponse("Só o gestor gera o ofício.", { status: 403 });

  const db = await criarClienteEmendas();
  const { data: i } = await db.from("impedimentos").select("*").eq("id", imp).eq("emenda_id", id).maybeSingle();
  if (!i) return new NextResponse("Impedimento não encontrado.", { status: 404 });
  if (i.oficio_numero == null || !i.oficio_ano || !i.oficio_emitido_em) return new NextResponse("O ofício ainda não foi emitido.", { status: 409 });

  const { data: e } = await db.from("v_emendas").select("numero,ano,valor,objeto,vereador_nome,beneficiario_nome").eq("id", id).maybeSingle();
  if (!e) return new NextResponse("Emenda não encontrada.", { status: 404 });
  if (!i.oficio_fundamento || !i.oficio_enquadramento) return new NextResponse("Este ofício foi emitido no modelo antigo. Use \"Corrigir dados do ofício\" para preencher o fundamento e o enquadramento.", { status: 409 });

  const conteudo = montarOficioCamara({
    numero: i.oficio_numero,
    ano: i.oficio_ano,
    emitidoEm: i.oficio_emitido_em,
    vereador: String(e.vereador_nome ?? ""),
    vereadora: Boolean(i.oficio_vereadora),
    emenda: { numero: Number(e.numero), ano: Number(e.ano), valor: Number(e.valor), objeto: String(e.objeto ?? ""), beneficiario: (e.beneficiario_nome as string | null) ?? null },
    fundamento: i.oficio_fundamento,
    enquadramento: i.oficio_enquadramento,
  });
  const pdf = gerarPdfOficioCamara(conteudo);
  const nome = `Oficio ${String(i.oficio_numero).padStart(3, "0")}-${i.oficio_ano} - Emenda ${e.numero} - impedimento.pdf`;
  return new NextResponse(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(nome)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
