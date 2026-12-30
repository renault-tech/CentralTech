"use server";

import { revalidateTag } from "next/cache";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { z } from "zod";

import { cnpjValido } from "@/lib/emendas/portal-verificacao";

import { TAG_PORTAL } from "@/lib/emendas/portal-tag";

import { criarClienteAdmin, criarClienteAdminBruto } from "@/lib/supabase/admin";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { confirmarSeMudou } from "@/lib/emendas/ciclo/confirmar";
import { exigirDecisor } from "@/lib/emendas/master";
import { ehGestor } from "@/lib/emendas/regras";
import { garantirBeneficiarios } from "@/lib/emendas/ciclo/beneficiarios";
import { validarDocumento } from "@/lib/emendas/documentos";
import { CATEGORIAS, tipoDaCategoria } from "@/lib/emendas/categorias";
import { lerPlanilha, type LinhaImportacao } from "@/lib/emendas/importacao/planilha";
import { compararPlanilha, novoDoRemanejamento, type EmendaCadastrada, type ResultadoComparacao } from "@/lib/emendas/importacao/ajustes";
import type { Resultado } from "@/lib/emendas/actions";
import type { Exercicio } from "@/types/emendas";
import { qtd } from "@/lib/plural";

/**
 * Configurações do módulo Emendas (catálogos, permissões, importação).
 * Mesma regra das demais ações: a permissão de verdade é a RLS/RPC do
 * schema `emendas`; aqui só valida e traduz.
 */

function traduzir(erro: { message?: string; code?: string } | null | undefined): string {
  const m = erro?.message ?? "";
  if (erro?.code === "42501" || /row-level security/i.test(m)) return "Sem permissão para esta alteração.";
  if (/duplicate key|unique/i.test(m)) return "Já existe um cadastro com esse número/nome/código.";
  if (/check constraint/i.test(m)) return "Valor fora do formato aceito.";
  if (m && /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(m) && !/^(new row|null value|insert|update|permission)/i.test(m)) return m;
  return "Não foi possível salvar. Tente novamente.";
}

async function exigirGestor() {
  const ctx = await obterContextoEmendas();
  return ctx.situacao === "ok" && ehGestor(ctx.perfil) ? ctx : null;
}

function revalidar() {
  revalidateTag(TAG_PORTAL, "max");
  revalidatePath("/emendas", "layout");
}

const opcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null));

// ---------------------------------------------------------------- exercício

const esquemaExercicio = z.object({
  ano: z.number().int().min(2020).max(2100),
  cota: z.number().positive("Informe a cota por vereador"),
  saudeMin: z.number().min(0).max(100),
  rcl: z.number().positive().nullable(),
  percentualRcl: z.number().min(0).max(100).nullable(),
  situacao: z.enum(["aberto", "encerrado"]),
});

export async function salvarExercicio(dados: z.input<typeof esquemaExercicio>): Promise<Resultado> {
  const a = esquemaExercicio.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const decisor = await exigirDecisor("configuram exercícios");
  if (decisor.erro !== undefined) return { sucesso: false, erro: decisor.erro };
  const emendas = await criarClienteEmendas();
  const { data: antes } = await emendas.from("exercicios").select("cota_por_vereador,percentual_saude_min").eq("ano", a.data.ano).maybeSingle();
  const { error } = await emendas.from("exercicios").upsert({
    ano: a.data.ano,
    cota_por_vereador: a.data.cota,
    percentual_saude_min: a.data.saudeMin,
    rcl: a.data.rcl,
    percentual_rcl: a.data.percentualRcl,
    situacao: a.data.situacao,
  });
  if (error) return { sucesso: false, erro: traduzir(error) };
  await confirmarSeMudou(emendas, a.data.ano, [...(Number(antes?.cota_por_vereador) !== a.data.cota ? ["cota"] : []), ...(antes && Number(antes.percentual_saude_min) !== a.data.saudeMin ? ["saude_min"] : [])]);
  revalidar();
  return { sucesso: true };
}

const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida").nullable();

const esquemaDatasExercicio = z.object({
  ano: z.number().int().min(2020).max(2100),
  dataLoa: dataIso,
  numeroLei: opcional,
  prazoExequibilidade: dataIso,
});

/** Datas que valem para TODAS as emendas do ano: ninguém digita a LOA emenda por emenda. */
export async function salvarDatasExercicio(dados: z.input<typeof esquemaDatasExercicio>): Promise<Resultado> {
  const a = esquemaDatasExercicio.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const { data: linhas, error } = await emendas
    .from("exercicios")
    .update({ data_aprovacao_loa: a.data.dataLoa, numero_lei_loa: a.data.numeroLei, prazo_exequibilidade: a.data.prazoExequibilidade })
    .eq("ano", a.data.ano)
    .select("ano");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!linhas?.length) return { sucesso: false, erro: "Nada foi gravado: o registro não foi encontrado ou você não tem permissão para alterá-lo." };
  revalidar();
  return { sucesso: true };
}

const esquemaLimites = z.object({
  ano: z.number().int().min(2020).max(2100),
  rcl: z.number().positive().nullable(),
  rclRestos: z.number().positive().nullable(),
  percentualTeto: z.number().min(0).max(100).nullable(),
  percentualRestos: z.number().min(0).max(100).nullable(),
  restosValor: z.number().min(0).nullable(),
  aprovadoLoa: z.number().min(0).nullable(),
});

/** Limites legais do ano (teto das emendas, restos a pagar, RCL e valor aprovado). Mesma regra de quem decide do exercício. */
export async function salvarLimitesExercicio(dados: z.input<typeof esquemaLimites>): Promise<Resultado> {
  const a = esquemaLimites.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const decisor = await exigirDecisor("configuram exercícios");
  if (decisor.erro !== undefined) return { sucesso: false, erro: decisor.erro };
  const emendas = await criarClienteEmendas();
  const { data: antes } = await emendas.from("exercicios").select("percentual_rcl,restos_teto_pct").eq("ano", a.data.ano).maybeSingle();
  const { data: linhas, error } = await emendas
    .from("exercicios")
    .update({
      rcl: a.data.rcl,
      rcl_restos: a.data.rclRestos,
      percentual_rcl: a.data.percentualTeto,
      restos_teto_pct: a.data.percentualRestos,
      restos_teto_valor: a.data.restosValor,
      aprovado_loa_valor: a.data.aprovadoLoa,
    })
    .eq("ano", a.data.ano)
    .select("ano");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!linhas?.length) return { sucesso: false, erro: "Nada foi gravado: o exercício não foi encontrado ou você não tem permissão para alterá-lo." };
  const mudou = (x: unknown, y: number | null) => (x == null ? null : Number(x)) !== y;
  await confirmarSeMudou(emendas, a.data.ano, [...(mudou(antes?.percentual_rcl, a.data.percentualTeto) ? ["percentual_rcl"] : []), ...(mudou(antes?.restos_teto_pct, a.data.percentualRestos) ? ["restos_pct"] : [])]);
  revalidar();
  return { sucesso: true };
}

