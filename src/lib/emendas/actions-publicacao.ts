"use server";

import { atualizarCadastroPeloDocumento } from "@/lib/emendas/atualizar-cadastro";
import { substituirVigentes } from "@/lib/emendas/versoes";
import { revalidateTag } from "next/cache";
import { z } from "zod";

import { tokenDeAcesso } from "@/lib/documentos/config";
import { pastaDestinoEmendas } from "@/lib/documentos/destino";
import { iniciarEnvio, lerArquivo, mensagemDoErro, renomearArquivo } from "@/lib/documentos/google";
import { nomeComData, nomeDocumento } from "@/lib/documentos/nomes";
import { permissoesDocumentos } from "@/lib/documentos/permissoes";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { TIPOS_DRIVE_PUBLICOS } from "@/lib/emendas/documentos-drive";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { TAG_PORTAL } from "@/lib/emendas/portal-tag";
import { ehGestor } from "@/lib/emendas/regras";
import { origemDaRequisicao } from "@/lib/origem";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

import type { Resultado } from "@/lib/emendas/actions";

/**
 * Publicação de um documento enviado pela secretaria: o gestor trata o original no navegador (tarja e compressão) e a
 * cópia tratada vai para a pasta "Publicada". O original continua em "Originais (privada)", então todo documento público
 * existe duas vezes. O que decide se é público é a tabela (`documentos_drive.publico`), nunca a pasta.
 * O arquivo vai do navegador direto ao Drive; aqui só se confere permissão, se prepara a pasta e o nome, e se registra.
 */
const MAX_BYTES = 25 * 1024 * 1024;

async function podePublicar() {
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { ok: false, erro: "Só o gestor trata e publica documentos." } as const;
  const perms = await permissoesDocumentos(ctx.usuario.id, ctx.perfil);
  if (!perms.analisar) return { ok: false, erro: "Você não tem permissão para analisar documentos." } as const;
  return { ok: true, ctx, emendas: await criarClienteEmendas() } as const;
}

async function carregarEnvio(emendas: Awaited<ReturnType<typeof criarClienteEmendas>>, id: string) {
  const { data: env } = await emendas.from("documentos_enviados").select("*").eq("id", id).maybeSingle();
  if (!env) return { env: null, erro: "Envio não encontrado." };
  if (env.pasta !== "originais" || !(TIPOS_DRIVE_PUBLICOS as readonly string[]).includes(env.tipo)) return { env: null, erro: "Este documento não vai ao portal." };
  if (env.status !== "aguardando" || env.publicado_drive_file_id) return { env: null, erro: "Este envio já foi decidido." };
  return { env, erro: null };
}

const esquemaInicio = z.object({ envioId: z.uuid(), tamanho: z.number().int().positive().max(MAX_BYTES, "O PDF tratado passa de 25 MB.") });

export async function iniciarPublicacao(dados: z.input<typeof esquemaInicio>): Promise<{ sucesso: true; urlEnvio: string; nome: string } | { sucesso: false; erro: string }> {
  const a = esquemaInicio.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const p = await podePublicar();
  if (!p.ok) return { sucesso: false, erro: p.erro };
  const c = await carregarEnvio(p.emendas, a.data.envioId);
  if (!c.env) return { sucesso: false, erro: c.erro ?? "Envio não encontrado." };

  const { data: emenda } = await p.emendas.from("v_emendas").select("id,numero,ano,secretaria_nome").eq("id", c.env.emenda_id).maybeSingle();
  if (!emenda) return { sucesso: false, erro: "Emenda não encontrada." };
  const { data: exec } = await p.emendas.from("execucao").select("numero_termo").eq("id", c.env.emenda_id).maybeSingle();

  try {
    const { token } = await tokenDeAcesso();
    const pasta = await pastaDestinoEmendas(token, { pasta: "publicada", ano: emenda.ano, secretaria: emenda.secretaria_nome });
    if (!pasta) return { sucesso: false, erro: "As pastas do Drive ainda não foram preparadas. Peça ao administrador." };
    let nome = c.env.tipo === "outro_publico" ? `${String(c.env.nome).replace(/\s*\(original\)/i, "").replace(/\.pdf$/i, "")} (versao publica).pdf` : nomeDocumento({ tipo: c.env.tipo, numeroEmenda: emenda.numero, ano: emenda.ano, numeroTermo: exec?.numero_termo ?? null, sufixo: "versao publica" });
    const { count } = await p.emendas.from("documentos_drive").select("id", { count: "exact", head: true }).eq("emenda_id", emenda.id).eq("titulo", nome);
    if ((count ?? 0) > 0) nome = nomeComData(nome, new Date());
    const urlEnvio = await iniciarEnvio(token, { nome, paiId: pasta, mime: "application/pdf", tamanho: a.data.tamanho, origem: await origemDaRequisicao() });
    return { sucesso: true, urlEnvio, nome };
  } catch (e) {
    console.error("[iniciarPublicacao]", e);
    return { sucesso: false, erro: e instanceof Error && !("status" in e) ? e.message : mensagemDoErro(e) };
  }
}

