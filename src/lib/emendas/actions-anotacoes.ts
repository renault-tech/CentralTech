"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { hojeBrasilia, LIMITE_EMENDAS_NOTA, LIMITE_TEXTO, NOMES_CORES, type AnotacaoVista } from "@/lib/emendas/anotacoes";
import { contarNotasAbertas, lerAnotacao, lerAvisosDeEntrada, lerNotasDaAba, lerNotasDaTela } from "@/lib/emendas/anotacoes-dados";
import { listarEmendasEmCache, obterContextoEmendas, resolverExercicio } from "@/lib/emendas/dados";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

/**
 * Notas e avisos (Emendas). Toda escrita passa pela sessão da pessoa e pela RLS; as regras finas (quem muda o quê,
 * limite de 3 fixadas, aviso na entrada só de gestor) também estão no banco (`emendas.anotacoes_antes_gravar`).
 * Criar, complementar, dar ciência, concluir e reabrir caem na auditoria do módulo pelo gatilho do banco.
 */

export type ResultadoNota = { sucesso: true; nota: AnotacaoVista | null } | { sucesso: false; erro: string };

const texto = z.string().trim().min(1, "Escreva o texto da nota.").max(LIMITE_TEXTO, `Use até ${LIMITE_TEXTO} caracteres.`);
const uuid = z.uuid();

function traduzir(erro: { message?: string; code?: string } | null | undefined): string {
  const m = erro?.message ?? "";
  if (/3 notas fixadas/i.test(m)) return "Você já tem 3 notas fixadas sobre a tela. Solte uma antes de fixar outra.";
  if (/aviso na entrada/i.test(m)) return "Só administradores e gestores criam aviso na entrada.";
  if (/Só quem criou/i.test(m)) return "Só quem criou a nota pode fazer isso.";
  if (erro?.code === "42501" || /row-level security/i.test(m)) return "Sem permissão para esta nota.";
  console.error("[anotacoes]", erro);
  return "Não foi possível salvar a nota. Tente novamente.";
}

async function quem() {
  const ctx = await obterContextoEmendas();
  return ctx.situacao === "ok" ? ctx : null;
}

function atualizou() {
  revalidatePath("/emendas/notas");
  revalidatePath("/emendas/lista");
}

const entradaCriar = z.object({
  texto,
  cor: z.enum(NOMES_CORES as [string, ...string[]]),
  visibilidade: z.enum(["eu", "gestores", "todos"]),
  emendaId: uuid.nullable(),
  /** Outras emendas citadas (até 2, além da principal). */
  emendasExtras: z.array(uuid).max(LIMITE_EMENDAS_NOTA - 1, `Uma nota liga até ${LIMITE_EMENDAS_NOTA} emendas.`).default([]),
  validade: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  fixada: z.boolean(),
  avisoEntrada: z.boolean(),
});