/** Liga/desliga a correção de lançamentos (número e data) pelas secretarias, no exercício. */
export async function salvarPermissaoLancamentos(dados: { ano: number; permitir: boolean }): Promise<Resultado> {
  if (!Number.isInteger(dados.ano) || typeof dados.permitir !== "boolean") return { sucesso: false, erro: "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const { data: linhas, error } = await emendas
    .from("exercicios")
    .update({ secretaria_edita_lancamentos: dados.permitir })
    .eq("ano", dados.ano)
    .select("ano");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!linhas?.length) return { sucesso: false, erro: "Nada foi gravado: o exercício não foi encontrado." };
  revalidar();
  return { sucesso: true };
}

const esquemaDadosPublicacao = z.object({
  ano: z.number().int().min(2020).max(2100),
  municipioNome: opcional,
  municipioCnpj: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || (/^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/.test(v) && cnpjValido(v)), "CNPJ inválido (14 números, use 00.000.000/0000-00)"),
  unidadeParlamentar: opcional,
});

/** Dados do Município e da Câmara divulgados com cada emenda (IN TCE-MG 05/2025, art. 7º, I, XI e XII). */
export async function salvarDadosPublicacao(dados: z.input<typeof esquemaDadosPublicacao>): Promise<Resultado> {
  const a = esquemaDadosPublicacao.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const { data: linhas, error } = await emendas
    .from("exercicios")
    .update({ municipio_nome: a.data.municipioNome, municipio_cnpj: a.data.municipioCnpj, unidade_parlamentar: a.data.unidadeParlamentar })
    .eq("ano", a.data.ano)
    .select("ano");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!linhas?.length) return { sucesso: false, erro: "Nada foi gravado: o registro não foi encontrado ou você não tem permissão para alterá-lo." };
  revalidar();
  return { sucesso: true };
}

const esquemaParecer = z.object({
  ano: z.number().int().min(2020).max(2100),
  secretariaId: z.uuid(),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data do parecer"),
  protocolo: opcional,
  observacao: opcional,
});

/** Um parecer por secretaria e ano cobre todas as emendas dela; exceções viram impedimento na emenda. */
export async function salvarParecer(dados: z.input<typeof esquemaParecer>): Promise<Resultado> {
  const a = esquemaParecer.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const ctx = await exigirGestor();
  if (!ctx) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const { error } = await emendas.from("pareceres_exequibilidade").upsert({
    ano: a.data.ano,
    secretaria_id: a.data.secretariaId,
    data: a.data.data,
    protocolo: a.data.protocolo,
    observacao: a.data.observacao,
    atualizado_por: ctx.usuario.id,
    atualizado_em: new Date().toISOString(),
  });
  if (error) return { sucesso: false, erro: traduzir(error) };
  revalidar();
  return { sucesso: true };
}

export async function removerParecer(ano: number, secretariaId: string): Promise<Resultado> {
  if (!Number.isInteger(ano) || !z.uuid().safeParse(secretariaId).success) return { sucesso: false, erro: "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const { error } = await emendas.from("pareceres_exequibilidade").delete().eq("ano", ano).eq("secretaria_id", secretariaId);
  if (error) return { sucesso: false, erro: traduzir(error) };
  revalidar();
  return { sucesso: true };
}

// ------------------------------------------------- fases e documentos por tipo

const tipoExec = z.enum(["direta", "osc", "ente"]);
const slug = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);

/** Quantas emendas DESTE tipo usam a chave (a mesma chave pode existir em outro tipo sem ligação). */
async function usosNoTipo(
  emendas: Awaited<ReturnType<typeof criarClienteEmendas>>,
  tipo: "direta" | "osc" | "ente",
  tabela: "emenda_fases" | "emenda_checklist",
  chave: string
): Promise<number> {
  const { data: ids } = await emendas.from("emendas").select("id").eq("tipo_execucao", tipo);
  const todos = (ids ?? []).map((e) => e.id);
  let total = 0;
  for (let i = 0; i < todos.length; i += 100) {
    const lote = todos.slice(i, i + 100);
    const { count } =
      tabela === "emenda_fases"
        ? await emendas.from("emenda_fases").select("emenda_id", { count: "exact", head: true }).eq("chave", chave).in("emenda_id", lote)
        : await emendas.from("emenda_checklist").select("emenda_id", { count: "exact", head: true }).eq("item_chave", chave).in("emenda_id", lote);
    total += count ?? 0;
  }
  return total;
}

const esquemaFaseCatalogo = z.object({
  tipo: tipoExec,
  chave: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/).nullable(),
  nome: z.string().trim().min(2, "Informe o nome").max(120),
  etapa: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/),
  referencia: opcional,
  ativa: z.boolean(),
});

/** Cria ou altera uma fase do fluxo de um tipo. Fase derivada (LOA, parecer, empenho…) só muda nome, referência e ativa. */
export async function salvarFaseCatalogo(dados: z.input<typeof esquemaFaseCatalogo>): Promise<Resultado> {
  const a = esquemaFaseCatalogo.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();

  if (a.data.chave) {
    const { data: atual } = await emendas.from("fluxo_fases").select("*").eq("tipo", a.data.tipo).eq("chave", a.data.chave).maybeSingle();
    if (!atual) return { sucesso: false, erro: "Fase não encontrada." };
    if (atual.derivacao === "loa" && !a.data.ativa) return { sucesso: false, erro: "A fase da LOA não pode ser desativada." };
    const { data: linhas, error } = await emendas
      .from("fluxo_fases")
      .update({ nome: a.data.nome, referencia: a.data.referencia, ativa: a.data.ativa, ...(atual.derivacao ? {} : { etapa: a.data.etapa }) })
      .eq("tipo", a.data.tipo)
      .eq("chave", a.data.chave)
      .select("chave");
    if (error) return { sucesso: false, erro: traduzir(error) };
    if (!linhas?.length) return { sucesso: false, erro: "Nada foi gravado: o registro não foi encontrado ou você não tem permissão para alterá-lo." };
  } else {
    const chave = slug(a.data.nome);
    if (chave.length < 2) return { sucesso: false, erro: "Nome inválido." };
    const { data: ultimas } = await emendas.from("fluxo_fases").select("ordem").eq("tipo", a.data.tipo).order("ordem", { ascending: false }).limit(1);
    // Entra antes da última fase (Encerramento), para não ficar depois dela.
    const { data: todas } = await emendas.from("fluxo_fases").select("chave,ordem").eq("tipo", a.data.tipo).order("ordem");
    const fim = (todas ?? []).find((f) => f.chave === "conclusao");
    const ordem = fim ? fim.ordem - 5 : ((ultimas?.[0]?.ordem ?? 0) + 10);
    const { error } = await emendas.from("fluxo_fases").insert({
      tipo: a.data.tipo, chave, nome: a.data.nome, etapa: a.data.etapa, referencia: a.data.referencia, ativa: a.data.ativa, ordem,
    });
    if (error) return { sucesso: false, erro: traduzir(error) };
  }
  revalidar();
  return { sucesso: true };
}

