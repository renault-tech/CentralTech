"use server";

import { z } from "zod";

import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { motivoDocumentoDoPasso } from "@/lib/emendas/impedimentos-servidor";
import { TIPOS_DRIVE, TIPOS_DRIVE_PUBLICOS, ROTULO_DRIVE, type TipoDrive } from "@/lib/emendas/documentos-drive";
import { ehGestor } from "@/lib/emendas/regras";
import { validarNota } from "@/lib/emendas/nota-fiscal";
import { motivoAtestoBloqueado, motivoPrestacaoBloqueada } from "@/lib/emendas/travas";
import { itensHabilitacao } from "@/lib/emendas/habilitacao";
import type { ItemChecklist } from "@/types/emendas";
import { tokenDeAcesso } from "@/lib/documentos/config";
import { pastaDestinoEmendas } from "@/lib/documentos/destino";
import { iniciarEnvio, lerArquivo, mensagemDoErro } from "@/lib/documentos/google";
import { nomeComData, nomeDocumento } from "@/lib/documentos/nomes";
import { permissoesDocumentos } from "@/lib/documentos/permissoes";
import { origemDaRequisicao } from "@/lib/origem";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import { atualizarCadastroPeloDocumento } from "@/lib/emendas/atualizar-cadastro";
import { substituirVigentes } from "@/lib/emendas/versoes";

import type { Resultado } from "@/lib/emendas/actions";

/**
 * Envio de documentos pela plataforma. O arquivo vai do navegador direto para o Google Drive (nunca passa pela Vercel):
 * aqui só se confere a permissão, se prepara a pasta e o nome padrão, e se registra o que foi enviado.
 *  - Tipos públicos (termo, plano, extrato…) vão para "Originais (privada)" e esperam a análise (tarja e compressão).
 *  - Tipos internos (nota fiscal, atesto, prestação de contas) vão para "Internos". Gestor e administrador ligam na hora;
 *    a secretaria espera a aprovação.
 */
/** Documentos que só ficam anexados de fato depois da conferência da gestão, mesmo quando quem envia é o próprio gestor. */
const COM_CONFERENCIA: readonly string[] = ["nota_fiscal", "atesto", "habilitacao"];

const MAX_BYTES = 25 * 1024 * 1024;


const esquemaInicio = z.object({
  emendaId: z.uuid(),
  tipo: z.enum(TIPOS_DRIVE),
  /** Só para o tipo "habilitacao": o item do checklist ao qual o arquivo pertence. */
  itemChave: z.string().regex(/^[a-z0-9_]{2,40}$/).optional(),
  mime: z.literal("application/pdf", { error: "Envie o documento em PDF." }),
  tamanho: z.number().int().positive().max(MAX_BYTES, "O arquivo passa de 25 MB. Comprima o PDF antes de enviar."),
  /** Nome escolhido por quem envia (correção de um documento irregular); sem ele vale o nome padrão. */
  nomePersonalizado: z.string().trim().min(3, "Nome curto demais.").max(120).optional(),
});

/** Habilitação: confere o item no checklist do tipo da emenda e que ele ainda não tem documento nem envio em análise. */
async function conferirItemHabilitacao(emendas: ClienteEmendas, emendaId: string, itemChave: string | undefined): Promise<string | null> {
  if (!itemChave) return "Escolha o item do checklist a que o documento pertence.";
  const { data: em } = await emendas.from("v_emendas").select("tipo_execucao,saude,beneficiario_categoria").eq("id", emendaId).maybeSingle();
  if (!em) return "Emenda não encontrada.";
  const { data: itens } = await emendas.from("checklist_itens").select("tipo,chave,nome,referencia_legal,condicao,ordem,ativo").eq("chave", itemChave);
  const lista = itensHabilitacao(em.tipo_execucao ?? "", (itens ?? []) as ItemChecklist[], { saude: !!em.saude, consorcio: em.beneficiario_categoria === "consorcio" });
  if (!lista.some((i) => i.chave === itemChave)) return "Este item não faz parte do checklist desta emenda.";
  const [{ count: esperando }] = await Promise.all([
    emendas.from("documentos_enviados").select("id", { count: "exact", head: true }).eq("emenda_id", emendaId).eq("tipo", "habilitacao").eq("item_chave", itemChave).eq("status", "aguardando"),
  ]);
  if ((esperando ?? 0) > 0) return "Este item já tem um documento aguardando a conferência da gestão.";
  return null;
}