export async function criarAnotacao(entrada: z.input<typeof entradaCriar>): Promise<ResultadoNota> {
  const p = entradaCriar.safeParse(entrada);
  if (!p.success) return { sucesso: false, erro: p.error.issues[0]?.message ?? "Confira os campos da nota." };
  const ctx = await quem();
  if (!ctx) return { sucesso: false, erro: "Sessão expirada. Entre de novo." };
  const d = p.data;
  if (d.validade && d.validade < hojeBrasilia()) return { sucesso: false, erro: "A validade precisa ser hoje ou depois." };
  if (d.avisoEntrada && !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só administradores e gestores criam aviso na entrada." };
  if (d.avisoEntrada && d.visibilidade === "eu") return { sucesso: false, erro: "Aviso na entrada precisa ser para gestores ou para todos." };
  const extras = [...new Set(d.emendasExtras)].filter((id) => id !== d.emendaId);
  if (extras.length > 0 && !d.emendaId) return { sucesso: false, erro: "Escolha a emenda principal antes de ligar outras." };
  const db = await criarClienteEmendas();
  if (extras.length > 0) {
    // Só emendas que a pessoa enxerga (a RLS decide): evita ligar a nota a um número que ela não pode ver.
    const { data: vistas } = await db.from("emendas").select("id").in("id", extras);
    if ((vistas ?? []).length !== extras.length) return { sucesso: false, erro: "Uma das emendas escolhidas não está disponível para você." };
  }
  const { data, error } = await db
    .from("anotacoes")
    .insert({
      autor_id: ctx.usuario.id, autor_nome: ctx.usuario.nome, emenda_id: d.emendaId, emendas_extras: extras, texto: d.texto, cor: d.cor as never,
      visibilidade: d.visibilidade, fixada: d.fixada, aviso_entrada: d.avisoEntrada, validade: d.validade,
    })
    .select("id")
    .single();
  if (error || !data) return { sucesso: false, erro: traduzir(error) };
  // O autor NÃO nasce com ciência: a caixinha da mensagem dele serve de checklist (marca quando a demanda for cumprida).
  atualizou();
  return { sucesso: true, nota: await lerAnotacao(data.id) };
}

export async function complementarAnotacao(id: string, complemento: string): Promise<ResultadoNota> {
  const t = texto.safeParse(complemento);
  if (!uuid.safeParse(id).success || !t.success) return { sucesso: false, erro: t.success ? "Nota inválida." : (t.error.issues[0]?.message ?? "Escreva o complemento.") };
  const ctx = await quem();
  if (!ctx) return { sucesso: false, erro: "Sessão expirada. Entre de novo." };
  const db = await criarClienteEmendas();
  const { error } = await db.from("anotacao_complementos").insert({ anotacao_id: id, autor_id: ctx.usuario.id, autor_nome: ctx.usuario.nome, texto: t.data });
  if (error) return { sucesso: false, erro: traduzir(error) };
  atualizou();
  return { sucesso: true, nota: await lerAnotacao(id) };
}

/** Marca (ou desmarca) a leitura de UMA mensagem da nota, só para a própria pessoa. A RLS garante que ela vê a nota. */
export async function marcarComplementoLido(complementoId: string, lido: boolean): Promise<ResultadoNota> {
  if (!uuid.safeParse(complementoId).success) return { sucesso: false, erro: "Mensagem inválida." };
  const ctx = await quem();
  if (!ctx) return { sucesso: false, erro: "Sessão expirada. Entre de novo." };
  const db = await criarClienteEmendas();
  const { data: comp } = await db.from("anotacao_complementos").select("anotacao_id").eq("id", complementoId).maybeSingle();
  if (!comp) return { sucesso: false, erro: "Mensagem não encontrada." };
  const { error } = lido
    ? await db.from("anotacao_leituras").upsert({ complemento_id: complementoId, usuario_id: ctx.usuario.id }, { onConflict: "complemento_id,usuario_id" })
    : await db.from("anotacao_leituras").delete().eq("complemento_id", complementoId).eq("usuario_id", ctx.usuario.id);
  if (error) return { sucesso: false, erro: traduzir(error) };
  return { sucesso: true, nota: await lerAnotacao(comp.anotacao_id) };
}

export async function darCienciaAnotacao(id: string): Promise<ResultadoNota> {
  if (!uuid.safeParse(id).success) return { sucesso: false, erro: "Nota inválida." };
  const ctx = await quem();
  if (!ctx) return { sucesso: false, erro: "Sessão expirada. Entre de novo." };
  const db = await criarClienteEmendas();
  const { error } = await db.from("anotacao_ciencias").upsert({ anotacao_id: id, usuario_id: ctx.usuario.id, usuario_nome: ctx.usuario.nome }, { onConflict: "anotacao_id,usuario_id" });
  if (error) return { sucesso: false, erro: traduzir(error) };
  return { sucesso: true, nota: await lerAnotacao(id) };
}

/** Desmarca a ciência da própria pessoa (a caixinha da mensagem principal volta a ficar vazia). */
export async function desfazerCienciaAnotacao(id: string): Promise<ResultadoNota> {
  if (!uuid.safeParse(id).success) return { sucesso: false, erro: "Nota inválida." };
  const ctx = await quem();
  if (!ctx) return { sucesso: false, erro: "Sessão expirada. Entre de novo." };
  const db = await criarClienteEmendas();
  const { error } = await db.from("anotacao_ciencias").delete().eq("anotacao_id", id).eq("usuario_id", ctx.usuario.id);
  if (error) return { sucesso: false, erro: traduzir(error) };
  atualizou();
  return { sucesso: true, nota: await lerAnotacao(id) };
}

async function mudarSituacao(id: string, concluir: boolean): Promise<ResultadoNota> {
  if (!uuid.safeParse(id).success) return { sucesso: false, erro: "Nota inválida." };
  const ctx = await quem();
  if (!ctx) return { sucesso: false, erro: "Sessão expirada. Entre de novo." };
  const db = await criarClienteEmendas();
  const { data, error } = await db
    .from("anotacoes")
    .update({ concluida_em: concluir ? new Date().toISOString() : null, concluida_por_nome: concluir ? ctx.usuario.nome : null })
    .eq("id", id)
    .select("id");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!data || data.length === 0) return { sucesso: false, erro: "Só quem criou a nota (ou o administrador) conclui ou reabre." };
  atualizou();
  return { sucesso: true, nota: await lerAnotacao(id) };
}