const esquemaOrdem = z.object({ tipo: tipoExec, chaves: z.array(z.string().regex(/^[a-z][a-z0-9_]{1,40}$/)).min(1).max(100) });

/** Grava a ordem das fases (a ordem do array vira 10, 20, 30…). */
export async function salvarOrdemFases(dados: z.input<typeof esquemaOrdem>): Promise<Resultado> {
  const a = esquemaOrdem.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  for (let i = 0; i < a.data.chaves.length; i++) {
    const { error } = await emendas.from("fluxo_fases").update({ ordem: (i + 1) * 10 }).eq("tipo", a.data.tipo).eq("chave", a.data.chaves[i]);
    if (error) return { sucesso: false, erro: traduzir(error) };
  }
  revalidar();
  return { sucesso: true };
}

/** Remove uma fase manual que nunca foi usada; senão, só desativa (o histórico fica). */
export async function removerFaseCatalogo(tipo: string, chave: string): Promise<Resultado> {
  const t = tipoExec.safeParse(tipo);
  if (!t.success || !/^[a-z][a-z0-9_]{1,40}$/.test(chave)) return { sucesso: false, erro: "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const { data: fase } = await emendas.from("fluxo_fases").select("derivacao").eq("tipo", t.data).eq("chave", chave).maybeSingle();
  if (!fase) return { sucesso: false, erro: "Fase não encontrada." };
  if (fase.derivacao) return { sucesso: false, erro: "Fase ligada a outro dado não pode ser removida; desative-a." };
  const usos = await usosNoTipo(emendas, t.data, "emenda_fases", chave);
  if (usos) return { sucesso: false, erro: `Fase já usada em ${qtd(usos, "emenda")} deste tipo: desative em vez de remover.` };
  const { error } = await emendas.from("fluxo_fases").delete().eq("tipo", t.data).eq("chave", chave);
  if (error) return { sucesso: false, erro: traduzir(error) };
  revalidar();
  return { sucesso: true };
}

const esquemaItemCatalogo = z.object({
  tipo: tipoExec,
  chave: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/).nullable(),
  nome: z.string().trim().min(2, "Informe o nome").max(160),
  referencia: opcional,
  condicao: z.enum(["saude", "consorcio"]).nullable(),
  ativo: z.boolean(),
});

export async function salvarItemChecklistCatalogo(dados: z.input<typeof esquemaItemCatalogo>): Promise<Resultado> {
  const a = esquemaItemCatalogo.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  if (a.data.chave) {
    const { data: linhas, error } = await emendas
      .from("checklist_itens")
      .update({ nome: a.data.nome, referencia_legal: a.data.referencia, condicao: a.data.condicao, ativo: a.data.ativo })
      .eq("tipo", a.data.tipo)
      .eq("chave", a.data.chave)
      .select("chave");
    if (error) return { sucesso: false, erro: traduzir(error) };
    if (!linhas?.length) return { sucesso: false, erro: "Nada foi gravado: o registro não foi encontrado ou você não tem permissão para alterá-lo." };
  } else {
    const chave = slug(a.data.nome);
    if (chave.length < 2) return { sucesso: false, erro: "Nome inválido." };
    const { data: ultimo } = await emendas.from("checklist_itens").select("ordem").eq("tipo", a.data.tipo).order("ordem", { ascending: false }).limit(1);
    const { error } = await emendas.from("checklist_itens").insert({
      tipo: a.data.tipo, chave, nome: a.data.nome, referencia_legal: a.data.referencia, condicao: a.data.condicao, ativo: a.data.ativo,
      ordem: (ultimo?.[0]?.ordem ?? 0) + 10,
    });
    if (error) return { sucesso: false, erro: traduzir(error) };
  }
  revalidar();
  return { sucesso: true };
}

export async function salvarOrdemChecklist(dados: z.input<typeof esquemaOrdem>): Promise<Resultado> {
  const a = esquemaOrdem.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  for (let i = 0; i < a.data.chaves.length; i++) {
    const { error } = await emendas.from("checklist_itens").update({ ordem: (i + 1) * 10 }).eq("tipo", a.data.tipo).eq("chave", a.data.chaves[i]);
    if (error) return { sucesso: false, erro: traduzir(error) };
  }
  revalidar();
  return { sucesso: true };
}

/** Remove um item que nenhuma emenda marcou; senão, só desativa. */
export async function removerItemChecklistCatalogo(tipo: string, chave: string): Promise<Resultado> {
  const t = tipoExec.safeParse(tipo);
  if (!t.success || !/^[a-z][a-z0-9_]{1,40}$/.test(chave)) return { sucesso: false, erro: "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const usos = await usosNoTipo(emendas, t.data, "emenda_checklist", chave);
  if (usos) return { sucesso: false, erro: `Item já marcado em ${qtd(usos, "emenda")} deste tipo: desative em vez de remover.` };
  const { error } = await emendas.from("checklist_itens").delete().eq("tipo", t.data).eq("chave", chave);
  if (error) return { sucesso: false, erro: traduzir(error) };
  revalidar();
  return { sucesso: true };
}

// ------------------------------------------- impedimento em lote (parecer)

const esquemaLote = z.object({
  ano: z.number().int().min(2020).max(2100),
  secretariaId: z.uuid(),
  emendaIds: z.array(z.uuid()).min(1, "Marque ao menos uma emenda").max(300),
  justificativa: z.string().trim().min(10, "Explique o motivo (mínimo 10 caracteres)").max(2000),
});

/** Registra impedimento técnico nas emendas marcadas, ligado ao parecer da secretaria. Pula as que já têm impedimento aberto. */
export async function registrarImpedimentosEmLote(
  dados: z.input<typeof esquemaLote>
): Promise<Resultado & { criados?: number; jaImpedidas?: number }> {
  const a = esquemaLote.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const ctx = await exigirGestor();
  if (!ctx) return { sucesso: false, erro: "Só gestores registram impedimentos em lote." };
  const emendas = await criarClienteEmendas();

  const { data: parecer } = await emendas.from("pareceres_exequibilidade").select("data").eq("ano", a.data.ano).eq("secretaria_id", a.data.secretariaId).maybeSingle();
  if (!parecer) return { sucesso: false, erro: "Registre primeiro o parecer desta secretaria." };

  const { data: alvo } = await emendas.from("v_emendas").select("id,impedimentos_abertos,secretaria_id,ano").in("id", a.data.emendaIds);
  const validas = (alvo ?? []).filter((e) => e.secretaria_id === a.data.secretariaId && e.ano === a.data.ano);
  if (validas.length !== a.data.emendaIds.length) return { sucesso: false, erro: "Há emendas que não são desta secretaria e exercício." };
  const novas = validas.filter((e) => Number(e.impedimentos_abertos) === 0);

  if (novas.length) {
    const { error } = await emendas.from("impedimentos").insert(
      novas.map((e) => ({
        emenda_id: e.id,
        tipo: "tecnico" as const,
        justificativa: a.data.justificativa,
        data: parecer.data,
        usuario_id: ctx.usuario.id,
        parecer_ano: a.data.ano,
        parecer_secretaria_id: a.data.secretariaId,
      }))
    );
    if (error) {
      console.error("[registrarImpedimentosEmLote]", error);
      return { sucesso: false, erro: traduzir(error) };
    }
  }
  revalidar();
  return { sucesso: true, criados: novas.length, jaImpedidas: validas.length - novas.length };
}

// ---------------------------------------------------------------- vereadores

const esquemaVereador = z.object({
  id: z.uuid().optional(),
  numero: z.number().int().positive("Número inválido"),
  nome: z.string().trim().min(2, "Informe o nome").max(200),
  partido: z.string().trim().min(2, "Informe o partido do vereador").max(40),
  ativo: z.boolean(),
  tratamento: z.enum(["vereador", "vereadora"]).optional(),
});

export async function salvarVereador(dados: z.input<typeof esquemaVereador>): Promise<Resultado> {
  const a = esquemaVereador.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const campos = { numero: a.data.numero, nome: a.data.nome, partido: a.data.partido, ativo: a.data.ativo, ...(a.data.tratamento ? { tratamento: a.data.tratamento } : {}) };
  const { data: linhas, error } = a.data.id
    ? await emendas.from("vereadores").update(campos).eq("id", a.data.id).select("id")
    : await emendas.from("vereadores").insert(campos).select("id");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!linhas?.length) return { sucesso: false, erro: "Nada foi gravado: o registro não foi encontrado ou você não tem permissão para alterá-lo." };
  revalidar();
  return { sucesso: true };
}

