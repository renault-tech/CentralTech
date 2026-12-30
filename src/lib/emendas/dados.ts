import "server-only";

import { cache } from "react";

import { lerComCache } from "@/lib/emendas/cache-dados";
import { TIPOS_COMPRA_PADRAO, type TipoCompra } from "@/lib/emendas/tipos-compra";
import { obterUsuarioAtual } from "@/lib/auth/perfil";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import { temAcessoAoModulo } from "@/lib/sso/gerar-link";
import { type DocumentoDrive } from "@/lib/emendas/documentos-drive";
import { cookies } from "next/headers";
import type { Conciliacao } from "@/lib/emendas/conciliacao";
import { exercicioPadrao, regrasDoExercicio, type RegrasAno } from "@/lib/emendas/ciclo/regras-ano";
import { dataNoFuso } from "@/lib/fuso";
import { COOKIE_EXERCICIO } from "@/lib/emendas/exercicio-cookie";
import type { Encerramento } from "@/lib/emendas/encerramento";
import type { AcompanhamentoConta } from "@/lib/emendas/conta-irregular";
import { CATALOGO_PADRAO, type CatalogoEtapas, type InfoEtapa } from "@/lib/emendas/regras";
import type {
  Andamento,
  Beneficiario,
  ChecklistEmenda,
  DocumentoEmenda,
  FaseEmenda,
  FaseFluxo,
  ItemChecklist,
  ParecerExequibilidade,
  PendenciaJustificada,
  Proposta,
  EmendaResumo,
  ExecucaoEmenda,
  Exercicio,
  DiligenciaImpedimento,
  Impedimento,
  MovimentoFinanceiro,
  PerfilEfetivo,
  Remanejamento,
  Secretaria,
  UnidadeOrcamentaria,
  Vereador,
} from "@/types/emendas";
import type { UsuarioHub } from "@/types/database";

/**
 * Leituras do módulo Emendas — sempre com a sessão de quem está logado
 * (`criarClienteEmendas`), nunca com service_role: o que cada pessoa vê é
 * decidido pela RLS do schema `emendas` (permissão por secretaria).
 */

export type ContextoEmendas =
  | { situacao: "sem_login" }
  | { situacao: "inativo" }
  | { situacao: "sem_acesso"; usuario: UsuarioHub }
  | { situacao: "sem_perfil"; usuario: UsuarioHub }
  | {
      situacao: "ok";
      usuario: UsuarioHub;
      perfil: PerfilEfetivo;
      /** Ids das secretarias que a pessoa pode EDITAR ("todas" p/ gestor/admin). */
      editaveis: "todas" | string[];
    };

function falhou(onde: string, error: unknown): never {
  console.error(`[emendas:${onde}]`, error);
  throw new Error("Não foi possível carregar os dados de Emendas. Tente novamente.");
}

export const obterContextoEmendas = cache(async (): Promise<ContextoEmendas> => {
  const usuario = await obterUsuarioAtual();
  if (!usuario) return { situacao: "sem_login" };
  if (!usuario.ativo) return { situacao: "inativo" };
  const emendas = await criarClienteEmendas();
  // Acesso ao módulo, perfil e permissões não dependem um do outro: andam juntos
  // (eram 3 idas ao banco em sequência a cada carga e a cada ação do módulo).
  // Perfil e permissões só valem se o acesso existir — o resultado é descartado
  // caso contrário, e ambos são protegidos por RLS.
  const [temAcesso, { data: perfil, error }, { data: permissoes, error: erroPerm }] = await Promise.all([
    temAcessoAoModulo(usuario.id, usuario.admin_hub, "emendas"),
    emendas.rpc("meu_perfil"),
    emendas.from("permissoes").select("secretaria_id").eq("usuario_id", usuario.id).eq("pode_editar", true),
  ]);
  if (!temAcesso) return { situacao: "sem_acesso", usuario };
  if (error) falhou("meu_perfil", error);
  if (!perfil) return { situacao: "sem_perfil", usuario };

  if (perfil === "admin" || perfil === "gestor") {
    return { situacao: "ok", usuario, perfil, editaveis: "todas" };
  }
  if (erroPerm) falhou("permissoes", erroPerm);
  const editaveis = perfil === "consulta" ? [] : (permissoes ?? []).map((p) => p.secretaria_id);
  return { situacao: "ok", usuario, perfil, editaveis };
});