async function podeEnviar(emendaId: string) {
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return { ok: false, erro: "Sem acesso ao módulo." } as const;
  const perms = await permissoesDocumentos(ctx.usuario.id, ctx.perfil);
  if (!perms.enviar) return { ok: false, erro: "Você não tem permissão para enviar documentos." } as const;
  const emendas = await criarClienteEmendas();
  const { data: pode } = await emendas.rpc("pode_editar_emenda", { p_emenda: emendaId });
  if (!pode) return { ok: false, erro: "Você só envia documentos das emendas da sua secretaria." } as const;
  return { ok: true, ctx, emendas, perms } as const;
}

export async function iniciarEnvioDocumento(dados: z.input<typeof esquemaInicio>): Promise<{ sucesso: true; urlEnvio: string; nome: string } | { sucesso: false; erro: string }> {
  const a = esquemaInicio.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const p = await podeEnviar(a.data.emendaId);
  if (!p.ok) return { sucesso: false, erro: p.erro };
  if ((a.data.tipo === "outro_publico" || a.data.tipo === "outro_interno") && !a.data.nomePersonalizado) return { sucesso: false, erro: "Dê um nome ao documento." };
  if (a.data.tipo === "prestacao_contas") {
    const bloqueio = await motivoPrestacaoBloqueada(a.data.emendaId);
    if (bloqueio) return { sucesso: false, erro: bloqueio };
  }
  if (a.data.tipo === "atesto") {
    const bloqueio = await motivoAtestoBloqueado(a.data.emendaId);
    if (bloqueio) return { sucesso: false, erro: bloqueio };
  }
  if (a.data.tipo === "habilitacao") {
    const bloqueio = await conferirItemHabilitacao(p.emendas, a.data.emendaId, a.data.itemChave);
    if (bloqueio) return { sucesso: false, erro: bloqueio };
  }
  if (a.data.tipo === "impedimento") {
    const bloqueio = await motivoDocumentoDoPasso(p.emendas, a.data.emendaId, a.data.itemChave);
    if (bloqueio) return { sucesso: false, erro: bloqueio };
  }

  const { data: emenda } = await p.emendas.from("v_emendas").select("id,numero,ano,secretaria_nome").eq("id", a.data.emendaId).maybeSingle();
  if (!emenda) return { sucesso: false, erro: "Emenda não encontrada." };
  const { data: exec } = await p.emendas.from("execucao").select("numero_termo").eq("id", a.data.emendaId).maybeSingle();

  try {
    const { token } = await tokenDeAcesso();
    const publico = (TIPOS_DRIVE_PUBLICOS as readonly string[]).includes(a.data.tipo);
    const pastaSecretaria = await pastaDestinoEmendas(token, { pasta: publico ? "originais" : a.data.tipo === "habilitacao" ? "habilitacao" : "internos", ano: emenda.ano, secretaria: emenda.secretaria_nome });
    if (!pastaSecretaria) return { sucesso: false, erro: "As pastas do Drive ainda não foram preparadas. Peça ao administrador." };

    let nome = nomeDocumento({ tipo: a.data.tipo, numeroEmenda: emenda.numero, ano: emenda.ano, numeroTermo: exec?.numero_termo ?? null, item: a.data.tipo === "habilitacao" ? a.data.itemChave : a.data.tipo === "impedimento" ? (a.data.itemChave?.match(/_p(\d)$/)?.[1] ? `passo ${a.data.itemChave.match(/_p(\d)$/)?.[1]}` : null) : null, sufixo: publico ? "original" : null });
    if (a.data.nomePersonalizado) {
      const base = a.data.nomePersonalizado.replace(/\.pdf$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
      if (base.length < 3) return { sucesso: false, erro: "Nome inválido." };
      nome = `${base}${publico ? " (original)" : ""}.pdf`;
    }
    const { count } = await p.emendas.from("documentos_enviados").select("id", { count: "exact", head: true }).eq("emenda_id", emenda.id).eq("nome", nome);
    if ((count ?? 0) > 0) nome = nomeComData(nome, new Date());

    const urlEnvio = await iniciarEnvio(token, { nome, paiId: pastaSecretaria, mime: a.data.mime, tamanho: a.data.tamanho, origem: await origemDaRequisicao() });
    return { sucesso: true, urlEnvio, nome };
  } catch (e) {
    console.error("[iniciarEnvioDocumento]", e);
    return { sucesso: false, erro: e instanceof Error && !("status" in e) ? e.message : mensagemDoErro(e) };
  }
}

const esquemaFim = z.object({
  emendaId: z.uuid(),
  tipo: z.enum(TIPOS_DRIVE),
  itemChave: z.string().regex(/^[a-z0-9_]{2,40}$/).optional(),
  driveFileId: z.string().regex(/^[A-Za-z0-9_-]{20,80}$/),
  nome: z.string().trim().min(3).max(200),
  /** Data em que o documento foi feito (lida do próprio arquivo e confirmada por quem enviou). */
  dataDocumento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function concluirEnvioDocumento(dados: z.input<typeof esquemaFim>): Promise<Resultado> {
  const a = esquemaFim.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Dados inválidos." };
  const p = await podeEnviar(a.data.emendaId);
  if (!p.ok) return { sucesso: false, erro: p.erro };
  if (a.data.tipo === "prestacao_contas") {
    const bloqueio = await motivoPrestacaoBloqueada(a.data.emendaId);
    if (bloqueio) return { sucesso: false, erro: bloqueio };
  }
  if (a.data.tipo === "atesto") {
    const bloqueio = await motivoAtestoBloqueado(a.data.emendaId);
    if (bloqueio) return { sucesso: false, erro: bloqueio };
  }
  if (a.data.tipo === "habilitacao") {
    const bloqueio = await conferirItemHabilitacao(p.emendas, a.data.emendaId, a.data.itemChave);
    if (bloqueio) return { sucesso: false, erro: bloqueio };
  }
  if (a.data.tipo === "impedimento") {
    const bloqueio = await motivoDocumentoDoPasso(p.emendas, a.data.emendaId, a.data.itemChave);
    if (bloqueio) return { sucesso: false, erro: bloqueio };
  }

  let tamanho: number | null = null;
  let contaEmail: string | null = null;
  try {
    const { token, cfg } = await tokenDeAcesso();
    contaEmail = cfg.conta_email;
    const arquivo = await lerArquivo(token, a.data.driveFileId);
    if (arquivo.trashed || arquivo.mimeType !== "application/pdf") return { sucesso: false, erro: "O arquivo enviado não é um PDF válido." };
    if (arquivo.name !== a.data.nome) return { sucesso: false, erro: "O nome do arquivo no Drive não bate com o envio." };
    tamanho = arquivo.size ? Number(arquivo.size) : null;
  } catch (e) {
    console.error("[concluirEnvioDocumento]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }

  const publico = (TIPOS_DRIVE_PUBLICOS as readonly string[]).includes(a.data.tipo);
  const direto = !publico && ehGestor(p.ctx.perfil) && !COM_CONFERENCIA.includes(a.data.tipo);
  const agora = new Date().toISOString();
  const { error } = await p.emendas.from("documentos_enviados").insert({
    emenda_id: a.data.emendaId,
    tipo: a.data.tipo as TipoDrive,
    item_chave: a.data.tipo === "habilitacao" || a.data.tipo === "impedimento" ? (a.data.itemChave ?? null) : null,
    nome: a.data.nome,
    drive_file_id: a.data.driveFileId,
    pasta: publico ? "originais" : a.data.tipo === "habilitacao" ? "habilitacao" : "internos",
    tamanho,
    conta_email: contaEmail,
    data_documento: a.data.dataDocumento ?? null,
    enviado_por: p.ctx.usuario.id,
    ...(direto ? { status: "aprovado" as const, decidido_por: p.ctx.usuario.id, decidido_em: agora } : {}),
  });
  if (error) {
    console.error("[concluirEnvioDocumento] insert", error);
    return { sucesso: false, erro: error.code === "23505" ? "Este arquivo já foi registrado." : "O arquivo foi para o Drive, mas não foi possível registrar o envio. Avise o administrador." };
  }
  let cadastro: string | null = null;
  if (direto) {
    const r = await ligarAoDrive(p.emendas, a.data.emendaId, a.data.tipo as TipoDrive, a.data.driveFileId, a.data.nome, p.ctx.usuario.id, a.data.tipo === "impedimento" ? (a.data.itemChave ?? null) : null, a.data.dataDocumento ?? null);
    if (!r.sucesso) return r;
    cadastro = await atualizarCadastroPeloDocumento(p.emendas, { emendaId: a.data.emendaId, tipo: a.data.tipo, driveFileId: a.data.driveFileId, usuarioId: p.ctx.usuario.id });
  }
  revalidatePath(`/emendas/${a.data.emendaId}`, "page");
  revalidatePath("/emendas/aprovacoes", "page");
  return { sucesso: true, aviso: direto ? ["Documento enviado e ligado à emenda.", cadastro].filter(Boolean).join(" ") : publico ? "Documento enviado. Aguarda a análise do gestor." : COM_CONFERENCIA.includes(a.data.tipo) ? "Documento enviado. Só fica anexado depois da conferência na tela de Aprovações." : "Documento enviado. Aguarda a aprovação do gestor." };
}

type ClienteEmendas = Awaited<ReturnType<typeof criarClienteEmendas>>;

/** Liga o arquivo à emenda (mesma tabela de sempre), como documento interno. */
/**
 * O atesto da execução direta fecha as contas com a sobra: com tudo o que foi empenhado já pago e valor da emenda maior que o empenhado,
 * anexá-lo registra o saldo não executado na conciliação (some a pendência e o pedido do Financeiro). Nunca falha a ligação do documento.
 */
async function registrarSaldoPeloAtesto(emendas: ClienteEmendas, emendaId: string, usuarioId: string) {
  try {
    const { data: e } = await emendas.from("v_emendas").select("tipo_execucao,valor,empenhado,pago,saldo_registrado").eq("id", emendaId).maybeSingle();
    if (!e || e.tipo_execucao !== "direta") return;
    const valor = Number(e.valor), emp = Number(e.empenhado), pago = Number(e.pago);
    const sobra = Math.round((valor - emp) * 100) / 100;
    if (!(emp > 0 && pago > 0 && pago + 0.005 >= emp && sobra > 0.005)) return;
    if (Number(e.saldo_registrado ?? 0) > 0) return;
    await emendas.from("conciliacoes").upsert({
      id: emendaId,
      saldo_registrado_em: new Date().toISOString().slice(0, 10),
      saldo_valor: sobra,
      saldo_observacao: "Registrado pelo atesto anexado (fecha as contas com a sobra).",
      atualizado_em: new Date().toISOString(),
      atualizado_por: usuarioId,
    });
  } catch (err) {
    console.error("[registrarSaldoPeloAtesto]", err);
  }
}

async function ligarAoDrive(emendas: ClienteEmendas, emendaId: string, tipo: TipoDrive, driveFileId: string, titulo: string, usuarioId: string, itemChave: string | null, dataDocumento: string | null = null): Promise<Resultado & { documentoId?: string }> {
  const { data: criado, error } = await emendas.from("documentos_drive").insert({
    emenda_id: emendaId,
    tipo,
    item_chave: itemChave,
    titulo: titulo || ROTULO_DRIVE[tipo],
    drive_file_id: driveFileId,
    publico: false,
    data_documento: dataDocumento,
    conferido_em: new Date().toISOString(),
    conferido_por: usuarioId,
  }).select("id").maybeSingle();
  if (error && error.code !== "23505") {
    console.error("[ligarAoDrive]", error);
    return { sucesso: false, erro: "O arquivo foi enviado, mas não foi possível ligá-lo à emenda." };
  }
  let documentoId = criado?.id as string | undefined;
  if (!documentoId) {
    const { data: ja } = await emendas.from("documentos_drive").select("id").eq("emenda_id", emendaId).eq("drive_file_id", driveFileId).maybeSingle();
    documentoId = ja?.id as string | undefined;
  }
  // Documento novo na mesma linha: o vigente anterior vai para o histórico (nunca é apagado).
  if (documentoId) await substituirVigentes(emendas, { emendaId, tipo, itemChave, novoId: documentoId });
  if (documentoId && tipo === "atesto") await registrarSaldoPeloAtesto(emendas, emendaId, usuarioId);
  return { sucesso: true, documentoId };
}

const esquemaDecisao = z.object({
  id: z.uuid(),
  decisao: z.enum(["aprovar", "devolver"]),
  motivo: z.string().trim().max(500).optional(),
  /** Dados conferidos da nota fiscal (obrigatórios para aprovar uma nota). */
  nota: z
    .object({
      numero: z.string().trim().min(1).max(40),
      emissao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
      valor: z.number().positive().max(1_000_000_000),
      fornecedor: z.string().trim().min(1).max(200),
      cnpj: z.string().trim().max(20).nullish(),
    })
    .optional(),
});

/**
 * Decide um envio. Só quem analisa (gestor com a permissão). Aprovar vale por enquanto para os internos; os públicos
 * esperam a tela de análise (compressão e tarja). Devolver vale para os dois e exige o motivo.
 */
export async function decidirDocumentoEnviado(dados: z.input<typeof esquemaDecisao>): Promise<Resultado> {
  const a = esquemaDecisao.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Dados inválidos." };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só o gestor decide sobre documentos enviados." };
  const perms = await permissoesDocumentos(ctx.usuario.id, ctx.perfil);
  if (!perms.analisar) return { sucesso: false, erro: "Você não tem permissão para analisar documentos." };

  const emendas = await criarClienteEmendas();
  const { data: env } = await emendas.from("documentos_enviados").select("*").eq("id", a.data.id).maybeSingle();
  if (!env) return { sucesso: false, erro: "Envio não encontrado." };
  if (env.status !== "aguardando") return { sucesso: false, erro: "Este envio já foi decidido." };

  if (a.data.decisao === "devolver" && (a.data.motivo?.length ?? 0) < 5) return { sucesso: false, erro: "Diga o motivo da devolução (pelo menos 5 letras)." };
  if (a.data.decisao === "aprovar" && env.pasta === "originais") return { sucesso: false, erro: "Documento público não se aprova direto: use “Tratar e publicar” para tarjar, comprimir e publicar a cópia." };

  if (a.data.decisao === "aprovar" && env.tipo === "nota_fiscal") {
    if (!a.data.nota) return { sucesso: false, erro: "Confira os dados da nota fiscal antes de aprovar." };
    const impedimento = validarNota(a.data.nota);
    if (impedimento) return { sucesso: false, erro: impedimento };
  }
  if (a.data.decisao === "aprovar" && env.tipo === "atesto") {
    const bloqueio = await motivoAtestoBloqueado(env.emenda_id);
    if (bloqueio) return { sucesso: false, erro: bloqueio };
  }

  const { error } = await emendas
    .from("documentos_enviados")
    .update({ status: a.data.decisao === "aprovar" ? "aprovado" : "devolvido", decidido_por: ctx.usuario.id, decidido_em: new Date().toISOString(), motivo: a.data.decisao === "devolver" ? a.data.motivo : null })
    .eq("id", a.data.id)
    .eq("status", "aguardando");
  if (error) {
    console.error("[decidirDocumentoEnviado]", error);
    return { sucesso: false, erro: "Não foi possível registrar a decisão." };
  }
  let cadastro: string | null = null;
  if (a.data.decisao === "aprovar") {
    const r = await ligarAoDrive(emendas, env.emenda_id, env.tipo, env.drive_file_id, env.nome, ctx.usuario.id, env.item_chave ?? null, env.data_documento ?? null);
    if (!r.sucesso) return r;
    if (env.tipo === "nota_fiscal" && a.data.nota && r.documentoId) {
      const n = a.data.nota;
      const { error: erroNota } = await emendas.from("notas_fiscais").upsert({
        id: r.documentoId,
        emenda_id: env.emenda_id,
        numero: n.numero,
        emissao: n.emissao,
        valor: n.valor,
        fornecedor: n.fornecedor,
        cnpj: n.cnpj ? n.cnpj.replace(/\D/g, "") || null : null,
        conferida_por: ctx.usuario.id,
        conferida_em: new Date().toISOString(),
      });
      if (erroNota) {
        console.error("[decidirDocumentoEnviado] nota", erroNota);
        return { sucesso: false, erro: "A nota foi anexada, mas não foi possível gravar os dados conferidos. Confira-os em Documentação." };
      }
    }
    cadastro = await atualizarCadastroPeloDocumento(emendas, { emendaId: env.emenda_id, tipo: env.tipo, driveFileId: env.drive_file_id, usuarioId: ctx.usuario.id });
  }
  revalidatePath(`/emendas/${env.emenda_id}`, "page");
  revalidatePath("/emendas/aprovacoes", "page");
  return { sucesso: true, aviso: cadastro ?? undefined };
}