const esquemaSubstituicao = z.object({
  saiId: z.uuid(),
  nome: z.string().trim().min(5, "Informe o nome completo do novo vereador").max(200),
  partido: z.string().trim().min(2, "Informe o partido do novo vereador").max(40),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data da posse"),
  motivo: z.string().trim().max(300).optional(),
});

/** Troca de vereador: o que sai fica inativo (as emendas dele continuam com ele) e o novo entra com
 * número próprio, sem emendas. Sem transação entre as duas gravações: se a segunda falhar, a primeira é desfeita. */
export async function substituirVereador(dados: z.input<typeof esquemaSubstituicao>): Promise<Resultado> {
  const a = esquemaSubstituicao.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const { data: sai } = await emendas.from("vereadores").select("id, nome, ativo").eq("id", a.data.saiId).maybeSingle();
  if (!sai) return { sucesso: false, erro: "Vereador não encontrado." };
  if (!sai.ativo) return { sucesso: false, erro: "Este vereador já está inativo." };
  const { data: maior } = await emendas.from("vereadores").select("numero").order("numero", { ascending: false }).limit(1);
  const numero = (maior?.[0]?.numero ?? 0) + 1;
  const { data: novo, error: e1 } = await emendas
    .from("vereadores")
    .insert({ numero, nome: a.data.nome, partido: a.data.partido, ativo: true, substitui_id: sai.id, inicio_exercicio: a.data.data })
    .select("id");
  if (e1 || !novo?.length) return { sucesso: false, erro: e1 ? traduzir(e1) : "Não foi possível cadastrar o novo vereador." };
  const { data: lin, error: e2 } = await emendas
    .from("vereadores")
    .update({ ativo: false, fim_exercicio: a.data.data, motivo_saida: a.data.motivo || `Substituído por ${a.data.nome}` })
    .eq("id", sai.id)
    .select("id");
  if (e2 || !lin?.length) {
    await emendas.from("vereadores").delete().eq("id", novo[0].id);
    return { sucesso: false, erro: e2 ? traduzir(e2) : "Não foi possível desativar o vereador que sai." };
  }
  revalidar();
  return { sucesso: true };
}

// ------------------------------------------------- secretarias e unidades

const esquemaSecretaria = z.object({
  id: z.uuid().optional(),
  nome: z.string().trim().min(2, "Informe o nome").max(120),
  ativo: z.boolean(),
});

export async function salvarSecretaria(dados: z.input<typeof esquemaSecretaria>): Promise<Resultado> {
  const a = esquemaSecretaria.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const { data: linhas, error } = a.data.id
    ? await emendas.from("secretarias").update({ nome: a.data.nome, ativo: a.data.ativo }).eq("id", a.data.id).select("id")
    : await emendas.from("secretarias").insert({ nome: a.data.nome, ativo: a.data.ativo }).select("id");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!linhas?.length) return { sucesso: false, erro: "Nada foi gravado: o registro não foi encontrado ou você não tem permissão para alterá-lo." };
  revalidar();
  return { sucesso: true };
}

const esquemaUnidade = z.object({
  id: z.uuid().optional(),
  codigo: z.string().trim().regex(/^\d{2}\.\d{2}$/, "Código no formato 02.09"),
  nome: z.string().trim().min(2, "Informe o nome").max(160),
  secretariaId: z.uuid("Escolha a secretaria"),
  ativo: z.boolean(),
});

export async function salvarUnidade(dados: z.input<typeof esquemaUnidade>): Promise<Resultado> {
  const a = esquemaUnidade.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const campos = { codigo: a.data.codigo, nome: a.data.nome, secretaria_id: a.data.secretariaId, ativo: a.data.ativo };
  const { data: linhas, error } = a.data.id
    ? await emendas.from("unidades_orcamentarias").update(campos).eq("id", a.data.id).select("id")
    : await emendas.from("unidades_orcamentarias").insert(campos).select("id");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!linhas?.length) return { sucesso: false, erro: "Nada foi gravado: o registro não foi encontrado ou você não tem permissão para alterá-lo." };
  revalidar();
  return { sucesso: true };
}

// ------------------------------------------------------------- beneficiários

const textoCurto = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const esquemaBeneficiario = z.object({
  /** Sem id = cadastro novo. */
  id: z.uuid().optional(),
  nome: z.string().trim().min(2, "Informe o nome").max(200),
  documento: z.string().trim().max(30).optional(),
  categoria: z.enum(CATEGORIAS),
  endereco: textoCurto(300),
  email: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v ? v.toLowerCase() : null))
    .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "E-mail inválido"),
  telefone: textoCurto(30),
  representante: textoCurto(120),
});

/**
 * Cria ou atualiza um beneficiário. A categoria (origem) define o tipo do cadastro (CNPJ ou CPF) e SUGERE o tipo de execução e o
 * instrumento das emendas; não trava nada. Os contatos são internos (nunca vão ao portal público).
 */