/** Até onde vai a visão da pessoa: `tudo` (gestor e administrador, ou quem vê todas as secretarias) ou só as secretarias em `nomes`. */
export type Alcance = { tudo: boolean; nomes: string[] };

/**
 * Meta legal, teto, cota e mínimo da Saúde são do município inteiro: comparados com as emendas de uma ou duas secretarias dariam números
 * errados. Quem mostra esses números confere o alcance antes.
 */
export const obterAlcance = cache(async (): Promise<Alcance> => {
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || ctx.editaveis === "todas") return { tudo: true, nomes: [] };
  const emendas = await criarClienteEmendas();
  const [{ data, error }, secretarias] = await Promise.all([
    emendas.from("permissoes").select("secretaria_id").eq("usuario_id", ctx.usuario.id).eq("pode_ver", true),
    listarSecretarias(),
  ]);
  if (error) falhou("alcance", error);
  const ve = new Set((data ?? []).map((p) => p.secretaria_id));
  const ativas = secretarias.filter((s) => s.ativo);
  return { tudo: ativas.every((s) => ve.has(s.id)), nomes: ativas.filter((s) => ve.has(s.id)).map((s) => s.nome) };
});

export function podeEditarSecretaria(ctx: Extract<ContextoEmendas, { situacao: "ok" }>, secretariaId: string) {
  return ctx.editaveis === "todas" || ctx.editaveis.includes(secretariaId);
}

export const listarExercicios = cache(
  async (): Promise<Exercicio[]> =>
    lerComCache("exercicios", "ref", async () => {
      const emendas = await criarClienteEmendas();
      const { data, error } = await emendas.from("exercicios").select("*").order("ano", { ascending: false });
      if (error) falhou("exercicios", error);
      return data ?? [];
    })
);

/** Exercício pedido na URL, senão o mais recente aberto, senão o mais recente. */
/** Regras em vigor no exercício (o que foi configurado, por cima do padrão do ano). */
export async function regrasDoAno(ano: number): Promise<RegrasAno> {
  return regrasDoExercicio((await listarExercicios()).find((e) => e.ano === ano) ?? { ano });
}

export async function resolverExercicio(anoParam?: string | null): Promise<{ exercicio: Exercicio | null; exercicios: Exercicio[] }> {
  const exercicios = await listarExercicios();
  // Prioridade: ano na URL → exercício escolhido no seletor (cookie) → o padrão do calendário (ver `exercicioPadrao`).
  let pedido = Number(anoParam);
  if (!exercicios.some((e) => e.ano === pedido)) {
    try {
      pedido = Number((await cookies()).get(COOKIE_EXERCICIO)?.value);
    } catch {
      pedido = NaN; // fora de uma requisição (sem cookies): cai no padrão
    }
  }
  const exercicio = exercicios.find((e) => e.ano === pedido) ?? exercicioPadrao(exercicios, dataNoFuso(new Date()));
  return { exercicio, exercicios };
}

/**
 * Colunas de `v_emendas` que as telas de lista/painel usam. `descricao` (texto
 * longo, de todas as emendas) fica de fora: só o detalhe e a exportação a leem,
 * e ela inflava o payload do painel e da lista.
 */
const COLUNAS_RESUMO =
  "id,ano,numero,numero_vereador,objeto,valor,saude,modalidade,tipo_execucao,etapa,situacao,etapa_atualizada_em,criado_em,atualizado_em," +
  "funcional_programatica,natureza_despesa,dotacao_texto,ficha,vereador_id,vereador_numero,vereador_nome," +
  "beneficiario_id,beneficiario_nome,beneficiario_cnpj,beneficiario_categoria,unidade_id,unidade_codigo,unidade_nome,secretaria_id,secretaria_nome," +
  "empenhado,liquidado,pago,ultimo_pagamento,remanejada,impedimentos_abertos,situacao_encerramento,saldo_registrado,anulacao_solicitada";

/**
 * Mesma leitura de `listarEmendas`, com cache curto por pessoa. Só para telas de CONSULTA: ações que decidem algo a
 * partir da lista (cota, duplicidade, ajustes) continuam em `listarEmendas`, sempre fresca.
 */
export function listarEmendasEmCache(ano: number): Promise<EmendaResumo[]> {
  return lerComCache("emendas", String(ano), () => listarEmendas(ano));
}

