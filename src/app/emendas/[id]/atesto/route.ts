import { NextResponse, type NextRequest } from "next/server";

import { montarAtesto } from "@/lib/emendas/atesto";
import { gerarPdfAtesto } from "@/lib/emendas/atesto-pdf";
import { obterContextoEmendas, podeEditarSecretaria, regrasDoAno } from "@/lib/emendas/dados";
import { podeGerarAtesto, type NotaConferida } from "@/lib/emendas/nota-fiscal";
import { tipoDaEmenda } from "@/lib/emendas/fases";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

export const dynamic = "force-dynamic";

/**
 * Atesto de cumprimento (execução direta) em PDF, no papel timbrado, só depois de pelo menos uma nota fiscal anexada e com os dados conferidos.
 * Quem edita a emenda gera; a RLS decide o que cada pessoa enxerga.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Emenda inválida.", { status: 400 });
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return new NextResponse("Entre na plataforma para gerar o atesto.", { status: 401 });

  const db = await criarClienteEmendas();
  const { data: e } = await db.from("v_emendas").select("id,ano,numero,objeto,valor,empenhado,pago,ficha,tipo_execucao,modalidade,vereador_nome,secretaria_id,secretaria_nome").eq("id", id).maybeSingle();
  if (!e) return new NextResponse("Emenda não encontrada.", { status: 404 });
  if (!(ehGestor(ctx.perfil) || podeEditarSecretaria(ctx, e.secretaria_id as string))) return new NextResponse("Sem permissão para gerar o atesto desta emenda.", { status: 403 });
  if (tipoDaEmenda({ tipo_execucao: e.tipo_execucao, modalidade: e.modalidade } as never) !== "direta") return new NextResponse("O atesto vale só para emendas de execução direta.", { status: 400 });

  const [docs, notas, movs, ex] = await Promise.all([
    db.from("documentos_drive").select("id").eq("emenda_id", id).eq("tipo", "nota_fiscal"),
    db.from("notas_fiscais").select("id,numero,emissao,valor,fornecedor,cnpj").eq("emenda_id", id).order("emissao"),
    db.from("movimentos_financeiros").select("tipo,numero,data,valor").eq("emenda_id", id).order("data", { nullsFirst: false }),
    db.from("execucao").select("processo_licitatorio,numero_contrato").eq("id", id).maybeSingle(),
  ]);
  const conferidas: NotaConferida[] = (notas.data ?? []).map((n) => ({ id: n.id as string, numero: n.numero as string, emissao: n.emissao as string, valor: Number(n.valor), fornecedor: n.fornecedor as string, cnpj: (n.cnpj as string | null) ?? null }));
  const estado = podeGerarAtesto(docs.data?.length ?? 0, conferidas.length, { totalNotas: conferidas.reduce((t, n) => t + n.valor, 0), pago: Number(e.pago ?? 0), empenhado: Number(e.empenhado ?? 0) }, (await regrasDoAno(Number(e.ano))).exige_notas_atesto);
  if (!estado.pode) return new NextResponse(estado.motivo ?? "Não é possível gerar o atesto.", { status: 409 });

  const conteudo = montarAtesto({
    numeroEmenda: Number(e.numero),
    ano: Number(e.ano),
    vereador: String(e.vereador_nome ?? ""),
    secretaria: String(e.secretaria_nome ?? ""),
    objeto: String(e.objeto ?? ""),
    valorEmenda: Number(e.valor),
    dotacao: (e.ficha as string | null) ?? null,
    empenhos: [...new Set((movs.data ?? []).filter((m) => m.tipo === "empenho").map((m) => String(m.numero ?? "")).filter(Boolean))],
    movimentos: (movs.data ?? []).map((m) => ({ tipo: String(m.tipo), numero: (m.numero as string | null) ?? null, data: (m.data as string | null) ?? null, valor: Number(m.valor ?? 0) })),
    processo: (ex.data?.processo_licitatorio as string | null) ?? null,
    notas: conferidas,
    emitidoEm: new Date().toISOString().slice(0, 10),
  });
  const pdf = gerarPdfAtesto(conteudo);
  const nome = `E${String(e.numero).padStart(3, "0")} - ATESTO (para assinatura).pdf`;
  return new NextResponse(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(nome)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
