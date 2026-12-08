import { NextResponse, type NextRequest } from "next/server";

import { lerConfigImpedimentos } from "@/lib/emendas/config-impedimentos";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { chaveDoPasso } from "@/lib/emendas/impedimentos";
import { gerarPdfOficio } from "@/lib/emendas/oficio-pdf";
import { montarPedidoParecer } from "@/lib/emendas/pedido-parecer";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

export const dynamic = "force-dynamic";

const hojeBrasilia = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);

/**
 * Pedido de parecer à Procuradoria sobre o impedimento (passo 2): PDF no papel timbrado da Administração, preenchido com os dados
 * da emenda, do impedimento, do documento do passo 1 e das diligências. Só o gestor; pode ser gerado de novo quantas vezes for
 * preciso (a data é a de hoje). Depois de assinado, o documento é anexado no passo 2.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const imp = req.nextUrl.searchParams.get("i") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(imp)) return new NextResponse("Pedido inválido.", { status: 400 });
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return new NextResponse("Entre na plataforma para gerar o pedido.", { status: 401 });
  if (!ehGestor(ctx.perfil)) return new NextResponse("Só o gestor gera o pedido de parecer.", { status: 403 });

  const db = await criarClienteEmendas();
  const [{ data: i }, { data: todos }] = await Promise.all([
    db.from("impedimentos").select("id,tipo,data,justificativa").eq("id", imp).eq("emenda_id", id).maybeSingle(),
    db.from("impedimentos").select("id").eq("emenda_id", id).order("data").order("criado_em"),
  ]);
  if (!i) return new NextResponse("Impedimento não encontrado.", { status: 404 });
  const numero = Math.max(1, (todos ?? []).findIndex((x) => x.id === imp) + 1);

  const chave = chaveDoPasso(imp, 1);
  const [{ data: e }, { data: doc }, { data: dil }, config] = await Promise.all([
    db.from("v_emendas").select("numero,ano,valor,objeto,secretaria_nome,vereador_nome,beneficiario_nome").eq("id", id).maybeSingle(),
    db.from("documentos_drive").select("titulo,data_documento").eq("emenda_id", id).eq("tipo", "impedimento").eq("item_chave", chave).maybeSingle(),
    db.from("impedimento_diligencias").select("data,descricao").eq("impedimento_id", imp).order("data").order("criado_em"),
    lerConfigImpedimentos(),
  ]);
  if (!e) return new NextResponse("Emenda não encontrada.", { status: 404 });

  const conteudo = montarPedidoParecer({
    data: hojeBrasilia(),
    config,
    vereador: String(e.vereador_nome ?? ""),
    emenda: { numero: Number(e.numero), ano: Number(e.ano), valor: Number(e.valor), objeto: String(e.objeto ?? ""), secretaria: String(e.secretaria_nome ?? ""), beneficiario: (e.beneficiario_nome as string | null) ?? null },
    impedimento: { numero, tipo: i.tipo, data: i.data, justificativa: i.justificativa },
    documento: doc ? { nome: String(doc.titulo), dataDocumento: (doc.data_documento as string | null) ?? null } : null,
    diligencias: (dil ?? []).map((d) => ({ data: String(d.data), descricao: String(d.descricao) })),
  });
  const pdf = gerarPdfOficio(conteudo);
  const nome = `Pedido de parecer - Emenda ${e.numero} - impedimento ${numero}.pdf`;
  return new NextResponse(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(nome)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