/** `comDescricao` só para a exportação; nas telas `descricao` vem vazia. */
export const listarEmendas = cache(async (ano: number, comDescricao = false): Promise<EmendaResumo[]> => {
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas
    .from("v_emendas")
    .select(comDescricao ? "*" : COLUNAS_RESUMO)
    .eq("ano", ano)
    .order("numero")
    .overrideTypes<Partial<EmendaResumo>[], { merge: false }>();
  if (error) falhou("v_emendas", error);
  return (data ?? []).map((r) => ({
    ...(r as EmendaResumo),
    descricao: r.descricao ?? "",
    valor: Number(r.valor),
    empenhado: Number(r.empenhado),
    liquidado: Number(r.liquidado),
    pago: Number(r.pago),
    impedimentos_abertos: Number(r.impedimentos_abertos),
    saldo_registrado: r.saldo_registrado == null ? null : Number(r.saldo_registrado),
  }));
});

export type MovimentoResumo = Pick<MovimentoFinanceiro, "emenda_id" | "tipo" | "numero" | "data" | "valor" | "tipo_compra">;

/** Movimentos financeiros das emendas visíveis (RLS) — alimentam a curva de
 * pagamentos e os alertas (empenho repetido, pago sem data…). Lotes de 150 ids
 * (limite de tamanho da URL do PostgREST) rodam em paralelo. */
export async function listarMovimentos(idsEmendas: string[]): Promise<MovimentoResumo[]> {
  if (idsEmendas.length === 0) return [];
  const emendas = await criarClienteEmendas();
  const lotes = await Promise.all(
    lotesDe(idsEmendas, 150).map(async (lote) => {
      const { data, error } = await emendas
        .from("movimentos_financeiros")
        .select("emenda_id,tipo,numero,data,valor,tipo_compra")
        .in("emenda_id", lote);
      if (error) falhou("movimentos", error);
      return (data ?? []).map((m) => ({ ...m, valor: Number(m.valor) }));
    })
  );
  return lotes.flat();
}

function lotesDe<T>(itens: T[], tamanho: number): T[][] {
  const saida: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) saida.push(itens.slice(i, i + tamanho));
  return saida;
}

/** Parceria/execução das emendas (exportação). */
export async function listarExecucoes(idsEmendas: string[]): Promise<ExecucaoEmenda[]> {
  if (idsEmendas.length === 0) return [];
  const emendas = await criarClienteEmendas();
  const lotes = await Promise.all(
    lotesDe(idsEmendas, 150).map(async (lote) => {
      const { data, error } = await emendas.from("execucao").select("*").in("id", lote);
      if (error) falhou("execucao", error);
      return data ?? [];
    })
  );
  return lotes.flat();
}

/** Conciliações com o IPM das emendas pedidas (só existe linha onde houve o que registrar). */
export async function listarConciliacoes(idsEmendas: string[]): Promise<Conciliacao[]> {
  if (idsEmendas.length === 0) return [];
  const emendas = await criarClienteEmendas();
  const lotes = await Promise.all(
    lotesDe(idsEmendas, 150).map(async (lote) => {
      const { data, error } = await emendas.from("conciliacoes").select("*").in("id", lote);
      // Acessório: se a leitura falhar, as telas funcionam sem ela.
      return error ? [] : (data ?? []);
    })
  );
  return lotes.flat() as Conciliacao[];
}

/** Impedimentos ainda abertos das emendas (prazos de regularização e do ofício ao vereador). */
export async function listarImpedimentosAbertos(idsEmendas: string[]): Promise<(Pick<Impedimento, "id" | "emenda_id" | "tipo" | "situacao" | "prazo_regularizacao" | "oficio_numero" | "oficio_prazo_resposta" | "protocolo_camara" | "resolvido_em">)[]> {
  if (idsEmendas.length === 0) return [];
  const emendas = await criarClienteEmendas();
  const lotes = await Promise.all(
    lotesDe(idsEmendas, 150).map(async (lote) => {
      const { data, error } = await emendas.from("impedimentos").select("id,emenda_id,tipo,situacao,prazo_regularizacao,oficio_numero,oficio_prazo_resposta,protocolo_camara,resolvido_em").in("emenda_id", lote).is("resolvido_em", null);
      return error ? [] : (data ?? []);
    })
  );
  return lotes.flat() as Awaited<ReturnType<typeof listarImpedimentosAbertos>>;
}

