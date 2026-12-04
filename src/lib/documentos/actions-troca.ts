"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { exigirAdminHub } from "@/lib/auth/exigir-admin";
import { LIMITE_ITENS_BACKUP, montarManifesto, type ItemBackup, type LinkExterno, type ManifestoBackup } from "@/lib/documentos/backup";
import { gravarConfig, lerConfig, tokenDeAcesso } from "@/lib/documentos/config";
import { pastaDestinoEmendas } from "@/lib/documentos/destino";
import { iniciarEnvio, lerArquivo, mensagemDoErro } from "@/lib/documentos/google";
import { origemDaRequisicao } from "@/lib/origem";
import { criarClienteAdminBruto } from "@/lib/supabase/admin";

type Resultado = { sucesso: true; mensagem?: string } | { sucesso: false; erro: string };

const MAX_BYTES = 25 * 1024 * 1024;
const uuid = z.uuid();

/**
 * Troca de conta do Drive. Antes de conectar outra conta é preciso escolher:
 *  - `nova`: recomeça na conta nova. Os envios antigos ficam no histórico com o selo "conta anterior" (nada é apagado);
 *  - `manter`: só vale depois do backup (ZIP baixado) — o backup é lido da conta que ainda está conectada.
 * A conexão (callback do Google) confere essa escolha no servidor; a tela só ajuda a fazê-la.
 */
export async function definirTroca(modo: "manter" | "nova" | null): Promise<Resultado> {
  await exigirAdminHub();
  if (modo !== "manter" && modo !== "nova" && modo !== null) return { sucesso: false, erro: "Escolha inválida." };
  await gravarConfig({ troca_modo: modo, backup_em: null });
  revalidatePath("/configuracoes/documentos");
  return { sucesso: true };
}

/** O navegador avisa que o ZIP do backup foi montado e baixado inteiro. Só então a troca "manter dados" é liberada. */
export async function registrarBackupConcluido(arquivosNoBackup: number): Promise<Resultado> {
  await exigirAdminHub();
  const z0 = z.number().int().min(0).max(LIMITE_ITENS_BACKUP).safeParse(arquivosNoBackup);
  if (!z0.success) return { sucesso: false, erro: "Contagem inválida." };
  await gravarConfig({ troca_modo: "manter", backup_em: new Date().toISOString() });
  revalidatePath("/configuracoes/documentos");
  return { sucesso: true };
}

type LinhaEnviado = { id: string; emenda_id: string; tipo: string; nome: string; pasta: "originais" | "internos" | "habilitacao"; status: string; tamanho: number | null; enviado_em: string; drive_file_id: string; conta_email: string | null };
type LinhaEmenda = { id: string; numero: number; ano: number; secretaria_nome: string };

