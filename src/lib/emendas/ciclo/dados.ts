import "server-only";

import { cache } from "react";

import { lerComCache } from "@/lib/emendas/cache-dados";
import { cotaConfirmada } from "@/lib/emendas/ciclo/definicoes";
import type { Entendimento } from "@/lib/emendas/ciclo/entendimentos";
import { planilhasEmUso } from "@/lib/emendas/ciclo/planilha-em-uso";
import type { Prazo } from "@/lib/emendas/ciclo/prazos";
import { normalizarNome, type ContextoPre, type HistoricoEntidade, type LinhaRemessa } from "@/lib/emendas/ciclo/pre-avaliacao";
import type { LinhaDevolutiva } from "@/lib/emendas/ciclo/cruzamento";
import { listarBeneficiarios, listarUnidades, listarVereadores } from "@/lib/emendas/dados";
import { calcularLimites } from "@/lib/emendas/limites-exercicio";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import type { AvaliacaoRow, Exercicio, NormaDispositivoRow, NormaRow, RemessaRow } from "@/types/emendas";

/**
 * Leituras da preparação do exercício (leis, entendimentos, prazos, planilhas e avaliações). Tudo sob a RLS de quem pede.
 * Se a migration `20261230000000` ainda não foi aplicada, as tabelas não existem: as leituras devolvem vazio e
 * `cicloDisponivel` diz à tela que falta ativar, em vez de derrubar o módulo inteiro.
 */
const NAO_EXISTE = new Set(["42P01", "PGRST205", "PGRST204", "42703"]);
const ausente = (e: { code?: string } | null) => !!e?.code && NAO_EXISTE.has(e.code);

export const cicloDisponivel = cache(async (): Promise<boolean> => {
  const db = await criarClienteEmendas();
  const { error } = await db.from("prazos").select("id", { head: true, count: "exact" }).limit(1);
  return !ausente(error);
});

export const listarEntendimentos = cache(async (ano: number): Promise<Entendimento[]> => {
  const db = await criarClienteEmendas();
  const { data, error } = await db.from("entendimentos").select("*").eq("ano", ano).order("criado_em");
  if (error && !ausente(error)) console.error("[entendimentos]", error.code, error.message);
  return (data ?? []) as Entendimento[];
});

/** Só os vigentes, em cache: alimentam o cálculo de todas as pendências. */
export async function listarEntendimentosVigentes(ano: number): Promise<Entendimento[]> {
  const todos = await lerComCache("entendimentos", String(ano), () => listarEntendimentos(ano)).catch(() => []);
  return todos.filter((e) => e.situacao === "vigente");
}

export type NormaComDispositivos = NormaRow & { dispositivos: NormaDispositivoRow[] };

export const listarNormas = cache(async (ano: number): Promise<NormaComDispositivos[]> => {
  const db = await criarClienteEmendas();
  const { data: normas, error } = await db.from("normas").select("*").eq("ano", ano).order("tipo");
  if (error || !normas?.length) {
    if (error && !ausente(error)) console.error("[normas]", error.code, error.message);
    return [];
  }
  const { data: disp } = await db.from("norma_dispositivos").select("*").in("norma_id", normas.map((n) => n.id)).order("ordem");
  return normas.map((n) => ({ ...n, dispositivos: (disp ?? []).filter((d) => d.norma_id === n.id) }));
});

export const listarPrazos = cache(async (ano: number): Promise<Prazo[]> => {
  const db = await criarClienteEmendas();
  const { data, error } = await db.from("prazos").select("*").eq("ano", ano).order("fim");
  if (error && !ausente(error)) console.error("[prazos]", error.code, error.message);
  return (data ?? []).map((p) => ({ ...p, chave: p.chave ?? "" }));
});

/**
 * Já há lançamento financeiro no ano: a preparação não mexe mais nele. Mesma regra do gatilho `bloquear_preparacao_em_execucao`: conta
 * qualquer lançamento, inclusive empenho já anulado, para a tela, o servidor e o banco nunca discordarem.
 */
export const emExecucao = cache(async (ano: number): Promise<boolean> => {
  const db = await criarClienteEmendas();
  const { data, error } = await db.from("movimentos_financeiros").select("id,emendas!inner(ano)").eq("emendas.ano", ano).limit(1);
  if (error) console.error("[emExecucao]", error.code, error.message);
  // Sem resposta do banco, trata como em execução: na dúvida, não altera.
  return !!error || (data ?? []).length > 0;
});

export type RemessaCompleta = RemessaRow & { linhas: LinhaDevolutiva[] };

export const listarRemessas = cache(async (ano: number): Promise<RemessaRow[]> => {
  const db = await criarClienteEmendas();
  const { data, error } = await db.from("remessas").select("*").eq("ano", ano).order("criado_em", { ascending: false });
  if (error && !ausente(error)) console.error("[remessas]", error.code, error.message);
  return (data ?? []).map((r) => ({ ...r, total: Number(r.total), avisos: Array.isArray(r.avisos) ? r.avisos : [] }));
});

/** A planilha em uso (Câmara, ou a devolutiva feita sobre ela) com as linhas que a pessoa pode ver. */
export const remessaVigente = cache(async (ano: number, origem: "camara" | "devolutiva"): Promise<RemessaCompleta | null> => {
  const r = planilhasEmUso(await listarRemessas(ano))[origem];
  if (!r) return null;
  const db = await criarClienteEmendas();
  const linhas: LinhaDevolutiva[] = [];
  for (let de = 0; ; de += 1000) {
    const { data } = await db.from("remessa_linhas").select("dados").eq("remessa_id", r.id).order("ordem").range(de, de + 999);
    linhas.push(...(data ?? []).map((l) => l.dados as unknown as LinhaDevolutiva));
    if ((data ?? []).length < 1000) break;
  }
  return { ...r, linhas };
});