export async function listarEncerramentos(idsEmendas: string[]): Promise<Encerramento[]> {
  if (idsEmendas.length === 0) return [];
  const emendas = await criarClienteEmendas();
  const lotes = await Promise.all(
    lotesDe(idsEmendas, 150).map(async (lote) => {
      const { data, error } = await emendas.from("encerramentos").select("*").in("id", lote);
      return error ? [] : (data ?? []);
    })
  );
  return lotes.flat() as Encerramento[];
}

/** Linhas de acompanhamento com os campos da conta irregular e da glosa (só existem onde algo foi registrado). */
export async function listarAcompanhamentosConta(idsEmendas: string[]): Promise<AcompanhamentoConta[]> {
  if (idsEmendas.length === 0) return [];
  const emendas = await criarClienteEmendas();
  const lotes = await Promise.all(
    lotesDe(idsEmendas, 150).map(async (lote) => {
      const { data, error } = await emendas
        .from("acompanhamentos")
        .select("id,conta_irregular_em,conta_irregular_motivo,conta_irregular_conta,conta_irregular_valor,conta_irregular_referencia,valor_glosado,glosa_observacao,glosa_devolvida_em,prestacao_situacao")
        .in("id", lote);
      return error ? [] : (data ?? []);
    })
  );
  return lotes.flat() as AcompanhamentoConta[];
}

export const listarVereadores = cache(
  async (): Promise<Vereador[]> =>
    // Tabela de referência pequena: em cache curto por pessoa (toda gravação do módulo invalida).
    lerComCache("vereadores", "ref", async () => {
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.from("vereadores").select("*").order("numero");
  if (error) falhou("vereadores", error);
  return data ?? [];
})
);

export const listarSecretarias = cache(async (): Promise<Secretaria[]> => {
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.from("secretarias").select("*").order("nome");
  if (error) falhou("secretarias", error);
  return data ?? [];
});

export const listarUnidades = cache(
  async (): Promise<UnidadeOrcamentaria[]> =>
    // Tabela de referência pequena: em cache curto por pessoa (toda gravação do módulo invalida).
    lerComCache("unidades", "ref", async () => {
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.from("unidades_orcamentarias").select("*").order("codigo");
  if (error) falhou("unidades", error);
  return data ?? [];
})
);

export const listarBeneficiarios = cache(
  async (): Promise<Beneficiario[]> =>
    // Tabela de referência pequena: em cache curto por pessoa (toda gravação do módulo invalida).
    lerComCache("beneficiarios", "ref", async () => {
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.from("beneficiarios").select("*").order("nome");
  if (error) falhou("beneficiarios", error);
  return data ?? [];
})
);

/** Catálogo de tipos de compra do empenho. Se a leitura falhar, usa a lista padrão (a tela nunca fica sem opções). */
export const listarTiposCompra = cache(
  async (): Promise<TipoCompra[]> =>
    lerComCache("tipos-compra", "ref", async () => {
      const emendas = await criarClienteEmendas();
      const { data, error } = await emendas.from("tipos_compra").select("chave,nome,grupo,fundamento,ordem,ativo").order("ordem");
      if (error || !data?.length) return TIPOS_COMPRA_PADRAO;
      return data as TipoCompra[];
    })
);

/** Catálogo de fases por tipo de execução (Configurações → Fases). */
export const listarFasesCatalogo = cache(
  async (): Promise<FaseFluxo[]> =>
    // Tabela de referência pequena: em cache curto por pessoa (toda gravação do módulo invalida).
    lerComCache("fluxo_fases", "ref", async () => {
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.from("fluxo_fases").select("*").order("ordem");
  if (error) falhou("fluxo_fases", error);
  return data ?? [];
})
);

export const listarItensChecklist = cache(async (): Promise<ItemChecklist[]> => {
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.from("checklist_itens").select("*").order("ordem");
  if (error) falhou("checklist_itens", error);
  return data ?? [];
});

export const listarPareceres = cache(async (ano: number): Promise<ParecerExequibilidade[]> => {
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.from("pareceres_exequibilidade").select("*").eq("ano", ano);
  if (error) falhou("pareceres", error);
  return data ?? [];
});