export async function salvarBeneficiario(dados: z.input<typeof esquemaBeneficiario>): Promise<Resultado> {
  const a = esquemaBeneficiario.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const tipo = tipoDaCategoria(a.data.categoria);
  const doc = validarDocumento(tipo, a.data.documento);
  if (!doc.ok) return { sucesso: false, erro: doc.erro };
  const emendas = await criarClienteEmendas();

  const documento = doc.cnpj ?? doc.cpf;
  if (documento) {
    const { data: igual } = await emendas.from("beneficiarios").select("id,nome").or(`cnpj.eq.${documento},cpf.eq.${documento}`).limit(2);
    const outro = (igual ?? []).find((x) => x.id !== a.data.id);
    if (outro) return { sucesso: false, erro: `Já existe um beneficiário com este documento: ${outro.nome}.` };
  }

  const campos = {
    nome: a.data.nome,
    cnpj: doc.cnpj,
    cpf: doc.cpf,
    tipo,
    categoria: a.data.categoria,
    endereco: a.data.endereco,
    email: a.data.email,
    telefone: a.data.telefone,
    representante: a.data.representante,
  };
  if (!a.data.id) {
    const { data, error } = await emendas.from("beneficiarios").insert(campos).select("id").single();
    if (error) return { sucesso: false, erro: /beneficiarios_nome_unico|duplicate/i.test(error.message ?? "") ? "Já existe um beneficiário com este nome." : traduzir(error) };
    revalidar();
    return { sucesso: true, id: data.id };
  }
  const { data: linhas, error } = await emendas.from("beneficiarios").update(campos).eq("id", a.data.id).select("id");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!linhas?.length) return { sucesso: false, erro: "Nada foi gravado: o registro não foi encontrado ou você não tem permissão para alterá-lo." };
  revalidar();
  return { sucesso: true, id: a.data.id };
}

// ------------------------------------------------------------- permissões

const esquemaAcesso = z.object({
  usuarioId: z.uuid(),
  perfil: z.enum(["gestor", "admin_secretaria", "operador", "consulta"]),
  secretariaId: z.uuid().nullable(),
  permissoes: z.array(z.object({ secretaria_id: z.uuid(), ver: z.boolean(), editar: z.boolean() })),
});

/** Matriz de permissões. Só o administrador do Hub e o gestor definem acessos
 * (decisão do dono: todo acesso passa por eles) — quem decide de verdade é
 * `emendas.definir_acesso`. */
export async function definirPermissoes(dados: z.input<typeof esquemaAcesso>): Promise<Resultado> {
  const a = esquemaAcesso.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) {
    return { sucesso: false, erro: "Só o administrador ou o gestor ajusta acessos." };
  }
  if (["admin_secretaria", "operador"].includes(a.data.perfil) && !a.data.secretariaId) {
    return { sucesso: false, erro: "Este perfil precisa da secretaria da pessoa." };
  }
  const emendas = await criarClienteEmendas();
  const { error } = await emendas.rpc("definir_acesso", {
    p_usuario: a.data.usuarioId,
    p_perfil: a.data.perfil,
    p_secretaria: a.data.secretariaId,
    p_permissoes: a.data.permissoes,
    p_ativo: true,
  });
  if (error) {
    console.error("[definirPermissoes]", error);
    return { sucesso: false, erro: traduzir(error) };
  }
  revalidatePath("/emendas/configuracoes/usuarios");
  return { sucesso: true };
}

// ------------------------------------------------------------------- fases

const esquemaFluxo = z.object({
  modalidade: z.enum(["repasse", "direta"]),
  itens: z
    .array(
      z.object({
        chave: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/).nullable(),
        nome: z.string().trim().min(2, "O nome de cada fase precisa ter de 2 a 60 caracteres.").max(60, "O nome de cada fase precisa ter de 2 a 60 caracteres."),
        cor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida."),
        ativa: z.boolean(),
        remover: z.boolean().optional(),
      })
    )
    .min(1, "Informe ao menos uma fase.")
    .max(40, "Fases demais neste fluxo."),
});

/** Salva o fluxo de uma modalidade (ordem, nomes, cores, ativação, novas
 * fases e exclusão de fases nunca usadas). As regras (fixas, ordem, uso)
 * vivem em `emendas.salvar_fluxo`; `validarFluxo` só antecipa o aviso. */
export async function salvarFluxo(dados: z.input<typeof esquemaFluxo>): Promise<Resultado> {
  const a = esquemaFluxo.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só o administrador ou o gestor edita as fases." };
  const emendas = await criarClienteEmendas();
  const { error } = await emendas.rpc("salvar_fluxo", { p_modalidade: a.data.modalidade, p_itens: a.data.itens });
  if (error) {
    console.error("[salvarFluxo]", error);
    return { sucesso: false, erro: traduzir(error) };
  }
  revalidar();
  return { sucesso: true };
}

// ---------------------------------------------------------------- importação

export type PreviaImportacao =
  | {
      sucesso: true;
      ano: number;
      abas: string[];
      linhas: LinhaImportacao[];
      erros: string[];
      avisos: string[];
      jaCadastradas: number[];
      totais: { valor: number; saude: number; pagas: number; empenhadas: number; remanejadas: number; comPendencia: number };
    }
  | { sucesso: false; erro: string };

async function lerArquivo(formData: FormData) {
  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha a planilha (.xlsx)." } as const;
  if (arquivo.size > 10 * 1024 * 1024) return { erro: "Planilha maior que 10 MB." } as const;
  if (!/\.xlsx$/i.test(arquivo.name)) return { erro: "Envie o arquivo no formato .xlsx (Excel)." } as const;
  try {
    return { leitura: await lerPlanilha(await arquivo.arrayBuffer()) } as const;
  } catch (e) {
    console.error("[importacao] leitura", e);
    return { erro: "Não foi possível ler a planilha. Confira se é um .xlsx válido." } as const;
  }
}

/** Passo 1: lê a planilha e confere contra o cadastro (vereadores,
 * unidades, cota, números já usados) — nada é gravado. */
