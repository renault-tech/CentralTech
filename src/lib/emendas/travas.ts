import "server-only";

import { calcularDaEmenda } from "@/lib/emendas/calculos";
import { tipoDaEmenda } from "@/lib/emendas/fases";
import { podeGerarAtesto } from "@/lib/emendas/nota-fiscal";
import { documentosEmFalta, motivoDocumentacaoIncompleta, motivoPrestacaoAntecipada } from "@/lib/emendas/travas-documentos";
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
    emendas.from("v_emendas").select("tipo_execucao,modalidade").eq("id", emendaId).maybeSingle(),
    emendas.from("documentos_drive").select("tipo").eq("emenda_id", emendaId),
  ]);
  if (!calculo || !em) return null;
  const faltam = documentosEmFalta({ exigidosFaltando: calculo.documentosFaltando, tipo: tipoDaEmenda(em), ligados: (docs ?? []).map((d) => d.tipo as string) });
  return motivoDocumentacaoIncompleta(faltam, acao);
}

/**
 * O atesto assinado só pode ser anexado depois que o atesto pode ser GERADO, e isso só vale com ao menos uma nota fiscal anexada
 * e todas conferidas (execução direta). Devolve o motivo do bloqueio ou null. Calculado do zero, no servidor.
 */
export async function motivoAtestoBloqueado(emendaId: string): Promise<string | null> {
  const db = await criarClienteEmendas();
  const [docs, notas] = await Promise.all([
    db.from("documentos_drive").select("id").eq("emenda_id", emendaId).eq("tipo", "nota_fiscal"),
    db.from("notas_fiscais").select("id").eq("emenda_id", emendaId),
  ]);
  const ids = new Set((docs.data ?? []).map((d) => d.id as string));
  const conferidas = (notas.data ?? []).filter((n) => ids.has(n.id as string)).length;
  const estado = podeGerarAtesto(ids.size, conferidas);
  return estado.pode ? null : `O atesto só pode ser anexado depois de gerado. ${estado.motivo ?? "Anexe a nota fiscal primeiro."}`;
}
