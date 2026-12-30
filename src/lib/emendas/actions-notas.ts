"use server";

import { z } from "zod";

import { tokenDeAcesso } from "@/lib/documentos/config";
import { baixar } from "@/lib/documentos/google";
import { obterContextoEmendas, podeEditarSecretaria, regrasDoAno } from "@/lib/emendas/dados";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { lerNotaFiscalDoTexto, podeGerarAtesto, validarNota, type NotaConferida, type NotaLida } from "@/lib/emendas/nota-fiscal";
import { tipoDaEmenda } from "@/lib/emendas/fases";
import { ehGestor } from "@/lib/emendas/regras";
import { excedeuLimite, ipDoCliente } from "@/lib/seguranca/limite-requisicoes";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

/**
 * Notas fiscais da execução direta: o servidor lê o TEXTO do PDF no Drive e PROPÕE os campos; o gestor confere e confirma
 * (`confirmarNotaFiscal`). O atesto só usa dados confirmados. O arquivo nunca é copiado para o banco.
 */

export type NotaDaEmenda = { documentoId: string; titulo: string; conferida: NotaConferida | null };
export type EstadoNotas = { direta: boolean; /** Quando o atesto foi gerado (ISO), ou null. */ atestoGeradoEm: string | null; /** A pessoa pode gerar/desfazer o atesto desta emenda. */ podeGerarAtesto: boolean; podeConferir: boolean; notas: NotaDaEmenda[]; podeGerar: boolean; exigeNotas: boolean; motivo: string | null; valorEmenda: number; empenhado: number; pago: number };

const LIMITE_BYTES = 10 * 1024 * 1024;

export async function listarNotasDaEmenda(emendaId: string): Promise<EstadoNotas | null> {
  if (!z.uuid().safeParse(emendaId).success) return null;
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return null;
  const db = await criarClienteEmendas();
  const [em, docs, notas, ex] = await Promise.all([
    db.from("v_emendas").select("tipo_execucao,modalidade,valor,empenhado,pago,ano,secretaria_id").eq("id", emendaId).maybeSingle(),
    db.from("documentos_drive").select("id,titulo").eq("emenda_id", emendaId).eq("tipo", "nota_fiscal").order("criado_em"),
    db.from("notas_fiscais").select("id,numero,emissao,valor,fornecedor,cnpj").eq("emenda_id", emendaId),
    db.from("execucao").select("atesto_gerado_em").eq("id", emendaId).maybeSingle(),
  ]);
  if (!em.data) return null;
  const direta = tipoDaEmenda({ tipo_execucao: em.data.tipo_execucao, modalidade: em.data.modalidade } as never) === "direta";
  const conf = new Map((notas.data ?? []).map((n) => [n.id as string, { id: n.id as string, numero: n.numero as string, emissao: n.emissao as string, valor: Number(n.valor), fornecedor: n.fornecedor as string, cnpj: (n.cnpj as string | null) ?? null } satisfies NotaConferida]));
  const lista: NotaDaEmenda[] = (docs.data ?? []).map((d) => ({ documentoId: d.id as string, titulo: String(d.titulo), conferida: conf.get(d.id as string) ?? null }));
  const confs = lista.filter((n) => n.conferida);
  const exigeNotas = (await regrasDoAno(Number(em.data.ano))).exige_notas_atesto;
  const estado = podeGerarAtesto(lista.length, confs.length, { totalNotas: confs.reduce((t, n) => t + (n.conferida?.valor ?? 0), 0), pago: Number(em.data.pago ?? 0), empenhado: Number(em.data.empenhado ?? 0) }, exigeNotas);
  return { direta, atestoGeradoEm: (ex.data?.atesto_gerado_em as string | null) ?? null, podeGerarAtesto: ehGestor(ctx.perfil) || podeEditarSecretaria(ctx, em.data.secretaria_id as string), podeConferir: ehGestor(ctx.perfil), notas: lista, podeGerar: estado.pode, exigeNotas, motivo: estado.motivo, valorEmenda: Number(em.data.valor ?? 0), empenhado: Number(em.data.empenhado ?? 0), pago: Number(em.data.pago ?? 0) };
}

