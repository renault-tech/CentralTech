import { NextResponse, type NextRequest } from "next/server";

import { lerConfigImpedimentos } from "@/lib/emendas/config-impedimentos";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { gerarPdfOficio } from "@/lib/emendas/oficio-pdf";
import { ehGestor } from "@/lib/emendas/regras";
import { montarDespachoSaneador, montarTermoAditivoConta } from "@/lib/emendas/saneamento";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

export const dynamic = "force-dynamic";

const hojeBrasilia = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);

/**
 * Documentos de saneamento gerados pela plataforma, no papel timbrado, com os dados da emenda: termo aditivo da conta
 * (`?d=aditivo`) e despacho saneador (`?d=despacho`). Só o gestor. Os campos que a plataforma não sabe (conta nova) saem em
 * branco para preencher. Texto-base: o Jurídico precisa revisar antes do uso.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tipo = req.nextUrl.searchParams.get("d");
  if (!/^[0-9a-f-]{36}$/i.test(id) || (tipo !== "aditivo" && tipo !== "despacho")) return new NextResponse("Pedido inválido.", { status: 400 });
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return new NextResponse("Entre na plataforma para gerar o documento.", { status: 401 });
  if (!ehGestor(ctx.perfil)) return new NextResponse("Só o gestor gera este documento.", { status: 403 });

  const db = await criarClienteEmendas();
  const [{ data: e }, { data: x }, config] = await Promise.all([
    db.from("v_emendas").select("numero,ano,valor,objeto,secretaria_nome,beneficiario_nome,beneficiario_id").eq("id", id).maybeSingle(),
    db.from("execucao").select("numero_termo,vigencia_inicio,vigencia_fim,conta_bancaria,data_publicacao_extrato").eq("id", id).maybeSingle(),
    lerConfigImpedimentos(),
  ]);
  if (!e) return new NextResponse("Emenda não encontrada.", { status: 404 });
  let cnpj: string | null = null;
  if (e.beneficiario_id) {
    const { data: b } = await db.from("beneficiarios").select("cnpj").eq("id", e.beneficiario_id as string).maybeSingle();
    cnpj = (b?.cnpj as string | null) ?? null;
  }
  const dados = {
    data: hojeBrasilia(),
    emenda: { numero: Number(e.numero), ano: Number(e.ano), valor: Number(e.valor), objeto: String(e.objeto ?? ""), secretaria: String(e.secretaria_nome ?? ""), beneficiario: (e.beneficiario_nome as string | null) ?? null, cnpj },
    termo: (x?.numero_termo as string | null) ?? null,
    vigencia: { inicio: (x?.vigencia_inicio as string | null) ?? null, fim: (x?.vigencia_fim as string | null) ?? null },
    conta: (x?.conta_bancaria as string | null) ?? null,
    extratoEm: (x?.data_publicacao_extrato as string | null) ?? null,
    setor: config.setorNome,
    cargo: config.cargoSignatario,
  };
  const pdf = gerarPdfOficio(tipo === "aditivo" ? montarTermoAditivoConta(dados) : montarDespachoSaneador(dados));
  const nome = `${tipo === "aditivo" ? "Termo aditivo da conta" : "Despacho saneador"} - Emenda ${e.numero}.pdf`;
  return new NextResponse(pdf as unknown as BodyInit, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(nome)}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