/** Dados do manifesto: só os envios da conta conectada agora (são os únicos que dá para ler). */
export async function listarParaBackup(): Promise<{ sucesso: true; manifesto: Omit<ManifestoBackup, "arquivos"> & { arquivos: Omit<ItemBackup, "arquivo">[] } } | { sucesso: false; erro: string }> {
  await exigirAdminHub();
  try {
    const cfg = await lerConfig();
    if (!cfg?.token_cifrado || !cfg.conta_email) return { sucesso: false, erro: "O Drive não está conectado." };
    const em = criarClienteAdminBruto().schema("emendas");
    const [env, drive] = await Promise.all([
      em.from("documentos_enviados").select("id,emenda_id,tipo,nome,pasta,status,tamanho,enviado_em,drive_file_id,conta_email").eq("conta_email", cfg.conta_email).order("enviado_em"),
      em.from("documentos_drive").select("emenda_id,tipo,titulo,drive_file_id"),
    ]);
    if (env.error || drive.error) return { sucesso: false, erro: "Não foi possível ler os documentos." };
    const enviados = (env.data ?? []) as LinhaEnviado[];
    if (enviados.length > LIMITE_ITENS_BACKUP) return { sucesso: false, erro: `Há mais de ${LIMITE_ITENS_BACKUP} arquivos; o backup em ZIP não comporta.` };
    const ligados = (drive.data ?? []) as { emenda_id: string; tipo: string; titulo: string; drive_file_id: string }[];
    const idsEnviados = new Set(enviados.map((e) => e.drive_file_id));
    const externos = ligados.filter((l) => !idsEnviados.has(l.drive_file_id));
    const idsEmenda = [...new Set([...enviados.map((e) => e.emenda_id), ...externos.map((l) => l.emenda_id)])];
    const emendas = new Map<string, LinhaEmenda>();
    for (let i = 0; i < idsEmenda.length; i += 200) {
      const { data, error } = await em.from("v_emendas").select("id,numero,ano,secretaria_nome").in("id", idsEmenda.slice(i, i + 200));
      if (error) return { sucesso: false, erro: "Não foi possível ler as emendas." };
      for (const e of (data ?? []) as LinhaEmenda[]) emendas.set(e.id, e);
    }
    const arquivos: Omit<ItemBackup, "arquivo">[] = [];
    for (const e of enviados) {
      const emenda = emendas.get(e.emenda_id);
      if (!emenda) continue;
      arquivos.push({ id: e.id, emendaId: e.emenda_id, emendaNumero: emenda.numero, ano: emenda.ano, secretaria: emenda.secretaria_nome, tipo: e.tipo, nome: e.nome, pasta: e.pasta, status: e.status, tamanho: e.tamanho, enviadoEm: e.enviado_em });
    }
    const linksExternos: LinkExterno[] = externos.flatMap((l) => {
      const emenda = emendas.get(l.emenda_id);
      return emenda ? [{ emendaNumero: emenda.numero, ano: emenda.ano, tipo: l.tipo, titulo: l.titulo, driveFileId: l.drive_file_id }] : [];
    });
    const m = montarManifesto({ geradoEm: new Date().toISOString(), contaOrigem: cfg.conta_email, arquivos, linksExternos });
    return { sucesso: true, manifesto: { ...m, arquivos } };
  } catch (e) {
    console.error("[documentos:listarParaBackup]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
}

/** Para a importação: de uma lista de ids do manifesto, quais existem e quais ainda apontam para a conta anterior. */
export async function consultarImportacao(ids: string[]): Promise<{ sucesso: true; existentes: string[]; pendentes: string[] } | { sucesso: false; erro: string }> {
  await exigirAdminHub();
  const a = z.array(uuid).max(LIMITE_ITENS_BACKUP).safeParse(ids);
  if (!a.success) return { sucesso: false, erro: "Lista de documentos inválida." };
  const cfg = await lerConfig();
  const conta = cfg?.conta_email;
  if (!cfg?.token_cifrado || !conta) return { sucesso: false, erro: "Conecte a conta nova do Drive antes de importar." };
  const em = criarClienteAdminBruto().schema("emendas");
  const existentes: string[] = [];
  const pendentes: string[] = [];
  for (let i = 0; i < a.data.length; i += 200) {
    const { data, error } = await em.from("documentos_enviados").select("id,conta_email").in("id", a.data.slice(i, i + 200));
    if (error) return { sucesso: false, erro: "Não foi possível consultar os documentos." };
    for (const r of (data ?? []) as { id: string; conta_email: string | null }[]) {
      existentes.push(r.id);
      if (r.conta_email !== conta) pendentes.push(r.id);
    }
  }
  return { sucesso: true, existentes, pendentes };
}

async function linhaPendente(id: string) {
  const cfg = await lerConfig();
  if (!cfg?.token_cifrado || !cfg.conta_email) return { ok: false, erro: "Conecte a conta nova do Drive antes de importar." } as const;
  const em = criarClienteAdminBruto().schema("emendas");
  const { data: env } = await em.from("documentos_enviados").select("id,emenda_id,nome,pasta,drive_file_id,conta_email").eq("id", id).maybeSingle();
  const linha = env as Pick<LinhaEnviado, "id" | "emenda_id" | "nome" | "pasta" | "drive_file_id" | "conta_email"> | null;
  if (!linha) return { ok: false, erro: "Este documento não existe mais na plataforma." } as const;
  if (linha.conta_email === cfg.conta_email) return { ok: false, erro: "Este documento já está na conta atual." } as const;
  const conta: string = cfg.conta_email;
  return { ok: true, em, linha, conta } as const;
}

const esquemaIniciar = z.object({ id: uuid, tamanho: z.number().int().positive().max(MAX_BYTES, "O arquivo passa de 25 MB.") });

/** Abre a sessão de envio do PDF do backup, na mesma pasta que o envio normal usaria (e com o mesmo nome). */
export async function iniciarImportacaoArquivo(dados: z.input<typeof esquemaIniciar>): Promise<{ sucesso: true; urlEnvio: string } | { sucesso: false; erro: string }> {
  await exigirAdminHub();
  const a = esquemaIniciar.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos." };
  const p = await linhaPendente(a.data.id);
  if (!p.ok) return { sucesso: false, erro: p.erro };
  try {
    const { data } = await p.em.from("v_emendas").select("id,numero,ano,secretaria_nome").eq("id", p.linha.emenda_id).maybeSingle();
    const emenda = data as LinhaEmenda | null;
    if (!emenda) return { sucesso: false, erro: "Emenda do documento não encontrada." };
    const { token } = await tokenDeAcesso();
    const pasta = await pastaDestinoEmendas(token, { pasta: p.linha.pasta, ano: emenda.ano, secretaria: emenda.secretaria_nome });
    if (!pasta) return { sucesso: false, erro: "As pastas do Drive ainda não foram preparadas. Crie a estrutura antes de importar." };
    const urlEnvio = await iniciarEnvio(token, { nome: p.linha.nome, paiId: pasta, mime: "application/pdf", tamanho: a.data.tamanho, origem: await origemDaRequisicao() });
    return { sucesso: true, urlEnvio };
  } catch (e) {
    console.error("[documentos:iniciarImportacao]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
}

const esquemaConcluir = z.object({ id: uuid, driveFileId: z.string().regex(/^[A-Za-z0-9_-]{20,80}$/) });

/** Confere o arquivo novo no Drive e troca o vínculo (envio e documento ligado à emenda) para ele. */
export async function concluirImportacaoArquivo(dados: z.input<typeof esquemaConcluir>): Promise<Resultado> {
  await exigirAdminHub();
  const a = esquemaConcluir.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Dados inválidos." };
  const p = await linhaPendente(a.data.id);
  if (!p.ok) return { sucesso: false, erro: p.erro };
  try {
    const { token } = await tokenDeAcesso();
    const arquivo = await lerArquivo(token, a.data.driveFileId);
    if (arquivo.trashed || arquivo.mimeType !== "application/pdf") return { sucesso: false, erro: "O arquivo enviado não é um PDF válido." };
    if (arquivo.name !== p.linha.nome) return { sucesso: false, erro: "O nome do arquivo no Drive não bate com o documento." };
  } catch (e) {
    console.error("[documentos:concluirImportacao]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
  const antigo = p.linha.drive_file_id;
  const { error } = await p.em.from("documentos_enviados").update({ drive_file_id: a.data.driveFileId, conta_email: p.conta }).eq("id", p.linha.id).eq("drive_file_id", antigo);
  if (error) {
    console.error("[documentos:concluirImportacao] update", error);
    return { sucesso: false, erro: "O arquivo subiu, mas o vínculo não foi atualizado. Tente de novo." };
  }
  await p.em.from("documentos_drive").update({ drive_file_id: a.data.driveFileId }).eq("drive_file_id", antigo);
  revalidatePath("/configuracoes/documentos");
  return { sucesso: true };
}
