import { NextResponse, type NextRequest } from "next/server";

import { lerConfigImpedimentos } from "@/lib/emendas/config-impedimentos";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { montarOficio } from "@/lib/emendas/oficio-impedimento";
import { gerarPdfOficio } from "@/lib/emendas/oficio-pdf";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

export const dynamic = "force-dynamic";

/**
 * Ofício ao vereador sobre o impedimento (PDF no papel timbrado da Administração). Só o gestor, e só depois de emitido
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
  if (i.oficio_numero == null || !i.oficio_ano || !i.oficio_emitido_em || !i.oficio_prazo_resposta) return new NextResponse("O ofício ainda não foi emitido.", { status: 409 });

  const chave = `imp_${String(i.id).replace(/-/g, "")}`;
  const [{ data: e }, { data: doc }, { data: dil }, config] = await Promise.all([
    db.from("v_emendas").select("numero,ano,valor,objeto,secretaria_nome,vereador_nome,beneficiario_nome").eq("id", id).maybeSingle(),
    db.from("documentos_drive").select("titulo,data_documento").eq("emenda_id", id).eq("tipo", "impedimento").eq("item_chave", chave).maybeSingle(),
    db.from("impedimento_diligencias").select("data,descricao").eq("impedimento_id", imp).order("data").order("criado_em"),
    lerConfigImpedimentos(),
  ]);
  if (!e) return new NextResponse("Emenda não encontrada.", { status: 404 });

  const conteudo = montarOficio({
    numero: i.oficio_numero,
    ano: i.oficio_ano,
    emitidoEm: i.oficio_emitido_em,
    prazoResposta: i.oficio_prazo_resposta,
    config,
    vereador: String(e.vereador_nome ?? ""),
    emenda: { numero: Number(e.numero), ano: Number(e.ano), valor: Number(e.valor), objeto: String(e.objeto ?? ""), secretaria: String(e.secretaria_nome ?? ""), beneficiario: (e.beneficiario_nome as string | null) ?? null },
    impedimento: { tipo: i.tipo, data: i.data, justificativa: i.justificativa, naoRegularizadoMotivo: i.nao_regularizado_motivo },
    documento: doc ? { nome: String(doc.titulo), dataDocumento: (doc.data_documento as string | null) ?? null } : null,
    diligencias: (dil ?? []).map((d) => ({ data: String(d.data), descricao: String(d.descricao) })),
  });
  const pdf = gerarPdfOficio(conteudo);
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