export type LeituraNota = { sucesso: true; semTexto: boolean; nota: NotaLida } | { sucesso: false; erro: string };

async function lerNotaDoDrive(driveFileId: string): Promise<LeituraNota> {
  try {
    const { token } = await tokenDeAcesso();
    const r = await baixar(token, driveFileId);
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > LIMITE_BYTES) return { sucesso: false, erro: "O arquivo é grande demais para ler (limite de 10 MB). Preencha os dados à mão." };
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: true });
    const texto = Array.isArray(text) ? text.join("\n") : text;
    if (texto.replace(/\s/g, "").length < 20) return { sucesso: true, semTexto: true, nota: { numero: null, emissao: null, valor: null, fornecedor: null, cnpj: null } };
    return { sucesso: true, semTexto: false, nota: lerNotaFiscalDoTexto(texto) };
  } catch (e) {
    console.error("[lerNotaFiscal]", e);
    return { sucesso: false, erro: "Não consegui ler esta nota. Preencha os dados à mão." };
  }
}

/** Baixa a nota do Drive, lê o texto e propõe os campos. Só quem pode conferir (gestor). */
export async function lerNotaFiscal(documentoId: string): Promise<LeituraNota> {
  if (!z.uuid().safeParse(documentoId).success) return { sucesso: false, erro: "Documento inválido." };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só gestores conferem as notas fiscais." };
  if (await excedeuLimite("emendas-ler-nota-fiscal", await ipDoCliente(), 30, 300)) return { sucesso: false, erro: "Muitas leituras seguidas. Aguarde alguns minutos." };
  const db = await criarClienteEmendas();
  const { data: d } = await db.from("documentos_drive").select("drive_file_id,tipo").eq("id", documentoId).maybeSingle();
  if (!d || d.tipo !== "nota_fiscal") return { sucesso: false, erro: "Nota fiscal não encontrada." };
  return lerNotaDoDrive(d.drive_file_id as string);
}

/** Mesma leitura, para uma nota enviada que ainda espera a conferência na tela de Aprovações. */
export async function lerNotaFiscalDoEnvio(envioId: string): Promise<LeituraNota> {
  if (!z.uuid().safeParse(envioId).success) return { sucesso: false, erro: "Envio inválido." };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só gestores conferem as notas fiscais." };
  if (await excedeuLimite("emendas-ler-nota-fiscal", await ipDoCliente(), 30, 300)) return { sucesso: false, erro: "Muitas leituras seguidas. Aguarde alguns minutos." };
  const db = await criarClienteEmendas();
  const { data: d } = await db.from("documentos_enviados").select("drive_file_id,tipo,status").eq("id", envioId).maybeSingle();
  if (!d || d.tipo !== "nota_fiscal" || d.status !== "aguardando") return { sucesso: false, erro: "Nota fiscal não encontrada." };
  return lerNotaDoDrive(d.drive_file_id as string);
}

const esquema = z.object({
  documentoId: z.uuid(),
  numero: z.string().trim().min(1).max(40),
  emissao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  valor: z.number().positive().max(1_000_000_000),
  fornecedor: z.string().trim().min(1).max(200),
  cnpj: z.string().trim().max(20).nullish(),
});

export async function confirmarNotaFiscal(dados: z.input<typeof esquema>): Promise<{ sucesso: true } | { sucesso: false; erro: string }> {
  const a = esquema.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos." };
  const v = a.data;
  const impedimento = validarNota(v);
  if (impedimento) return { sucesso: false, erro: impedimento };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só gestores conferem as notas fiscais." };
  const db = await criarClienteEmendas();
  const { data: d } = await db.from("documentos_drive").select("emenda_id,tipo").eq("id", v.documentoId).maybeSingle();
  if (!d || d.tipo !== "nota_fiscal") return { sucesso: false, erro: "Nota fiscal não encontrada." };
  const { error } = await db.from("notas_fiscais").upsert({
    id: v.documentoId,
    emenda_id: d.emenda_id as string,
    numero: v.numero,
    emissao: v.emissao,
    valor: v.valor,
    fornecedor: v.fornecedor,
    cnpj: v.cnpj ? v.cnpj.replace(/\D/g, "") || null : null,
    conferida_por: ctx.usuario.id,
    conferida_em: new Date().toISOString(),
  });
  if (error) {
    console.error("[confirmarNotaFiscal]", error);
    return { sucesso: false, erro: "Não foi possível gravar os dados da nota. Tente novamente." };
  }
  revalidatePath(`/emendas/${d.emenda_id}`, "page");
  return { sucesso: true };
}

