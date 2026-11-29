"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";

import { tokenDeAcesso } from "@/lib/documentos/config";
import { pastaDestinoEmendas } from "@/lib/documentos/destino";
import { iniciarEnvio, lerArquivo, mensagemDoErro } from "@/lib/documentos/google";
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
    let nome = nomeDocumento({ tipo: c.env.tipo, numeroEmenda: emenda.numero, ano: emenda.ano, numeroTermo: exec?.numero_termo ?? null, sufixo: "versao publica" });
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

  const agora = new Date().toISOString();
  // Primeiro a cópia pública (se falhar, o envio segue "aguardando" e dá para tentar de novo); depois a decisão do envio.
  const { data: novo, error: erroLink } = await p.emendas
    .from("documentos_drive")
    .insert({ emenda_id: c.env.emenda_id, tipo: c.env.tipo, titulo: a.data.nome, drive_file_id: a.data.driveFileId, publico: true, no_app: true, conferido_em: agora, conferido_por: p.ctx.usuario.id })
    .select("id")
    .maybeSingle();
  if (erroLink && erroLink.code !== "23505") {
    console.error("[concluirPublicacao] link", erroLink);
    return { sucesso: false, erro: "O arquivo foi para o Drive, mas não foi possível ligá-lo à emenda. Tente publicar de novo." };
  }
  const { data: decidido, error: erroEnvio } = await p.emendas
    .from("documentos_enviados")
    .update({ status: "aprovado", decidido_por: p.ctx.usuario.id, decidido_em: agora, publicado_drive_file_id: a.data.driveFileId, publicado_em: agora, publicado_por: p.ctx.usuario.id, publicado_tamanho: tamanho, tarjas: a.data.tarjas })
    .eq("id", c.env.id)
    .eq("status", "aguardando")
    .select("id");
  if (erroEnvio || !decidido?.length) {
    console.error("[concluirPublicacao] envio", erroEnvio);
    return { sucesso: false, erro: "O documento foi ligado, mas o envio não foi marcado como decidido. Atualize a página." };
  }

  let aviso = "Documento publicado. O original continua guardado em Originais.";
  if (a.data.substituirIds.length > 0 && p.ctx.usuario.admin_hub && novo?.id) {
    const { error: erroTroca } = await p.emendas.from("documentos_drive").delete().in("id", a.data.substituirIds).eq("emenda_id", c.env.emenda_id).eq("tipo", c.env.tipo).eq("publico", true).neq("id", novo.id);
    if (erroTroca) {
      console.error("[concluirPublicacao] substituir", erroTroca);
      aviso += " Não foi possível remover o vínculo do documento anterior; remova-o na aba Documentação.";
    }
  }
  revalidateTag(TAG_PORTAL, "max");
  revalidatePath(`/emendas/${c.env.emenda_id}`, "page");
  revalidatePath("/emendas/aprovacoes", "page");
  return { sucesso: true, aviso };
}
