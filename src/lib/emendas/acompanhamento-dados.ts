import "server-only";

import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import { lerComCache } from "@/lib/emendas/cache-dados";
import { montarLinhasAcompanhamento, type EntradaAcompanhamento, type LinhaAcompanhamento, type SituacaoPrestacao } from "@/lib/emendas/acompanhamento";
import { tipoDaEmenda } from "@/lib/emendas/fases";

const COLUNAS = "id,ano,numero,objeto,valor,pago,modalidade,tipo_execucao,etapa,beneficiario_nome,secretaria_id,secretaria_nome,vereador_nome,situacao";

function lotes<T>(itens: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < itens.length; i += n) out.push(itens.slice(i, i + n));
  return out;
}

/**
 * Repasses encerrados que ainda têm a prestação de contas em aberto, de TODOS os exercícios (a aba não depende do ano
 * escolhido). Sob a RLS de quem pede; cache curto por pessoa, expirado por toda gravação do módulo.
 */
async function ler(hoje: string): Promise<LinhaAcompanhamento[]> {
  const db = await criarClienteEmendas();
  const { data: enc, error } = await db.from("encerramentos").select("id,situacao,definida_em");
  if (error) {
    console.error("[acompanhamento]", error);
    throw new Error("Não foi possível carregar o acompanhamento. Tente novamente.");
  }
  const encerradas = new Map((enc ?? []).map((e) => [e.id as string, e as { id: string; situacao: string; definida_em: string }]));
  // Conta irregular (repasse já pago): entra no acompanhamento mesmo antes de o financeiro ser encerrado.
  const { data: irregulares } = await db.from("acompanhamentos").select("id").not("conta_irregular_em", "is", null);
  const ids = [...new Set([...encerradas.keys(), ...(irregulares ?? []).map((r) => r.id as string)])];
  if (ids.length === 0) return [];

  const partes = await Promise.all(
    lotes(ids, 150).map(async (lote) => {
      const [em, ex, ac, dc] = await Promise.all([
        db.from("v_emendas").select(COLUNAS).in("id", lote),
        db.from("execucao").select("id,vigencia_inicio,vigencia_fim,inicio_previsto,termino_previsto").in("id", lote),
        db.from("acompanhamentos").select("id,prestacao_situacao,prestacao_entregue_em,conta_irregular_em,valor_glosado,glosa_devolvida_em").in("id", lote),
        db.from("documentos_drive").select("emenda_id,tipo").in("tipo", ["relatorio_gestao", "extratos_integrais"]).is("substituido_em", null).in("emenda_id", lote),
      ]);
      if (em.error) throw new Error("Não foi possível carregar o acompanhamento. Tente novamente.");
      return { em: em.data ?? [], ex: ex.data ?? [], ac: ac.data ?? [], dc: dc.data ?? [] };
    })
  );
  const em = partes.flatMap((p) => p.em);
  const ex = new Map(partes.flatMap((p) => p.ex).map((x) => [x.id as string, x]));
  const ac = new Map(partes.flatMap((p) => p.ac).map((x) => [x.id as string, x]));
  const comRelatorio = new Set(partes.flatMap((p) => p.dc).filter((d) => d.tipo === "relatorio_gestao").map((d) => d.emenda_id as string));
  const comExtratos = new Set(partes.flatMap((p) => p.dc).filter((d) => d.tipo === "extratos_integrais").map((d) => d.emenda_id as string));

  const entradas: EntradaAcompanhamento[] = em.map((e) => {
    const x = ex.get(e.id as string);
    const a = ac.get(e.id as string);
    const c = encerradas.get(e.id as string);
    return {
      id: e.id as string,
      ano: Number(e.ano),
      numero: Number(e.numero),
      objeto: String(e.objeto ?? ""),
      beneficiario_nome: (e.beneficiario_nome as string | null) ?? null,
      secretaria_id: e.secretaria_id as string,
      secretaria_nome: String(e.secretaria_nome ?? ""),
      vereador_nome: String(e.vereador_nome ?? ""),
      tipo_execucao: tipoDaEmenda({ tipo_execucao: e.tipo_execucao, modalidade: e.modalidade } as never),
      valor: Number(e.valor),
      pago: Number(e.pago),
      encerrada: !!c,
      encerradaEm: c?.definida_em ?? null,
      situacaoEncerramento: c?.situacao ?? null,
      inicio: ((x?.vigencia_inicio ?? x?.inicio_previsto) as string | null) ?? null,
      fim: ((x?.vigencia_fim ?? x?.termino_previsto) as string | null) ?? null,
      prestacao: (a?.prestacao_situacao as SituacaoPrestacao | undefined) ?? null,
      prestacaoEntregueEm: (a?.prestacao_entregue_em as string | null) ?? null,
      relatorioGestao: comRelatorio.has(e.id as string),
      contaIrregular: !!a?.conta_irregular_em,
      extratosIntegrais: comExtratos.has(e.id as string),
      glosaPendente: Number(a?.valor_glosado ?? 0) > 0.005 && !a?.glosa_devolvida_em,
    };
  });
  return montarLinhasAcompanhamento(entradas, hoje);
}

export function carregarAcompanhamento(): Promise<LinhaAcompanhamento[]> {
  const hoje = new Date().toISOString().slice(0, 10);
  return lerComCache("acompanhamento", hoje, () => ler(hoje));
}