/** Documentos (só tipo e competência) das emendas visíveis — alimentam a conformidade com a IN 05/2025. */
export async function listarDocumentosResumo(idsEmendas: string[]): Promise<{ emenda_id: string; tipo: string; competencia: number | null; item_chave?: string | null; data_documento?: string | null }[]> {
  if (idsEmendas.length === 0) return [];
  const emendas = await criarClienteEmendas();
  const lotes = await Promise.all(
    lotesDe(idsEmendas, 150).map(async (lote) => {
      const [{ data, error }, drive] = await Promise.all([
        emendas.from("documentos").select("emenda_id,tipo,competencia").in("emenda_id", lote),
        // Os documentos ligados no Drive contam como entregues (o arquivo em si nunca fica no banco).
        emendas.from("documentos_drive").select("emenda_id,tipo,item_chave,data_documento").is("substituido_em", null).in("emenda_id", lote),
      ]);
      if (error) falhou("documentos", error);
      const antigos = (data ?? []).map((x) => ({ emenda_id: x.emenda_id as string, tipo: x.tipo as string, competencia: (x.competencia as number | null) ?? null }));
      const doDrive = (drive.error ? [] : drive.data ?? []).map((x) => ({ emenda_id: x.emenda_id as string, tipo: x.tipo as string, competencia: null as number | null, item_chave: (x.item_chave as string | null) ?? null, data_documento: (x.data_documento as string | null) ?? null }));
      return [...antigos, ...doDrive];
    })
  );
  return lotes.flat();
}

/** Fases manuais e justificativas das emendas visíveis, em lotes paralelos. */
export async function listarFasesEJustificativas(idsEmendas: string[]): Promise<{ fases: FaseEmenda[]; justificadas: PendenciaJustificada[] }> {
  if (idsEmendas.length === 0) return { fases: [], justificadas: [] };
  const emendas = await criarClienteEmendas();
  const lotes = await Promise.all(
    lotesDe(idsEmendas, 150).map(async (lote) => {
      const [f, j] = await Promise.all([
        emendas.from("emenda_fases").select("*").in("emenda_id", lote),
        emendas.from("pendencias_justificadas").select("*").in("emenda_id", lote),
      ]);
      if (f.error) falhou("emenda_fases", f.error);
      if (j.error) falhou("pendencias_justificadas", j.error);
      return { fases: f.data ?? [], justificadas: j.data ?? [] };
    })
  );
  return { fases: lotes.flatMap((l) => l.fases), justificadas: lotes.flatMap((l) => l.justificadas) };
}

export type DetalheEmenda = {
  emenda: EmendaResumo;
  andamentos: Andamento[];
  movimentos: MovimentoFinanceiro[];
  impedimentos: Impedimento[];
  /** Diligências feitas para sanar os impedimentos. */
  diligencias: DiligenciaImpedimento[];
  remanejamentos: Remanejamento[];
  documentos: DocumentoEmenda[];
  execucao: ExecucaoEmenda | null;
  fasesManuais: FaseEmenda[];
  checklist: ChecklistEmenda[];
  justificadas: PendenciaJustificada[];
  /** Links para os documentos no Drive (nenhum arquivo fica no banco). */
  docsDrive: DocumentoDrive[];
  /** Versões antigas (substituídas): guardadas no histórico de cada documento, nunca apagadas. */
  docsHistorico: DocumentoDrive[];
  conciliacao: Conciliacao | null;
  encerramento: Encerramento | null;
  /** Linha de acompanhamento (conta irregular e glosa), quando existe. */
  acompanhamento: AcompanhamentoConta | null;
  /** Catálogo de tipos de compra do empenho (lista da caixa "Lançar movimento"). */
  tiposCompra: TipoCompra[];
};

