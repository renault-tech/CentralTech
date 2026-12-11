"use server";

import { z } from "zod";

import { tokenDeAcesso } from "@/lib/documentos/config";
import { pastaDestinoEmendas } from "@/lib/documentos/destino";
import { iniciarEnvio, lerArquivo, mensagemDoErro } from "@/lib/documentos/google";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { ehGestor } from "@/lib/emendas/regras";
import { origemDaRequisicao } from "@/lib/origem";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

import type { Resultado } from "@/lib/emendas/actions";

/**
 * Parecer jurídico ÚNICO do exercício: um só documento, emitido depois do fim do prazo de análise técnica e exequibilidade e depois
 * de a Câmara devolver as emendas. A data dele fecha a fase "Pareceres" de todas as emendas de repasse do ano. Só gestor grava.
 */
const MAX_BYTES = 25 * 1024 * 1024;
const NOME_PASTA = "Parecer jurídico do exercício";

async function exigirGestor() {
  const ctx = await obterContextoEmendas();
  return ctx.situacao === "ok" && ehGestor(ctx.perfil) ? ctx : null;
}

function atualizar() {
  revalidatePath("/emendas", "layout");
}

const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data do parecer.");

/** A data do parecer tem de ser posterior ao fim do prazo de exequibilidade, quando ele está informado. */
async function conferirData(emendas: Awaited<ReturnType<typeof criarClienteEmendas>>, ano: number, data: string): Promise<string | null> {
  const { data: ex } = await emendas.from("exercicios").select("prazo_exequibilidade").eq("ano", ano).maybeSingle();
  if (!ex) return "Exercício não encontrado.";
  if (ex.prazo_exequibilidade && data <= ex.prazo_exequibilidade) return "O parecer jurídico é posterior ao término do prazo de análise técnica e exequibilidade.";
  return null;
}

const esquemaInicio = z.object({
  ano: z.number().int().min(2020).max(2100),
  tamanho: z.number().int().positive().max(MAX_BYTES, "O arquivo passa de 25 MB. Comprima o PDF antes de enviar."),
  mime: z.literal("application/pdf", { error: "Envie o documento em PDF." }),
});

export async function iniciarEnvioParecerJuridico(dados: z.input<typeof esquemaInicio>): Promise<{ sucesso: true; urlEnvio: string; nome: string } | { sucesso: false; erro: string }> {
  const a = esquemaInicio.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores anexam o parecer do exercício." };
  try {
    const { token } = await tokenDeAcesso();
    const pasta = await pastaDestinoEmendas(token, { pasta: "internos", ano: a.data.ano, secretaria: NOME_PASTA });
    if (!pasta) return { sucesso: false, erro: "As pastas do Drive ainda não foram preparadas. Peça ao administrador." };
    const nome = `Parecer juridico unico ${a.data.ano} (${new Date().toISOString().slice(0, 10)}).pdf`;
    const urlEnvio = await iniciarEnvio(token, { nome, paiId: pasta, mime: a.data.mime, tamanho: a.data.tamanho, origem: await origemDaRequisicao() });
    return { sucesso: true, urlEnvio, nome };
  } catch (e) {
    console.error("[iniciarEnvioParecerJuridico]", e);
    return { sucesso: false, erro: e instanceof Error && !("status" in e) ? e.message : mensagemDoErro(e) };
  }
}

const esquemaFim = z.object({
  ano: z.number().int().min(2020).max(2100),
  data: dataIso,
  protocolo: z.string().trim().max(80).optional(),
  driveFileId: z.string().regex(/^[A-Za-z0-9_-]{20,80}$/),
  nome: z.string().trim().min(3).max(200),
});

export async function concluirEnvioParecerJuridico(dados: z.input<typeof esquemaFim>): Promise<Resultado> {
  const a = esquemaFim.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos." };
  const ctx = await exigirGestor();
  if (!ctx) return { sucesso: false, erro: "Só gestores anexam o parecer do exercício." };
  const emendas = await criarClienteEmendas();
  const erroData = await conferirData(emendas, a.data.ano, a.data.data);
  if (erroData) return { sucesso: false, erro: erroData };
  let conta: string | null = null;
  try {
    const { token, cfg } = await tokenDeAcesso();
    conta = cfg.conta_email;
    const arquivo = await lerArquivo(token, a.data.driveFileId);
    if (arquivo.trashed || arquivo.mimeType !== "application/pdf") return { sucesso: false, erro: "O arquivo enviado não é um PDF válido." };
    if (arquivo.name !== a.data.nome) return { sucesso: false, erro: "O nome do arquivo no Drive não bate com o envio." };
  } catch (e) {
    console.error("[concluirEnvioParecerJuridico]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
  const { data: linhas, error } = await emendas
    .from("exercicios")
    .update({
      parecer_juridico_data: a.data.data,
      parecer_juridico_protocolo: a.data.protocolo || null,
      parecer_juridico_drive_id: a.data.driveFileId,
      parecer_juridico_nome: a.data.nome,
      parecer_juridico_conta_email: conta,
      parecer_juridico_em: new Date().toISOString(),
      parecer_juridico_por: ctx.usuario.id,
    })
    .eq("ano", a.data.ano)
    .select("ano");
  if (error || !linhas?.length) return { sucesso: false, erro: "O arquivo foi para o Drive, mas não foi possível registrar o parecer. Avise o administrador." };
  atualizar();
  return { sucesso: true, aviso: "Parecer jurídico do exercício registrado: a fase Pareceres das emendas passa a usar esta data." };
}

/** Só corrige a data e o protocolo, sem trocar o documento. */
export async function salvarDadosParecerJuridico(dados: { ano: number; data: string; protocolo?: string }): Promise<Resultado> {
  const a = z.object({ ano: z.number().int().min(2020).max(2100), data: dataIso, protocolo: z.string().trim().max(80).optional() }).safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos." };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const erroData = await conferirData(emendas, a.data.ano, a.data.data);
  if (erroData) return { sucesso: false, erro: erroData };
  const { data: linhas, error } = await emendas.from("exercicios").update({ parecer_juridico_data: a.data.data, parecer_juridico_protocolo: a.data.protocolo || null }).eq("ano", a.data.ano).select("ano");
  if (error || !linhas?.length) return { sucesso: false, erro: "Não foi possível gravar." };
  atualizar();
  return { sucesso: true };
}

/** Retira o parecer do exercício (a fase volta a depender da habilitação). O arquivo continua no Drive. */
export async function removerParecerJuridico(ano: number): Promise<Resultado> {
  if (!Number.isInteger(ano)) return { sucesso: false, erro: "Exercício inválido." };
  if (!(await exigirGestor())) return { sucesso: false, erro: "Só gestores configuram o módulo." };
  const emendas = await criarClienteEmendas();
  const { error } = await emendas
    .from("exercicios")
    .update({ parecer_juridico_data: null, parecer_juridico_protocolo: null, parecer_juridico_drive_id: null, parecer_juridico_nome: null, parecer_juridico_conta_email: null, parecer_juridico_em: null, parecer_juridico_por: null })
    .eq("ano", ano);
  if (error) return { sucesso: false, erro: "Não foi possível remover." };
  atualizar();
  return { sucesso: true };
}