const esquemaFim = z.object({
  envioId: z.uuid(),
  driveFileId: z.string().regex(/^[A-Za-z0-9_-]{20,80}$/),
  nome: z.string().trim().min(3).max(200),
  /** Quantas caixas pretas foram aplicadas (0 só com a confirmação de que o documento não tem dado pessoal). */
  tarjas: z.number().int().min(0).max(500),
  semTarjaConfirmado: z.boolean(),
  /** Documentos públicos do mesmo tipo desta emenda cujo vínculo será removido (só o administrador da Central). */
  substituirIds: z.array(z.uuid()).max(20).default([]),
  /** Texto lido pelo OCR no navegador (para PDF digitalizado): serve só para atualizar o cadastro da parceria. */
  textoLido: z.string().max(200_000).optional(),
});

export async function concluirPublicacao(dados: z.input<typeof esquemaFim>): Promise<Resultado> {
  const a = esquemaFim.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Dados inválidos." };
  if (a.data.tarjas === 0 && !a.data.semTarjaConfirmado) return { sucesso: false, erro: "Publicar sem nenhuma tarja exige a confirmação de que o documento não tem dado pessoal." };
  const p = await podePublicar();
  if (!p.ok) return { sucesso: false, erro: p.erro };
  const c = await carregarEnvio(p.emendas, a.data.envioId);
  if (!c.env) return { sucesso: false, erro: c.erro ?? "Envio não encontrado." };

  let tamanho: number | null = null;
  try {
    const { token } = await tokenDeAcesso();
    const arquivo = await lerArquivo(token, a.data.driveFileId);
    if (arquivo.trashed || arquivo.mimeType !== "application/pdf") return { sucesso: false, erro: "O arquivo enviado não é um PDF válido." };
    if (arquivo.name !== a.data.nome) return { sucesso: false, erro: "O nome do arquivo no Drive não bate com a publicação." };
    tamanho = arquivo.size ? Number(arquivo.size) : null;
  } catch (e) {
    console.error("[concluirPublicacao]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }

  return registrarPublicacao(p, c.env, { driveFileId: a.data.driveFileId, nome: a.data.nome, tamanho, tarjas: a.data.tarjas, substituirIds: a.data.substituirIds, original: false, textoLido: a.data.textoLido });
}

type Contexto = Extract<Awaited<ReturnType<typeof podePublicar>>, { ok: true }>;
type EnvioPublicavel = NonNullable<Awaited<ReturnType<typeof carregarEnvio>>["env"]>;

/** Grava a publicação: liga o arquivo público à emenda e marca o envio como decidido. Serve para a cópia tratada e para o original. */
async function registrarPublicacao(
  p: Contexto,
  env: EnvioPublicavel,
  d: { driveFileId: string; nome: string; tamanho: number | null; tarjas: number; substituirIds: string[]; original: boolean; textoLido?: string }
): Promise<Resultado> {
  const agora = new Date().toISOString();
  // Primeiro o vínculo público (se falhar, o envio segue "aguardando" e dá para tentar de novo); depois a decisão do envio.
  const { data: novo, error: erroLink } = await p.emendas
    .from("documentos_drive")
    .insert({ emenda_id: env.emenda_id, tipo: env.tipo, titulo: d.nome, drive_file_id: d.driveFileId, publico: true, no_app: true, conferido_em: agora, conferido_por: p.ctx.usuario.id })
    .select("id")
    .maybeSingle();
  if (erroLink && erroLink.code !== "23505") {
    console.error("[registrarPublicacao] link", erroLink);
    return { sucesso: false, erro: "Não foi possível ligar o documento à emenda. Tente publicar de novo." };
  }
  const { data: decidido, error: erroEnvio } = await p.emendas
    .from("documentos_enviados")
    .update({ status: "aprovado", decidido_por: p.ctx.usuario.id, decidido_em: agora, publicado_drive_file_id: d.driveFileId, publicado_em: agora, publicado_por: p.ctx.usuario.id, publicado_tamanho: d.tamanho, tarjas: d.tarjas, ...(d.original ? { nome: d.nome } : {}) })
    .eq("id", env.id)
    .eq("status", "aguardando")
    .select("id");
  if (erroEnvio || !decidido?.length) {
    console.error("[registrarPublicacao] envio", erroEnvio);
    return { sucesso: false, erro: "O documento foi ligado, mas o envio não foi marcado como decidido. Atualize a página." };
  }

  const aviso = d.original ? "Documento publicado. Sem tarja, o próprio arquivo enviado é o documento público (não foi gravada outra cópia)." : "Documento publicado. O original continua guardado em Originais.";
  // O novo documento assume a linha; o que estava vigente vai para o histórico (nunca é apagado nem trocado).
  if (novo?.id) await substituirVigentes(p.emendas, { emendaId: env.emenda_id, tipo: env.tipo, itemChave: env.item_chave ?? null, novoId: novo.id });
  // O cadastro lê o ORIGINAL enviado (a cópia tarjada perde o texto).
  const cadastro = await atualizarCadastroPeloDocumento(p.emendas, { emendaId: env.emenda_id, tipo: env.tipo, driveFileId: env.drive_file_id, usuarioId: p.ctx.usuario.id, textoLido: d.textoLido });
  revalidateTag(TAG_PORTAL, "max");
  revalidatePath(`/emendas/${env.emenda_id}`, "page");
  revalidatePath("/emendas/aprovacoes", "page");
  return { sucesso: true, aviso: [aviso, cadastro].filter(Boolean).join(" ") };
}

const esquemaOriginal = z.object({ envioId: z.uuid(), semTarjaConfirmado: z.literal(true, { error: "Confirme que o documento não tem dado pessoal." }), substituirIds: z.array(z.uuid()).max(20).default([]), textoLido: z.string().max(200_000).optional() });

/**
 * Publica o PRÓPRIO arquivo enviado, sem gravar outra cópia (decisão do dono: documento sem tarja, como o extrato, não precisa
 * existir duas vezes). O arquivo fica em Originais e passa a ser o documento público; a tabela é que o libera ao portal.
 * Ganha o nome padrão sem o sufixo "(original)".
 */
export async function publicarOriginal(dados: z.input<typeof esquemaOriginal>): Promise<Resultado> {
  const a = esquemaOriginal.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos." };
  const p = await podePublicar();
  if (!p.ok) return { sucesso: false, erro: p.erro };
  const c = await carregarEnvio(p.emendas, a.data.envioId);
  if (!c.env) return { sucesso: false, erro: c.erro ?? "Envio não encontrado." };

  let nome = c.env.nome;
  let tamanho: number | null = c.env.tamanho;
  try {
    const { token } = await tokenDeAcesso();
    const arquivo = await lerArquivo(token, c.env.drive_file_id);
    if (arquivo.trashed || arquivo.mimeType !== "application/pdf") return { sucesso: false, erro: "O arquivo enviado não está mais disponível no Drive." };
    tamanho = arquivo.size ? Number(arquivo.size) : tamanho;
    const [{ data: emenda }, { data: exec }] = await Promise.all([
      p.emendas.from("v_emendas").select("numero,ano").eq("id", c.env.emenda_id).maybeSingle(),
      p.emendas.from("execucao").select("numero_termo").eq("id", c.env.emenda_id).maybeSingle(),
    ]);
    if (emenda) {
      let novo = c.env.tipo === "outro_publico" ? String(c.env.nome).replace(/\s*\(original\)/i, "") : nomeDocumento({ tipo: c.env.tipo, numeroEmenda: emenda.numero, ano: emenda.ano, numeroTermo: exec?.numero_termo ?? null, sufixo: null });
      const { count } = await p.emendas.from("documentos_drive").select("id", { count: "exact", head: true }).eq("emenda_id", c.env.emenda_id).eq("titulo", novo);
      if ((count ?? 0) > 0) novo = nomeComData(novo, new Date());
      // Se não conseguir renomear, publica com o nome que o arquivo já tem.
      if (novo !== arquivo.name && (await renomearArquivo(token, c.env.drive_file_id, novo).then(() => true).catch(() => false))) nome = novo;
      else if (novo === arquivo.name) nome = novo;
      else nome = arquivo.name;
    }
  } catch (e) {
    console.error("[publicarOriginal]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
  return registrarPublicacao(p, c.env, { driveFileId: c.env.drive_file_id, nome, tamanho, tarjas: 0, substituirIds: a.data.substituirIds, original: true, textoLido: a.data.textoLido });
}
