import "server-only";

import {
  obterDetalheEmenda,
  resolverExercicio,
  listarExecucoes,
  listarImpedimentosAbertos,
  listarFasesCatalogo,
  listarItensChecklist,
  listarFasesEJustificativas,
  listarDocumentosResumo,
  listarDescricoes,
  listarEmendasEmCache,
  type DetalheEmenda,
  listarConciliacoes,
  listarEncerramentos,
  listarAcompanhamentosConta,
  listarMovimentos,
  listarPareceres,
  listarTiposCompra,
  listarVereadores,
  obterCatalogoEtapas,
  type MovimentoResumo,
} from "@/lib/emendas/dados";
import { resumirProcessos } from "@/lib/emendas/compras";
import type { ResumoCompras } from "@/lib/emendas/fases";
import { listarEntendimentosVigentes } from "@/lib/emendas/ciclo/dados";
import { medir } from "@/lib/emendas/tempo";
import { lerComCache } from "@/lib/emendas/cache-dados";
import { calcularEmendas, type CalculoEmenda, type EntradaResumos } from "@/lib/emendas/resumo";
import type { CatalogoEtapas } from "@/lib/emendas/regras";
import type { EmendaResumo, Exercicio, FaseFluxo, ItemChecklist, ParecerExequibilidade } from "@/types/emendas";

/** Carrega o que as regras precisam (tudo sob a RLS de quem está logado) e calcula
 * fases e pendências das emendas do exercício. */
export async function calcularEmendasDoExercicio(
  emendas: EmendaResumo[],
  exercicio: Exercicio,
  /** Se a tela já carregou os movimentos, evita buscar de novo. */
  movimentosJaCarregados?: MovimentoResumo[]
): Promise<Map<string, CalculoEmenda>> {
  const ids = emendas.map((e) => e.id);
  // As telas não carregam a descrição (pesada), mas as regras dependem dela: o item III do art. 7º ("objeto detalhado", Conformidade)
  // lê a descrição de TODA emenda e a pendência de objeto genérico a usa para achar a finalidade. Busca as que faltam, uma vez, em cache.
  const genericas = emendas.filter((e) => !e.descricao).map((e) => e.id);
  const ano = String(exercicio.ano);
  // Descrições e leituras independentes andam juntas; o processo do Compras começa assim que as execuções chegam (não espera as outras).
  const promessaDescricoes = genericas.length ? medir("calculos:descricoes", () => lerComCache("descricoes", ano, async () => [...(await listarDescricoes(genericas))]).then((l) => new Map(l))) : Promise.resolve(new Map<string, string>());
  const promessaExecucoes = medir("calculos:execucoes", () => lerComCache("execucoes", ano, () => listarExecucoes(ids)));
  const promessaCompras = promessaExecucoes.then((execs) => {
    const idsProcessos = execs.map((x) => x.processo_id).filter((x): x is string => !!x);
    return medir("calculos:compras", () => lerComCache("compras-processos", ano, async () => [...(await resumirProcessos(idsProcessos))]).then((l) => new Map(l)).catch(() => new Map<string, ResumoCompras>()));
  });
  const [descricoes, compras, fasesCatalogo, movimentos, execucoes, { fases: manuais, justificadas }, pareceres, catalogo, documentos, vereadores, conciliacoes, itensChecklist, encerramentos, impedimentos, acompanhamentos, tiposCompra, entendimentos] = await Promise.all([
    promessaDescricoes,
    promessaCompras,
    medir("calculos:fases-catalogo", () => lerComCache("fases-catalogo", ano, () => listarFasesCatalogo())),
    movimentosJaCarregados ?? medir("calculos:movimentos", () => lerComCache("movimentos", ano, () => listarMovimentos(ids))),
    promessaExecucoes,
    medir("calculos:fases-justificativas", () => lerComCache("fases-justificativas", ano, () => listarFasesEJustificativas(ids))),
    medir("calculos:pareceres", () => lerComCache("pareceres", ano, () => listarPareceres(exercicio.ano))),
    medir("calculos:catalogo-etapas", () => lerComCache("catalogo-etapas", ano, () => obterCatalogoEtapas())),
    medir("calculos:documentos", () => lerComCache("documentos", ano, () => listarDocumentosResumo(ids))),
    medir("calculos:vereadores", () => lerComCache("vereadores", ano, () => listarVereadores())),
    medir("calculos:conciliacoes", () => lerComCache("conciliacoes", ano, () => listarConciliacoes(ids))),
    medir("calculos:checklist", () => lerComCache("checklist-itens", "ref", () => listarItensChecklist())),
    medir("calculos:encerramentos", () => lerComCache("encerramentos", ano, () => listarEncerramentos(ids))),
    medir("calculos:impedimentos", () => lerComCache("impedimentos-abertos", ano, () => listarImpedimentosAbertos(ids))),
    medir("calculos:acompanhamentos", () => lerComCache("acompanhamentos-conta", ano, () => listarAcompanhamentosConta(ids))),
    medir("calculos:tipos-compra", () => listarTiposCompra()),
    medir("calculos:entendimentos", () => listarEntendimentosVigentes(exercicio.ano)),
  ]);
  if (descricoes.size) emendas = emendas.map((e) => (descricoes.has(e.id) ? { ...e, descricao: descricoes.get(e.id) as string } : e));
  return calcularEmendas({
    compras,
    emendas,
    fasesCatalogo,
    manuais,
    movimentos,
    tiposCompra,
    execucoes,
    conciliacoes,
    encerramentos,
    acompanhamentos,
    impedimentos,
    exercicio,
    entendimentos,
    pareceres,
    justificadas,
    catalogo,
    documentos,
    itensChecklist,
    contasDoExercicio: execucoes,
    partidos: new Map(vereadores.map((v) => [v.id, v.partido])),
    hoje: new Date().toISOString().slice(0, 10),
  });
}