/** Para a conferência na tela de Aprovações: o que já foi conferido nesta emenda e o valor dela, para avisar se o total das notas não bate. */
export async function contextoNotasDoEnvio(envioId: string): Promise<{ sucesso: true; jaConferido: number; valorEmenda: number; empenhado: number; pago: number } | { sucesso: false }> {
  if (!z.uuid().safeParse(envioId).success) return { sucesso: false };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false };
  const db = await criarClienteEmendas();
  const { data: env } = await db.from("documentos_enviados").select("emenda_id,tipo").eq("id", envioId).maybeSingle();
  if (!env || (env.tipo !== "nota_fiscal" && env.tipo !== "atesto")) return { sucesso: false };
  const [em, notas] = await Promise.all([
    db.from("v_emendas").select("valor,empenhado,pago").eq("id", env.emenda_id).maybeSingle(),
    db.from("notas_fiscais").select("valor").eq("emenda_id", env.emenda_id),
  ]);
  if (!em.data) return { sucesso: false };
  return { sucesso: true, jaConferido: (notas.data ?? []).reduce((s, n) => s + Number(n.valor), 0), valorEmenda: Number(em.data.valor ?? 0), empenhado: Number(em.data.empenhado ?? 0), pago: Number(em.data.pago ?? 0) };
}

/**
 * Marca que o atesto foi gerado (`gerado = true`) ou desfaz a marca. Só depois de gerado o atesto assinado pode ser anexado;
 * desfazer volta ao botão de gerar (para gerar de novo, se algo mudou). Quem edita a emenda faz; gerar só vale quando o atesto pode ser gerado.
 */
export async function marcarAtestoGerado(emendaId: string, gerado: boolean): Promise<{ sucesso: true } | { sucesso: false; erro: string }> {
  if (!z.uuid().safeParse(emendaId).success) return { sucesso: false, erro: "Emenda inválida." };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return { sucesso: false, erro: "Sem acesso ao módulo." };
  const estado = await listarNotasDaEmenda(emendaId);
  if (!estado) return { sucesso: false, erro: "Emenda não encontrada." };
  if (!estado.direta) return { sucesso: false, erro: "O atesto vale só para emendas de execução direta." };
  if (!estado.podeGerarAtesto) return { sucesso: false, erro: "Sem permissão para gerar o atesto desta emenda." };
  if (gerado && !estado.podeGerar) return { sucesso: false, erro: estado.motivo ?? "O atesto ainda não pode ser gerado." };
  if (!gerado && estado.atestoGeradoEm) {
    const db = await criarClienteEmendas();
    const [{ data: docs }, { data: env }] = await Promise.all([
      db.from("documentos_drive").select("id").eq("emenda_id", emendaId).eq("tipo", "atesto").limit(1),
      db.from("documentos_enviados").select("id").eq("emenda_id", emendaId).eq("tipo", "atesto").eq("status", "aguardando").limit(1),
    ]);
    if ((docs?.length ?? 0) > 0 || (env?.length ?? 0) > 0) return { sucesso: false, erro: "Já há um atesto anexado ou aguardando análise: remova-o antes de desfazer." };
  }
  const db = await criarClienteEmendas();
  const { error } = await db.from("execucao").upsert({ id: emendaId, atesto_gerado_em: gerado ? new Date().toISOString() : null, atualizado_em: new Date().toISOString(), atualizado_por: ctx.usuario.id });
  if (error) {
    console.error("[marcarAtestoGerado]", error);
    return { sucesso: false, erro: "Não consegui registrar. Tente de novo." };
  }
  revalidatePath(`/emendas/${emendaId}`);
  return { sucesso: true };
}