export async function previaImportacao(formData: FormData): Promise<PreviaImportacao> {
  const decisor = await exigirDecisor("importam planilhas");
  if (decisor.erro !== undefined) return { sucesso: false, erro: decisor.erro };
  const ano = Number(formData.get("ano"));
  if (!Number.isInteger(ano)) return { sucesso: false, erro: "Escolha o exercício." };
  const r = await lerArquivo(formData);
  if ("erro" in r) return { sucesso: false, erro: r.erro as string };
  const { linhas, erros, abas } = r.leitura;

  const emendas = await criarClienteEmendas();
  const [{ data: exercicio }, { data: vereadores }, { data: unidades }, { data: existentes }] = await Promise.all([
    emendas.from("exercicios").select("*").eq("ano", ano).maybeSingle(),
    emendas.from("vereadores").select("numero"),
    emendas.from("unidades_orcamentarias").select("codigo"),
    emendas.from("emendas").select("numero,vereador_id,valor").eq("ano", ano),
  ]);
  if (!exercicio) return { sucesso: false, erro: `Exercício ${ano} não cadastrado. Cadastre-o na aba Exercício antes de importar.` };

  const avisos: string[] = [];
  const numerosVereadores = new Set((vereadores ?? []).map((v) => v.numero));
  const codigos = new Set((unidades ?? []).map((u) => u.codigo));
  const faltamVereadores = Array.from(new Set(linhas.filter((l) => !numerosVereadores.has(l.vereador_numero)).map((l) => `${l.vereador_numero} - ${l.vereador_nome}`)));
  const faltamUnidades = Array.from(new Set(linhas.filter((l) => !codigos.has(l.unidade_codigo)).map((l) => `${l.unidade_codigo} - ${l.unidade_nome}`)));
  if (faltamVereadores.length) erros.push(`Vereadores não cadastrados: ${faltamVereadores.join("; ")}. Cadastre-os na aba Vereadores.`);
  if (faltamUnidades.length) erros.push(`Unidades orçamentárias não cadastradas: ${faltamUnidades.join("; ")}. Cadastre-as na aba Secretarias.`);

  const porVereador = new Map<number, number>();
  for (const l of linhas) porVereador.set(l.vereador_numero, (porVereador.get(l.vereador_numero) ?? 0) + l.valor);
  for (const [n, total] of porVereador) {
    if (total > Number(exercicio.cota_por_vereador) + 0.005) {
      erros.push(`Vereador nº ${n}: soma de R$ ${total.toFixed(2)} passa a cota de R$ ${Number(exercicio.cota_por_vereador).toFixed(2)}.`);
    }
  }
  const jaCadastradas = linhas.filter((l) => (existentes ?? []).some((e) => e.numero === l.numero)).map((l) => l.numero);
  if (jaCadastradas.length) avisos.push(`${jaCadastradas.length} emendas já existem em ${ano} e serão ignoradas (nada é duplicado).`);

  return {
    sucesso: true,
    ano,
    abas,
    linhas,
    erros,
    avisos,
    jaCadastradas,
    totais: {
      valor: linhas.reduce((t, l) => t + l.valor, 0),
      saude: linhas.filter((l) => l.saude).reduce((t, l) => t + l.valor, 0),
      pagas: linhas.filter((l) => l.etapa === "paga").length,
      empenhadas: linhas.filter((l) => l.etapa === "empenhada").length,
      remanejadas: linhas.filter((l) => l.remanejamento).length,
      comPendencia: linhas.filter((l) => l.pendencias.length).length,
    },
  };
}

/** Passo 2: grava tudo numa transação só (`emendas.importar`). Relê o
 * arquivo em vez de confiar na prévia vinda do navegador. */
export async function confirmarImportacao(formData: FormData): Promise<
  { sucesso: true; criadas: number; ignoradas: number; remanejamentos: number; movimentos: number } | { sucesso: false; erro: string }
> {
  const decisor = await exigirDecisor("importam planilhas");
  if (decisor.erro !== undefined) return { sucesso: false, erro: decisor.erro };
  const ano = Number(formData.get("ano"));
  const r = await lerArquivo(formData);
  if ("erro" in r) return { sucesso: false, erro: r.erro as string };
  if (r.leitura.erros.length) return { sucesso: false, erro: "A planilha tem linhas com erro — corrija e gere a prévia de novo." };
  const benef = await garantirBeneficiarios(r.leitura.linhas);
  if (benef.erro) return { sucesso: false, erro: benef.erro };

  const payload = r.leitura.linhas.map((l) => ({
    numero: l.numero,
    numero_vereador: l.numero_vereador,
    vereador_numero: l.vereador_numero,
    objeto: l.objeto,
    descricao: l.descricao,
    valor: l.valor,
    beneficiario: benef.nome(l.beneficiario),
    unidade_codigo: l.unidade_codigo,
    saude: l.saude,
    funcional: l.funcional,
    natureza: l.natureza,
    dotacao_texto: l.dotacao_texto,
    ficha: l.ficha,
    status_original: l.status_original,
    etapa: l.etapa,
    empenho: l.empenho,
    data_pagamento: l.data_pagamento,
    remanejamento: l.remanejamento,
  }));

  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.rpc("importar", { p_ano: ano, p_emendas: payload });
  if (error || !data) {
    console.error("[confirmarImportacao]", error);
    return { sucesso: false, erro: traduzir(error) };
  }
  revalidar();
  return { sucesso: true, ...data };
}

// ------------------------------------------------- abertura e fechamento de exercício

const esquemaAbrirExercicio = z.object({
  ano: z.number().int().min(2020).max(2100),
  /** Exercício de onde copiar cota, mínimo da Saúde, RCL e os dados de publicação (nunca LOA, lei, prazo nem publicação do portal). */
  copiarDe: z.number().int().min(2020).max(2100).nullable().optional(),
});

/**
 * Abre um novo exercício copiando os parâmetros do anterior (cota por vereador, mínimo da Saúde, RCL, nome e CNPJ do Município,
 * unidade parlamentar), para ninguém redigitar. LOA, lei, prazo de exequibilidade e a publicação do portal NÃO são copiados: são
 * de cada ano. Só gestor; recusa ano que já existe.
 */
export async function abrirExercicio(dados: z.input<typeof esquemaAbrirExercicio>): Promise<Resultado> {
  const a = esquemaAbrirExercicio.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const decisor = await exigirDecisor("abrem exercícios");
  if (decisor.erro !== undefined) return { sucesso: false, erro: decisor.erro };
  const emendas = await criarClienteEmendas();
  const { data: ja } = await emendas.from("exercicios").select("ano").eq("ano", a.data.ano).maybeSingle();
  if (ja) return { sucesso: false, erro: `O exercício ${a.data.ano} já existe.` };
  let base: Partial<Omit<Exercicio, "ano" | "criado_em">> & { cota_por_vereador: number } = { cota_por_vereador: 0, percentual_saude_min: 50 };
  if (a.data.copiarDe) {
    const { data: origem } = await emendas.from("exercicios").select("*").eq("ano", a.data.copiarDe).maybeSingle();
    if (!origem) return { sucesso: false, erro: `Exercício ${a.data.copiarDe} não encontrado para copiar.` };
    base = {
      cota_por_vereador: origem.cota_por_vereador,
      percentual_saude_min: origem.percentual_saude_min,
      // A RCL anda um ano junto com o exercício: a que serviu aos restos a pagar (ano - 1) passa a ser a base do teto do ano seguinte.
      rcl: a.data.ano === a.data.copiarDe + 1 ? origem.rcl_restos : null,
      percentual_rcl: origem.percentual_rcl,
      restos_teto_pct: origem.restos_teto_pct,
      municipio_nome: origem.municipio_nome,
      municipio_cnpj: origem.municipio_cnpj,
      unidade_parlamentar: origem.unidade_parlamentar,
      secretaria_edita_lancamentos: origem.secretaria_edita_lancamentos,
      // Prazos da LDO: até a do ano sair, os do ano anterior são a melhor referência. As datas e o que foi confirmado são de cada ano.
      ...(origem.regras?.dias_analise != null || origem.regras?.dias_remanejamento != null
        ? { regras: { ...(origem.regras?.dias_analise != null && { dias_analise: origem.regras.dias_analise }), ...(origem.regras?.dias_remanejamento != null && { dias_remanejamento: origem.regras.dias_remanejamento }) } }
        : {}),
    };
  }
  const { error } = await emendas.from("exercicios").insert({ ano: a.data.ano, situacao: "aberto", ...base });
  if (error) return { sucesso: false, erro: traduzir(error) };
  revalidar();
  return { sucesso: true, aviso: `Exercício ${a.data.ano} aberto. Dá para trabalhar já: valem os valores do ano anterior, e a Preparação mostra o que a LOA, a LDO e os pareceres ainda podem definir.` };
}