/** Fases calculadas de UMA emenda (para validar, no servidor, o que a tela só mostra). */
export async function calcularFasesDaEmenda(emendaId: string) {
  return (await calcularDaEmenda(emendaId))?.fases ?? null;
}

/** Cálculo completo de UMA emenda (fases, pendências e documentos que faltam), sempre fresco, para as travas do servidor. */
/** Contas bancárias de todas as emendas do exercício (mesmo cache da lista), para a regra de conta repetida. */
export async function contasDoExercicio(ano: number) {
  const anoTxt = String(ano);
  const emendas = await listarEmendasEmCache(ano);
  const ids = emendas.map((e) => e.id);
  return lerComCache("execucoes", anoTxt, () => listarExecucoes(ids));
}

/** Referências que o cálculo de UMA emenda precisa além do próprio detalhe. */
export type ReferenciasUmaEmenda = {
  fasesCatalogo: FaseFluxo[];
  catalogo: CatalogoEtapas;
  exercicio: EntradaResumos["exercicio"];
  pareceres: ParecerExequibilidade[];
  vereadores: { id: string; partido: string | null }[];
  itensChecklist: ItemChecklist[];
  compras: Map<string, ResumoCompras>;
  contasDoExercicio: EntradaResumos["contasDoExercicio"];
  entendimentos: EntradaResumos["entendimentos"];
};

/** ÚNICA montagem da entrada do motor para uma emenda aberta (painel, página e travas do servidor). A lista usa
 *  `calcularEmendasDoExercicio`; as duas entregam os mesmos tipos de dado, então uma emenda nunca é calculada de dois jeitos. */
export function entradaDeUmaEmenda(detalhe: DetalheEmenda, r: ReferenciasUmaEmenda): EntradaResumos {
  const { emenda, execucao } = detalhe;
  return {
    emendas: [emenda],
    fasesCatalogo: r.fasesCatalogo,
    manuais: detalhe.fasesManuais,
    movimentos: detalhe.movimentos,
    tiposCompra: detalhe.tiposCompra,
    compras: r.compras,
    execucoes: execucao ? [execucao] : [],
    conciliacoes: detalhe.conciliacao ? [detalhe.conciliacao] : [],
    encerramentos: detalhe.encerramento ? [detalhe.encerramento] : [],
    acompanhamentos: detalhe.acompanhamento ? [detalhe.acompanhamento] : [],
    impedimentos: detalhe.impedimentos.filter((i) => !i.resolvido_em),
    exercicio: r.exercicio,
    entendimentos: r.entendimentos,
    pareceres: r.pareceres,
    justificadas: detalhe.justificadas,
    catalogo: r.catalogo,
    // Documentos antigos (tabela `documentos`) e os ligados ao Drive: as regras tratam os dois como entregues.
    documentos: [
      ...detalhe.documentos.map((d) => ({ emenda_id: d.emenda_id, tipo: d.tipo, competencia: d.competencia ?? null })),
      ...detalhe.docsDrive.map((d) => ({ emenda_id: emenda.id, tipo: d.tipo as string, competencia: null as number | null, item_chave: d.item_chave ?? null, data_documento: (d as { data_documento?: string | null }).data_documento ?? null })),
    ],
    itensChecklist: r.itensChecklist,
    contasDoExercicio: r.contasDoExercicio,
    partidos: new Map(r.vereadores.map((v) => [v.id, v.partido])),
    hoje: new Date().toISOString().slice(0, 10),
  };
}

export async function calcularDaEmenda(emendaId: string) {
  const detalhe = await obterDetalheEmenda(emendaId);
  if (!detalhe) return null;
  const { emenda, execucao } = detalhe;
  const [fasesCatalogo, catalogo, { exercicio }, pareceres, vereadores, itensChecklist, contas, entendimentos] = await Promise.all([
    listarFasesCatalogo(),
    obterCatalogoEtapas(),
    resolverExercicio(String(emenda.ano)),
    listarPareceres(emenda.ano),
    listarVereadores(),
    listarItensChecklist(),
    contasDoExercicio(emenda.ano),
    listarEntendimentosVigentes(emenda.ano),
  ]);
  const compras = execucao?.processo_id ? await resumirProcessos([execucao.processo_id]).catch(() => new Map()) : new Map();
  const mapa = calcularEmendas(entradaDeUmaEmenda(detalhe, { fasesCatalogo, catalogo, exercicio, pareceres, vereadores, itensChecklist, compras, contasDoExercicio: contas, entendimentos }));
  return mapa.get(emenda.id) ?? null;
}
