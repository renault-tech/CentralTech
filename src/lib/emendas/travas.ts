import "server-only";

import { calcularDaEmenda } from "@/lib/emendas/calculos";
import { regrasDoAno } from "@/lib/emendas/dados";
import { tipoDaEmenda } from "@/lib/emendas/fases";
import { podeGerarAtesto } from "@/lib/emendas/nota-fiscal";
import { documentosEmFalta, motivoDatasForaDeOrdem, motivoDocumentacaoIncompleta, motivoPrestacaoAntecipada } from "@/lib/emendas/travas-documentos";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

/** Motivo para NÃO aceitar a prestação de contas agora (fases anteriores incompletas), ou null. Calculado do zero, no servidor. */
export async function motivoPrestacaoBloqueada(emendaId: string): Promise<string | null> {
  const calculo = await calcularDaEmenda(emendaId);
  return motivoPrestacaoAntecipada(calculo?.fases);
}

/** Motivo para NÃO concluir a emenda nem conciliar valores (documentação fora de ordem), ou null. */
export async function motivoDocumentacaoFalta(emendaId: string, acao: "concluir" | "conciliar"): Promise<string | null> {
  const emendas = await criarClienteEmendas();
  const [calculo, { data: em }, { data: docs }] = await Promise.all([
    calcularDaEmenda(emendaId),
    emendas.from("v_emendas").select("tipo_execucao,modalidade,ano").eq("id", emendaId).maybeSingle(),
    emendas.from("documentos_drive").select("tipo,item_chave").eq("emenda_id", emendaId).is("substituido_em", null),
  ]);
  if (!calculo || !em) return null;
  if (acao === "concluir") {
    const datas = motivoDatasForaDeOrdem(calculo.pendencias);
    if (datas) return datas;
  }
  const faltam = documentosEmFalta({ exigidosFaltando: calculo.documentosFaltando, tipo: tipoDaEmenda(em), ligados: (docs ?? []).map((d) => d.tipo as string), regraNotas: (await regrasDoAno(Number(em.ano))).exige_notas_atesto });
  return motivoDocumentacaoIncompleta(faltam, acao);
}

/**
 * O atesto assinado só pode ser anexado depois que o atesto pode ser GERADO, e isso só vale com ao menos uma nota fiscal anexada
 * e todas conferidas (execução direta). Devolve o motivo do bloqueio ou null. Calculado do zero, no servidor.
 */
export async function motivoAtestoBloqueado(emendaId: string): Promise<string | null> {
  const db = await criarClienteEmendas();
  const [docs, notas, em, ex] = await Promise.all([
    db.from("documentos_drive").select("id").eq("emenda_id", emendaId).eq("tipo", "nota_fiscal"),
    db.from("notas_fiscais").select("id,valor").eq("emenda_id", emendaId),
    db.from("v_emendas").select("empenhado,pago,ano").eq("id", emendaId).maybeSingle(),
    db.from("execucao").select("atesto_gerado_em").eq("id", emendaId).maybeSingle(),
  ]);
  const ids = new Set((docs.data ?? []).map((d) => d.id as string));
  const doAtesto = (notas.data ?? []).filter((n) => ids.has(n.id as string));
  const estado = podeGerarAtesto(ids.size, doAtesto.length, { totalNotas: doAtesto.reduce((t, n) => t + Number(n.valor), 0), pago: Number(em.data?.pago ?? 0), empenhado: Number(em.data?.empenhado ?? 0) }, em.data?.ano === undefined ? undefined : (await regrasDoAno(Number(em.data.ano))).exige_notas_atesto);
  if (!estado.pode) return `O atesto só pode ser anexado depois de gerado. ${estado.motivo ?? "Anexe a nota fiscal primeiro."}`;
  return ex.data?.atesto_gerado_em ? null : "Gere o atesto primeiro (botão “Gerar atesto” na linha do atesto): só depois de gerado e assinado ele pode ser anexado.";
}
