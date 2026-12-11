"use server";

import { revalidateTag } from "next/cache";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { z } from "zod";

import { TAG_PORTAL } from "@/lib/emendas/portal-tag";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { TIPOS_DRIVE_PUBLICOS } from "@/lib/emendas/documentos-drive";
import { permissoesDocumentos } from "@/lib/documentos/permissoes";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

import type { Resultado } from "@/lib/emendas/actions";

/**
 * Remoção do vínculo de um documento do Drive. Documentos entram só pelo envio da plataforma ("+ Enviar" e, nos públicos, "Tratar e
 * publicar"): o formulário de ligar por link foi retirado em 29/11/2026. Remover só tira o vínculo; o arquivo continua no Drive.
 */

async function exigirGestor() {
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return null;
  return ctx;
}

/**
 * Ligar, trocar ou remover documento do Drive é só do administrador da Central (decisão do dono, 25/11/2026): os arquivos
 * públicos (termo, plano) precisam estar tarjados e na pasta PUBLICIDADE, e alguns gestores ligaram os originais sem tarja,
 * direto da pasta "Documentos novos". O gestor do módulo segue editando todo o resto da emenda.
 */
const MSG_SO_ADMIN_LIGA = "Só o administrador da Central liga ou remove documentos do Drive: o arquivo precisa estar tarjado e na pasta PUBLICIDADE.";
async function exigirAdminDocumentos() {
  const ctx = await exigirGestor();
  if (!ctx || !ctx.usuario.admin_hub) return null;
  return ctx;
}

function atualizar(emendaId: string) {
  revalidateTag(TAG_PORTAL, "max");
  revalidatePath(`/emendas/${emendaId}`, "page");
}

export async function removerDocumentoDrive(id: string, emendaId: string): Promise<Resultado> {
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(emendaId).success) return { sucesso: false, erro: "Documento inválido" };
  const ctx = await exigirGestor();
  if (!ctx) return { sucesso: false, erro: "Só o gestor do módulo remove documentos." };
  if (!(await permissoesDocumentos(ctx.usuario.id, ctx.perfil)).excluir) return { sucesso: false, erro: "Você não tem permissão para excluir documentos. Peça ao administrador da Central." };
  const emendas = await criarClienteEmendas();
  const { data: doc } = await emendas.from("documentos_drive").select("tipo").eq("id", id).eq("emenda_id", emendaId).maybeSingle();
  if (doc && (TIPOS_DRIVE_PUBLICOS as readonly string[]).includes(doc.tipo) && !(await exigirAdminDocumentos())) return { sucesso: false, erro: MSG_SO_ADMIN_LIGA };
  // Quem foi para o histórico por causa deste documento (ex.: o termo corrigido por um aditivo) volta a ser o vigente.
  await emendas.from("documentos_drive").update({ substituido_em: null, substituido_por: null, motivo_substituicao: null }).eq("emenda_id", emendaId).eq("substituido_por", id);
  // Remove só o vínculo; o arquivo continua no Drive.
  const { error } = await emendas.from("documentos_drive").delete().eq("id", id).eq("emenda_id", emendaId);
  if (error) {
    console.error("[removerDocumentoDrive]", error);
    return { sucesso: false, erro: "Não foi possível remover o vínculo." };
  }
  atualizar(emendaId);
  return { sucesso: true };
}