export async function obterDetalheEmenda(id: string): Promise<DetalheEmenda | null> {
  const emendas = await criarClienteEmendas();
  // Cadastro e registros filhos numa rodada só (antes: o cadastro primeiro e só depois os 12 filhos).
  const [{ data: emenda, error }, andamentos, movimentos, impedimentos, remanejamentos, documentos, execucao, fasesManuais, checklist, justificadas, docsDrive, conciliacao, encerramento, acompanhamento, tiposCompra] = await Promise.all([
    emendas.from("v_emendas").select("*").eq("id", id).maybeSingle(),
    emendas.from("andamentos").select("*").eq("emenda_id", id).order("data", { ascending: false }).order("criado_em", { ascending: false }),
    emendas.from("movimentos_financeiros").select("*").eq("emenda_id", id).order("criado_em"),
    emendas.from("impedimentos").select("*").eq("emenda_id", id).order("criado_em", { ascending: false }),
    emendas.from("remanejamentos").select("*").eq("emenda_id", id).order("criado_em", { ascending: false }),
    emendas.from("documentos").select("*").eq("emenda_id", id).order("criado_em", { ascending: false }),
    emendas.from("execucao").select("*").eq("id", id).maybeSingle(),
    emendas.from("emenda_fases").select("*").eq("emenda_id", id),
    emendas.from("emenda_checklist").select("*").eq("emenda_id", id),
    emendas.from("pendencias_justificadas").select("*").eq("emenda_id", id),
    emendas
      .from("documentos_drive")
      .select("id,tipo,titulo,drive_file_id,drive_versao,publico,no_app,conferido_em,leitura_aviso,item_chave,data_documento,criado_em,substituido_em,substituido_por,motivo_substituicao")
      .eq("emenda_id", id)
      .order("tipo")
      .order("titulo"),
    emendas.from("conciliacoes").select("*").eq("id", id).maybeSingle(),
    emendas.from("encerramentos").select("*").eq("id", id).maybeSingle(),
    emendas.from("acompanhamentos").select("id,conta_irregular_em,conta_irregular_motivo,conta_irregular_conta,conta_irregular_valor,conta_irregular_referencia,valor_glosado,glosa_observacao,glosa_devolvida_em,prestacao_situacao").eq("id", id).maybeSingle(),
    listarTiposCompra(),
  ]);
  if (error) falhou("detalhe", error);
  if (!emenda) return null;
  const idsImp = (impedimentos.data ?? []).map((x) => x.id);
  const { data: dilig } = idsImp.length ? await emendas.from("impedimento_diligencias").select("*").in("impedimento_id", idsImp).order("data").order("criado_em") : { data: [] };
  const diligencias = (dilig ?? []) as DiligenciaImpedimento[];
  for (const r of [andamentos, movimentos, impedimentos, remanejamentos, documentos, execucao, fasesManuais, checklist, justificadas]) {
    if (r.error) falhou("detalhe-filhos", r.error);
  }

  const docsTodos = ((docsDrive.error ? [] : docsDrive.data) ?? []) as DocumentoDrive[];
  const docsLista = docsTodos.filter((d) => !d.substituido_em);
  const docsHistorico = docsTodos.filter((d) => d.substituido_em);
  // Mesmo arquivo ligado a outras emendas? (só sinaliza; pode ser legítimo, ex.: um extrato com várias emendas)
  if (docsLista.length) {
    // Uma consulta só (antes eram duas em sequência): o número vem junto, pela chave estrangeira.
    const { data } = await emendas
      .from("documentos_drive")
      .select("drive_file_id, emendas!inner(numero)")
      .in("drive_file_id", docsLista.map((d) => d.drive_file_id))
      .neq("emenda_id", id);
    const outros = (data ?? []) as unknown as { drive_file_id: string; emendas: { numero: number } | { numero: number }[] | null }[];
    if (outros.length) {
      const numeroDe = (o: (typeof outros)[number]) => (Array.isArray(o.emendas) ? o.emendas[0]?.numero : o.emendas?.numero) ?? null;
      for (const d of docsLista) {
        const lista = outros.filter((o) => o.drive_file_id === d.drive_file_id).map(numeroDe).filter((n): n is number => n != null);
        if (lista.length) d.tambem_em = [...new Set(lista)].sort((x, y) => x - y);
      }
    }
  }

  return {
    emenda: {
      ...emenda,
      valor: Number(emenda.valor),
      empenhado: Number(emenda.empenhado),
      liquidado: Number(emenda.liquidado),
      pago: Number(emenda.pago),
      impedimentos_abertos: Number(emenda.impedimentos_abertos),
      saldo_registrado: emenda.saldo_registrado == null ? null : Number(emenda.saldo_registrado),
    },
    andamentos: andamentos.data ?? [],
    movimentos: (movimentos.data ?? []).map((m) => ({ ...m, valor: Number(m.valor) })),
    impedimentos: impedimentos.data ?? [],
    diligencias,
    remanejamentos: remanejamentos.data ?? [],
    documentos: documentos.data ?? [],
    execucao: execucao.data ?? null,
    fasesManuais: fasesManuais.data ?? [],
    checklist: checklist.data ?? [],
    justificadas: justificadas.data ?? [],
    // Os links do Drive são acessório: se a leitura falhar, a emenda abre do mesmo jeito, sem eles.
    docsDrive: docsLista,
    docsHistorico,
    conciliacao: (conciliacao.error ? null : conciliacao.data) as Conciliacao | null,
    encerramento: (encerramento.error ? null : encerramento.data) as Encerramento | null,
    acompanhamento: (acompanhamento.error ? null : acompanhamento.data) as AcompanhamentoConta | null,
    tiposCompra,
  };
}

