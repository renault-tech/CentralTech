import "server-only";

import { calcularDaEmenda } from "@/lib/emendas/calculos";
import { tipoDaEmenda } from "@/lib/emendas/fases";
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