export async function concluirAnotacao(id: string) {
  return mudarSituacao(id, true);
}
export async function reabrirAnotacao(id: string) {
  return mudarSituacao(id, false);
}

const entradaAjustar = z.object({ cor: z.enum(NOMES_CORES as [string, ...string[]]).optional(), fixada: z.boolean().optional(), texto: texto.optional(), validade: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional() });

/** O autor muda a cor, fixa/solta, corrige o texto ou a validade da própria nota. */
export async function ajustarAnotacao(id: string, ajuste: z.input<typeof entradaAjustar>): Promise<ResultadoNota> {
  const p = entradaAjustar.safeParse(ajuste);
  if (!uuid.safeParse(id).success || !p.success) return { sucesso: false, erro: p.success ? "Nota inválida." : (p.error.issues[0]?.message ?? "Confira os campos.") };
  const ctx = await quem();
  if (!ctx) return { sucesso: false, erro: "Sessão expirada. Entre de novo." };
  const campos = Object.fromEntries(Object.entries(p.data).filter(([, v]) => v !== undefined));
  if (Object.keys(campos).length === 0) return { sucesso: true, nota: await lerAnotacao(id) };
  const db = await criarClienteEmendas();
  const { data, error } = await db.from("anotacoes").update(campos as never).eq("id", id).eq("autor_id", ctx.usuario.id).select("id");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!data || data.length === 0) return { sucesso: false, erro: "Só quem criou a nota pode fazer isso." };
  atualizou();
  return { sucesso: true, nota: await lerAnotacao(id) };
}

// ---- Leituras chamadas pelos componentes do navegador (sempre sob a RLS de quem pede) ----
export async function carregarNotasDaTela(emendaId: string | null) {
  if (emendaId !== null && !uuid.safeParse(emendaId).success) return null;
  return lerNotasDaTela(emendaId);
}
export async function carregarAvisosDeEntrada() {
  return lerAvisosDeEntrada();
}
export async function carregarNotasDaAba(aba: "abertas" | "concluidas") {
  return lerNotasDaAba(aba === "concluidas" ? "concluidas" : "abertas");
}
export async function contarNotas() {
  return contarNotasAbertas();
}

export type SugestaoEmenda = { id: string; numero: number; objeto: string; vereador: string };

/** Busca por número para vincular a nota: até 5 sugestões do exercício aberto, só de emendas que a pessoa pode usar. */
export async function buscarEmendasParaNota(consulta: string): Promise<SugestaoEmenda[]> {
  const q = consulta.replace(/\D/g, "").slice(0, 4);
  if (!q) return [];
  const ctx = await quem();
  if (!ctx) return [];
  const { exercicio } = await resolverExercicio(null);
  if (!exercicio) return [];
  const todas = await listarEmendasEmCache(exercicio.ano);
  const permitidas = todas.filter((e) => String(e.numero).startsWith(q) && (ctx.editaveis === "todas" || ctx.editaveis.includes(e.secretaria_id)));
  return permitidas
    .sort((a, b) => a.numero - b.numero)
    .slice(0, 5)
    .map((e) => ({ id: e.id, numero: e.numero, objeto: e.objeto.length > 90 ? `${e.objeto.slice(0, 87)}…` : e.objeto, vereador: e.vereador_nome }));
}