const esquemaFecharExercicio = z.object({
  ano: z.number().int().min(2020).max(2100),
  justificativa: z.string().trim().max(2000).optional(),
});

/**
 * Fecha o exercício. Só gestor/admin (ponto único para o futuro "gestor master"). Se ainda há emenda sem situação de encerramento,
 * é preciso justificar: a justificativa fica na auditoria do exercício. Fechar não impede pagar restos a pagar depois.
 */
export async function fecharExercicio(dados: z.input<typeof esquemaFecharExercicio>): Promise<Resultado> {
  const a = esquemaFecharExercicio.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const decisor = await exigirDecisor("fecham exercícios");
  if (decisor.erro !== undefined) return { sucesso: false, erro: decisor.erro };
  const { carregarPanorama } = await import("@/lib/emendas/panorama-dados");
  const { linhas } = await carregarPanorama(a.data.ano);
  const semSituacao = linhas.filter((l) => !l.encerramento).length;
  if (semSituacao > 0 && (a.data.justificativa ?? "").length < 10) {
    return { sucesso: false, erro: `${qtd(semSituacao, "emenda")} ainda estão sem situação de encerramento. Defina a situação de cada uma ou escreva a justificativa (mínimo de 10 caracteres) para fechar mesmo assim.` };
  }
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.from("exercicios").update({ situacao: "encerrado" }).eq("ano", a.data.ano).select("ano");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!data?.length) return { sucesso: false, erro: "Exercício não encontrado ou sem permissão." };
  revalidar();
  return { sucesso: true, aviso: semSituacao > 0 ? `Exercício ${a.data.ano} fechado com ${qtd(semSituacao, "emenda")} sem situação definida.` : `Exercício ${a.data.ano} fechado.` };
}

export async function reabrirExercicio(ano: number): Promise<Resultado> {
  if (!Number.isInteger(ano)) return { sucesso: false, erro: "Exercício inválido." };
  const decisor = await exigirDecisor("reabrem exercícios");
  if (decisor.erro !== undefined) return { sucesso: false, erro: decisor.erro };
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.from("exercicios").update({ situacao: "aberto" }).eq("ano", ano).select("ano");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!data?.length) return { sucesso: false, erro: "Exercício não encontrado ou sem permissão." };
  revalidar();
  return { sucesso: true };
}

// ------------------------------------------------- ajustes pós-exequibilidade (planilha atualizada)

export type PreviaAjustes =
  | { sucesso: true; ano: number; comparacao: ResultadoComparacao; erros: string[] }
  | { sucesso: false; erro: string };

async function compararArquivo(formData: FormData) {
  const ano = Number(formData.get("ano"));
  if (!Number.isInteger(ano)) return { erro: "Escolha o exercício." } as const;
  const r = await lerArquivo(formData);
  if ("erro" in r) return { erro: r.erro as string } as const;
  const { listarEmendas } = await import("@/lib/emendas/dados");
  const existentes = await listarEmendas(ano);
  const cadastradas: EmendaCadastrada[] = existentes.map((e) => ({ id: e.id, numero: e.numero, situacao: e.situacao, valor: e.valor, objeto: e.objeto, ficha: e.ficha ?? null, dotacao_texto: e.dotacao_texto ?? null, beneficiario_nome: e.beneficiario_nome }));
  return { ano, leitura: r.leitura, comparacao: compararPlanilha(r.leitura.linhas, cadastradas) } as const;
}

/** Passo 1 dos ajustes: compara a planilha atualizada com o que já está cadastrado (nada é gravado). */
export async function previaAjustes(formData: FormData): Promise<PreviaAjustes> {
  const decisor = await exigirDecisor("importam planilhas");
  if (decisor.erro !== undefined) return { sucesso: false, erro: decisor.erro };
  const c = await compararArquivo(formData);
  if ("erro" in c) return { sucesso: false, erro: c.erro as string };
  return { sucesso: true, ano: c.ano, comparacao: c.comparacao, erros: c.leitura.erros };
}

export type RelatorioAjustes = { numero: number; acao: "remanejada" | "criada" | "cancelada"; ok: boolean; detalhe?: string };

/**
 * Passo 2 dos ajustes: relê o arquivo no servidor (não confia na prévia do navegador) e aplica SÓ o que o gestor marcou:
 * mudanças viram remanejamentos com o ato e o motivo informados (ficam no histórico da emenda); emendas novas entram pela mesma
 * importação transacional; as que sumiram da planilha são canceladas se marcadas. Cada item tem o próprio resultado.
 */