/** Avaliações feitas sobre uma planilha da Câmara; com `outras`, as das planilhas anteriores do mesmo ano (histórico, não valem). */
export const listarAvaliacoes = cache(async (ano: number, camaraId: string, outras = false): Promise<AvaliacaoRow[]> => {
  const db = await criarClienteEmendas();
  const todas: AvaliacaoRow[] = [];
  for (let de = 0; ; de += 1000) {
    const base = db.from("avaliacoes").select("*").eq("ano", ano);
    const { data, error } = await (outras ? base.neq("remessa_id", camaraId) : base.eq("remessa_id", camaraId)).order("avaliado_em", { ascending: false }).order("id").range(de, de + 999);
    if (error && !ausente(error)) console.error("[avaliacoes]", error.code, error.message);
    todas.push(...(data ?? []));
    if ((data ?? []).length < 1000) return todas;
  }
});

/** O que aconteceu com cada entidade no exercício anterior: prestação, glosa, impedimento e conta. */
async function historicoDasEntidades(anoAnterior: number): Promise<Map<string, HistoricoEntidade[]>> {
  const db = await criarClienteEmendas();
  const saida = new Map<string, HistoricoEntidade[]>();
  const { data: ems } = await db.from("v_emendas").select("id,numero,beneficiario_nome,beneficiario_categoria").eq("ano", anoAnterior).limit(2000);
  const deEntidade = (ems ?? []).filter((e) => e.beneficiario_nome && e.beneficiario_categoria !== "orgao_municipal");
  if (!deEntidade.length) return saida;
  const porId = new Map(deEntidade.map((e) => [e.id as string, e]));
  const ids = [...porId.keys()];
  const hoje = new Date().toISOString().slice(0, 10);
  const [acomp, impeds, execs] = await Promise.all([
    db.from("acompanhamentos").select("id,prestacao_situacao,valor_glosado,glosa_devolvida_em,conta_irregular_em").in("id", ids),
    db.from("impedimentos").select("emenda_id,tipo").in("emenda_id", ids),
    db.from("execucao").select("id,vigencia_fim").in("id", ids),
  ]);
  const add = (id: string, tipo: HistoricoEntidade["tipo"]) => {
    const e = porId.get(id);
    if (!e) return;
    const k = normalizarNome(e.beneficiario_nome as string);
    saida.set(k, [...(saida.get(k) ?? []), { ano: anoAnterior, numero: Number(e.numero), tipo }]);
  };
  const prestacao = new Map((acomp.data ?? []).map((a) => [a.id as string, a]));
  for (const a of acomp.data ?? []) {
    if (a.prestacao_situacao === "rejeitada") add(a.id, "prestacao_rejeitada");
    if (Number(a.valor_glosado ?? 0) > 0 && !a.glosa_devolvida_em) add(a.id, "glosa");
    if (a.conta_irregular_em) add(a.id, "conta_irregular");
  }
  for (const x of execs.data ?? []) {
    const sit = prestacao.get(x.id as string)?.prestacao_situacao ?? "pendente";
    if (sit !== "pendente" || !x.vigencia_fim) continue;
    const limite = new Date(Date.parse(`${x.vigencia_fim}T00:00:00Z`) + 90 * 86_400_000).toISOString().slice(0, 10);
    if (limite < hoje) add(x.id as string, "prestacao_atrasada");
  }
  for (const i of impeds.data ?? []) add(i.emenda_id, i.tipo === "recusa" ? "recusa" : "impedimento");
  return saida;
}

/** Tudo o que a pré-avaliação precisa saber além da planilha. */
export async function contextoDaPreAvaliacao(ex: Exercicio): Promise<ContextoPre> {
  const [normas, vereadores, unidades, beneficiarios, historico] = await Promise.all([
    listarNormas(ex.ano),
    listarVereadores(),
    listarUnidades(),
    listarBeneficiarios(),
    lerComCache("ciclo-historico", String(ex.ano - 1), async () => [...(await historicoDasEntidades(ex.ano - 1))]).then((l) => new Map(l)).catch(() => new Map<string, HistoricoEntidade[]>()),
  ]);
  const lim = calcularLimites({ rcl: ex.rcl, rclRestos: ex.rcl_restos, percentualTeto: ex.percentual_rcl, percentualRestos: ex.restos_teto_pct, restosValorManual: ex.restos_teto_valor, aprovadoLoa: null, somaEmendas: 0 });
  return {
    ano: ex.ano,
    cotaPorVereador: Number(ex.cota_por_vereador),
    cotaConfirmada: cotaConfirmada(ex, normas),
    saudeMinPct: Number(ex.percentual_saude_min),
    teto: lim.tetoValor,
    vereadores: vereadores.map((v) => ({ numero: v.numero, nome: v.nome, ativo: v.ativo })),
    unidades: unidades.map((u) => ({ codigo: u.codigo, nome: u.nome, secretaria_id: u.secretaria_id, saude: /sa[úu]de/i.test(u.nome) })),
    beneficiarios: beneficiarios.map((b) => ({ nome: b.nome, cnpj: b.cnpj, categoria: b.categoria })),
    historico,
  };
}

export type { LinhaRemessa };