/**
 * Fases e fluxos (Configurações → Fases). Se as tabelas não responderem, cai no
 * catálogo padrão — as telas seguem funcionando com as fases de origem.
 */
export const obterCatalogoEtapas = cache(async (): Promise<CatalogoEtapas> => {
  const emendas = await criarClienteEmendas();
  const [{ data: etapas, error: erroEtapas }, { data: fluxo, error: erroFluxo }] = await Promise.all([
    emendas.from("etapas").select("*"),
    emendas.from("fluxo_etapas").select("*").order("ordem"),
  ]);
  if (erroEtapas || erroFluxo || !etapas?.length || !fluxo?.length) {
    console.error("[obterCatalogoEtapas] usando o catálogo padrão:", erroEtapas ?? erroFluxo);
    return CATALOGO_PADRAO;
  }
  const mapa: Record<string, InfoEtapa> = {};
  for (const e of etapas) mapa[e.chave] = { chave: e.chave, nome: e.nome, cor: e.cor, grupo: e.grupo, fixa: e.fixa };
  const fluxos: CatalogoEtapas["fluxos"] = { repasse: [], direta: [] };
  for (const f of fluxo) if (mapa[f.chave]) fluxos[f.modalidade].push({ chave: f.chave, ativa: f.ativa });
  return { etapas: mapa, fluxos };
});

/** Quantas emendas estão hoje em cada fase e quantos andamentos já a usaram,
 * por modalidade — a tela de Fases usa para decidir entre desativar e excluir. */
export type UsoEtapa = { emendas: number; andamentos: number };

export async function usoDasEtapas(): Promise<Record<"repasse" | "direta", Record<string, UsoEtapa>>> {
  const emendas = await criarClienteEmendas();
  const [{ data: lista, error: e1 }, { data: andamentos, error: e2 }] = await Promise.all([
    emendas.from("emendas").select("id, modalidade, etapa"),
    emendas.from("andamentos").select("emenda_id, etapa"),
  ]);
  if (e1) falhou("emendas", e1);
  if (e2) falhou("andamentos", e2);
  const uso: Record<"repasse" | "direta", Record<string, UsoEtapa>> = { repasse: {}, direta: {} };
  const modalidadeDe = new Map((lista ?? []).map((e) => [e.id, e.modalidade]));
  const ref = (m: "repasse" | "direta", c: string) => (uso[m][c] ??= { emendas: 0, andamentos: 0 });
  for (const e of lista ?? []) ref(e.modalidade, e.etapa).emendas += 1;
  for (const a of andamentos ?? []) {
    const m = modalidadeDe.get(a.emenda_id);
    if (m) ref(m, a.etapa).andamentos += 1;
  }
  return uso;
}

export type PropostaListada = Proposta & {
  emenda_numero: number;
  emenda_objeto: string;
  autor_nome: string | null;
  /** Quem aprovou ou rejeitou (nulo enquanto pendente). */
  decisor_nome: string | null;
  /** Só para o gestor: o processo do Compras proposto, por extenso, para conferir se é o certo. */
  processo_proposto?: string;
  /** Correção de lançamento: o lançamento que será corrigido (tipo, valor, nº e data de hoje), para decidir sabendo o que é. */
  movimento?: { tipo: string; valor: number; numero: string | null; data: string | null; observacao: string | null } | null;
};