export async function aplicarAjustes(formData: FormData): Promise<{ sucesso: true; itens: RelatorioAjustes[] } | { sucesso: false; erro: string }> {
  const decisor = await exigirDecisor("aplicam ajustes");
  if (decisor.erro !== undefined) return { sucesso: false, erro: decisor.erro };
  const ato = String(formData.get("ato") ?? "").trim();
  const motivo = String(formData.get("motivo") ?? "").trim();
  if (ato.length < 3) return { sucesso: false, erro: "Informe o ato (ex.: Decreto, Ofício da Câmara)." };
  if (motivo.length < 5) return { sucesso: false, erro: "Informe o motivo dos ajustes." };
  const lista = (nome: string): number[] => {
    try {
      const v = JSON.parse(String(formData.get(nome) ?? "[]"));
      return Array.isArray(v) ? v.filter((n) => Number.isInteger(n)) : [];
    } catch {
      return [];
    }
  };
  const marcadas = new Set(lista("alteradas"));
  const novasMarcadas = new Set(lista("novas"));
  const canceladas = new Set(lista("canceladas"));
  const c = await compararArquivo(formData);
  if ("erro" in c) return { sucesso: false, erro: c.erro as string };
  const { remanejarEmenda, definirCancelamento } = await import("@/lib/emendas/actions");
  const itens: RelatorioAjustes[] = [];

  for (const alt of c.comparacao.alteradas.filter((x) => marcadas.has(x.numero))) {
    const { novo, erros } = novoDoRemanejamento(alt.mudancas.filter((m) => m.campo !== "beneficiario"));
    const benef = alt.mudancas.find((m) => m.campo === "beneficiario");
    if (erros.length) {
      itens.push({ numero: alt.numero, acao: "remanejada", ok: false, detalhe: erros.join("; ") });
      continue;
    }
    const r = await remanejarEmenda({ emendaId: alt.id, ato, motivo, novo: { ...novo, ...(benef ? { beneficiarioNovo: benef.depois } : {}) } });
    itens.push({ numero: alt.numero, acao: "remanejada", ok: r.sucesso, detalhe: r.sucesso ? alt.mudancas.map((m) => m.rotulo).join(", ") : r.erro });
  }

  const linhasNovas = c.leitura.linhas.filter((l) => c.comparacao.novas.includes(l.numero) && novasMarcadas.has(l.numero));
  if (linhasNovas.length) {
    const benef = await garantirBeneficiarios(linhasNovas);
    if (benef.erro) return { sucesso: false, erro: `${itens.length ? `${qtd(itens.length, "remanejamento")} já aplicados. ` : ""}${benef.erro}` };
    const emendas = await criarClienteEmendas();
    const payload = linhasNovas.map((l) => ({
      numero: l.numero, numero_vereador: l.numero_vereador, vereador_numero: l.vereador_numero, objeto: l.objeto, descricao: l.descricao, valor: l.valor,
      beneficiario: benef.nome(l.beneficiario), unidade_codigo: l.unidade_codigo, saude: l.saude, funcional: l.funcional, natureza: l.natureza, dotacao_texto: l.dotacao_texto,
      ficha: l.ficha, status_original: l.status_original, etapa: l.etapa, empenho: l.empenho, data_pagamento: l.data_pagamento, remanejamento: null,
    }));
    const { error } = await emendas.rpc("importar", { p_ano: c.ano, p_emendas: payload });
    for (const l of linhasNovas) itens.push({ numero: l.numero, acao: "criada", ok: !error, detalhe: error ? traduzir(error) : undefined });
  }

  for (const aus of c.comparacao.ausentes.filter((x) => canceladas.has(x.numero))) {
    const r = await definirCancelamento(aus.id, true);
    itens.push({ numero: aus.numero, acao: "cancelada", ok: r.sucesso, detalhe: r.sucesso ? undefined : r.erro });
  }
  revalidar();
  return { sucesso: true, itens };
}

/**
 * Designa ou retira um gestor master. Só o administrador da Central (também garantido pela RLS de `emendas.masters`).
 * A pessoa precisa ter perfil de gestor. Enquanto não houver nenhum master, gestores seguem decidindo (ver `master-regra.ts`).
 */
export async function definirMaster(dados: { usuarioId: string; master: boolean }): Promise<Resultado> {
  if (!z.uuid().safeParse(dados.usuarioId).success) return { sucesso: false, erro: "Usuário inválido." };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ctx.usuario.admin_hub) return { sucesso: false, erro: "Só o administrador da Central designa o gestor master." };
  const emendas = await criarClienteEmendas();
  if (dados.master) {
    const { data: u } = await emendas.from("usuarios").select("perfil,ativo").eq("id", dados.usuarioId).maybeSingle();
    if (!u || u.perfil !== "gestor" || !u.ativo) return { sucesso: false, erro: "Só quem tem perfil de gestor ativo pode ser gestor master." };
    const { error } = await emendas.from("masters").upsert({ usuario_id: dados.usuarioId });
    if (error) return { sucesso: false, erro: traduzir(error) };
  } else {
    const { error } = await emendas.from("masters").delete().eq("usuario_id", dados.usuarioId);
    if (error) return { sucesso: false, erro: traduzir(error) };
  }
  revalidar();
  return { sucesso: true };
}

/**
 * Concede ou retira o privilégio de administrador da plataforma (Central). Só quem já é administrador faz isso.
 * Travas: ninguém retira o próprio privilégio (evita se trancar para fora) e a plataforma nunca fica sem administrador ativo.
 * A escrita usa a chave de serviço, porque `hub.usuarios` só é gravável por RPC do Hub; a permissão é conferida aqui, no servidor.
 */
export async function definirAdminPlataforma(dados: { usuarioId: string; admin: boolean }): Promise<Resultado> {
  if (!z.uuid().safeParse(dados.usuarioId).success) return { sucesso: false, erro: "Usuário inválido." };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ctx.usuario.admin_hub) return { sucesso: false, erro: "Só um administrador da plataforma concede esse privilégio." };
  if (!dados.admin && dados.usuarioId === ctx.usuario.id) return { sucesso: false, erro: "Você não pode retirar o seu próprio privilégio de administrador." };
  const admin = criarClienteAdmin();
  const { data: alvo } = await admin.from("usuarios").select("id,ativo,admin_hub").eq("id", dados.usuarioId).maybeSingle();
  if (!alvo || !alvo.ativo) return { sucesso: false, erro: "Só uma conta ativa pode ser administradora." };
  if (alvo.admin_hub === dados.admin) return { sucesso: true };
  if (!dados.admin) {
    const { count } = await admin.from("usuarios").select("id", { count: "exact", head: true }).eq("admin_hub", true).eq("ativo", true).neq("id", dados.usuarioId);
    if (!count) return { sucesso: false, erro: "A plataforma precisa ter pelo menos um administrador ativo." };
  }
  const { error } = await admin.from("usuarios").update({ admin_hub: dados.admin }).eq("id", dados.usuarioId);
  if (error) return { sucesso: false, erro: traduzir(error) };
  console.info(`[admin-plataforma] ${ctx.usuario.id} ${dados.admin ? "concedeu" : "retirou"} administrador de ${dados.usuarioId}`);
  revalidar();
  return { sucesso: true };
}

/**
 * Caixinha "pode excluir documentos" na gestão de permissões da pessoa. `null` volta ao padrão do perfil (gestor exclui).
 * Só o administrador da Central ajusta; o administrador nunca perde a permissão. A RLS só deixa o gestor apagar de qualquer forma.
 */
export async function definirPodeExcluirDocumentos(dados: { usuarioId: string; valor: boolean | null }): Promise<Resultado> {
  if (!z.uuid().safeParse(dados.usuarioId).success) return { sucesso: false, erro: "Usuário inválido." };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ctx.usuario.admin_hub) return { sucesso: false, erro: "Só o administrador da Central altera esta permissão." };
  const hub = criarClienteAdminBruto().schema("hub");
  const { error } = await hub.from("permissoes_documentos").upsert({ usuario_id: dados.usuarioId, pode_excluir: dados.valor, atualizado_em: new Date().toISOString(), atualizado_por: ctx.usuario.id });
  if (error) {
    console.error("[definirPodeExcluirDocumentos]", error);
    return { sucesso: false, erro: "Não foi possível gravar a permissão." };
  }
  revalidar();
  return { sucesso: true };
}