/** Propostas visíveis a quem pede (RLS: gestor vê todas; os demais, só as próprias). */
export async function listarPropostas(status: "pendente" | "decididas"): Promise<PropostaListada[]> {
  const emendas = await criarClienteEmendas();
  const consulta = emendas.from("propostas").select("*").order("criado_em", { ascending: false }).limit(500);
  const { data, error } = await (status === "pendente" ? consulta.in("status", ["pendente", "conflito"]) : consulta.in("status", ["aprovada", "rejeitada"]).limit(100));
  if (error) falhou("propostas", error);
  const propostas = data ?? [];
  if (propostas.length === 0) return [];
  const ids = Array.from(new Set(propostas.map((p) => p.emenda_id)));
  const { data: ems } = await emendas.from("v_emendas").select("id,numero,objeto").in("id", ids.slice(0, 150));
  const porId = new Map((ems ?? []).map((e) => [e.id, e]));
  const autores = Array.from(new Set(propostas.flatMap((p) => [p.autor, p.decidido_por]).filter((x): x is string => !!x)));
  const nomes = new Map<string, string>();
  if (autores.length) {
    const hub = await (await import("@/lib/supabase/server")).criarClienteServidor();
    const { data: us } = await hub.from("usuarios").select("id,nome").in("id", autores);
    for (const u of us ?? []) nomes.set(u.id, u.nome);
  }
  // O gestor decide se o processo proposto é o correto: mostra número, objeto e situação em vez do uuid.
  const ctx = await obterContextoEmendas();
  const processos = new Map<string, string>();
  if (ctx.situacao === "ok" && (ctx.perfil === "gestor" || ctx.perfil === "admin")) {
    const { buscarProcessoPorId } = await import("@/lib/emendas/compras");
    const idsProcesso = Array.from(
      new Set(propostas.filter((p) => p.campo === "processo_id" && typeof p.valor_proposto === "string" && /^[0-9a-f-]{36}$/i.test(p.valor_proposto)).map((p) => p.valor_proposto as string))
    );
    await Promise.all(
      idsProcesso.map(async (id) => {
        const pr = await buscarProcessoPorId(id).catch(() => null);
        if (pr) processos.set(id, `${pr.numero}${pr.numero_licitacao ? ` · ${pr.numero_licitacao}` : ""} — ${pr.objeto}${pr.setor ? ` (setor ${pr.setor})` : ""}`);
      })
    );
  }
  const idsMov = propostas.filter((p) => p.alvo === "movimentos" && p.campo === "correcao" && p.chave).map((p) => p.chave as string);
  const movs = new Map<string, NonNullable<PropostaListada["movimento"]>>();
  if (idsMov.length) {
    const { data: ms } = await emendas.from("movimentos_financeiros").select("id,tipo,valor,numero,data,observacao").in("id", idsMov.slice(0, 150));
    for (const m of ms ?? []) movs.set(m.id as string, { tipo: m.tipo as string, valor: Number(m.valor), numero: (m.numero as string | null) ?? null, data: (m.data as string | null) ?? null, observacao: (m.observacao as string | null) ?? null });
  }
  return propostas.map((p) => ({
    ...p,
    movimento: p.alvo === "movimentos" && p.campo === "correcao" && p.chave ? (movs.get(p.chave) ?? null) : undefined,
    processo_proposto: typeof p.valor_proposto === "string" ? processos.get(p.valor_proposto) : undefined,
    emenda_numero: porId.get(p.emenda_id)?.numero ?? 0,
    emenda_objeto: porId.get(p.emenda_id)?.objeto ?? "",
    autor_nome: p.autor ? (nomes.get(p.autor) ?? null) : null,
    decisor_nome: p.decidido_por ? (nomes.get(p.decidido_por) ?? null) : null,
  }));
}

export const contarPropostasPendentes = cache(async (): Promise<number> => {
  const emendas = await criarClienteEmendas();
  const { count } = await emendas.from("propostas").select("id", { count: "exact", head: true }).eq("status", "pendente");
  return count ?? 0;
});

/** Documentos enviados que esperam análise (o gestor vê todos; os demais, só os próprios: a RLS decide). */
export const contarEnviosAguardando = cache(async (): Promise<number> => {
  const emendas = await criarClienteEmendas();
  const { count } = await emendas.from("documentos_enviados").select("id", { count: "exact", head: true }).eq("status", "aguardando");
  return count ?? 0;
});

/** Descrição (texto longo da planilha) só das emendas pedidas: as telas não a carregam, mas algumas regras precisam dela. */
export async function listarDescricoes(ids: string[]): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  if (!ids.length) return m;
  const emendas = await criarClienteEmendas();
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await emendas.from("emendas").select("id,descricao").in("id", ids.slice(i, i + 100));
    for (const r of data ?? []) m.set(r.id as string, (r.descricao as string) ?? "");
  }
  return m;
}
