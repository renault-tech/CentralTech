"use server";

import { z } from "zod";

import { obterContextoEmendas } from "@/lib/emendas/dados";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { addDias } from "@/lib/emendas/impedimentos";
import { reunirDadosOficio } from "@/lib/emendas/oficio-dados";
import { passosAnexados } from "@/lib/emendas/impedimentos-servidor";
import { lerConfigImpedimentos } from "@/lib/emendas/config-impedimentos";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

type Resultado = { sucesso: true; aviso?: string } | { sucesso: false; erro: string };

const hojeBrasilia = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");

const esquemaDiligencia = z.object({
  impedimentoId: z.uuid(),
  emendaId: z.uuid(),
  data,
  descricao: z.string().trim().min(5, "Descreva a diligência (mínimo 5 caracteres)").max(2000),
});

/** Registra uma diligência feita para sanar o impedimento (quem pediu o quê, a quem, quando). Quem edita a emenda pode registrar. */
export async function registrarDiligencia(dados: z.input<typeof esquemaDiligencia>): Promise<Resultado> {
  const a = esquemaDiligencia.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return { sucesso: false, erro: "Sem acesso ao módulo." };
  const db = await criarClienteEmendas();
  const { error } = await db.from("impedimento_diligencias").insert({ impedimento_id: a.data.impedimentoId, data: a.data.data, descricao: a.data.descricao, usuario_id: ctx.usuario.id });
  if (error) {
    console.error("[registrarDiligencia]", error);
    return { sucesso: false, erro: "Não foi possível registrar a diligência (confira se você pode editar esta emenda)." };
  }
  revalidatePath(`/emendas/${a.data.emendaId}`, "page");
  return { sucesso: true };
}

const esquemaNaoRegularizado = z.object({
  id: z.uuid(),
  emendaId: z.uuid(),
  motivo: z.string().trim().min(10, "Explique por que não foi possível regularizar (mínimo 10 caracteres)").max(2000),
});

/** Só o gestor decide que não há mais como regularizar: dali em diante falta o ofício à Câmara. */
export async function marcarNaoRegularizado(dados: z.input<typeof esquemaNaoRegularizado>): Promise<Resultado> {
  const a = esquemaNaoRegularizado.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só o gestor decide que o impedimento não foi regularizado." };
  const db = await criarClienteEmendas();
  const { data: linhas, error } = await db
    .from("impedimentos")
    .update({ situacao: "nao_regularizado", nao_regularizado_em: hojeBrasilia(), nao_regularizado_motivo: a.data.motivo })
    .eq("id", a.data.id)
    .eq("situacao", "em_regularizacao")
    .is("resolvido_em", null)
    .select("id");
  if (error) {
    console.error("[marcarNaoRegularizado]", error);
    return { sucesso: false, erro: "Não foi possível gravar." };
  }
  if (!linhas?.length) return { sucesso: false, erro: "Este impedimento não está mais em regularização." };
  revalidatePath(`/emendas/${a.data.emendaId}`, "page");
  return { sucesso: true, aviso: "Marcado como não regularizado. Agora gere o ofício à Câmara." };
}

const esquemaOficio = z.object({
  id: z.uuid(),
  emendaId: z.uuid(),
  /** Número do ofício, digitado por quem gera (a numeração oficial é da Secretaria). */
  numero: z.number().int("Informe o número do ofício.").min(1, "Informe o número do ofício.").max(99999, "Número do ofício inválido."),
  /** Texto dos documentos dos passos 1 a 3, lido no navegador (com OCR quando o PDF é digitalizado). Só serve para extrair fatos. */
  textos: z.object({ p1: z.string().max(80000).optional(), p2: z.string().max(80000).optional(), p3: z.string().max(80000).optional() }).optional(),
  /** Só na correção manual: sem isso, fundamento, enquadramento e tratamento saem dos documentos e do cadastro. */
  ajuste: z
    .object({
      vereadora: z.boolean(),
      fundamento: z.string().trim().min(20, "Descreva o impedimento (mínimo 20 caracteres).").max(3000, "Texto longo demais (máximo 3.000 caracteres)."),
      enquadramento: z.string().trim().min(5, "Informe o enquadramento legal.").max(600, "Enquadramento longo demais (máximo 600 caracteres)."),
    })
    .optional(),
});

/** Próximo número livre do ano, só como sugestão para a caixa de preenchimento (o gestor digita o número oficial). */
export async function sugerirNumeroOficio(): Promise<number> {
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return 1;
  const db = await criarClienteEmendas();
  const ano = Number(hojeBrasilia().slice(0, 4));
  const { data: ult } = await db.from("impedimentos").select("oficio_numero").eq("oficio_ano", ano).not("oficio_numero", "is", null).order("oficio_numero", { ascending: false }).limit(1).maybeSingle();
  return (ult?.oficio_numero ?? 0) + 1;
}

/**
 * Gera o ofício final do impedimento (modelo padrão à Câmara): grava o número digitado, a data de hoje, o fundamento e o
 * enquadramento, e conta o prazo previsto para a ciência do vereador. Só o gestor, só para impedimento não regularizado e com o
 * parecer da Procuradoria (passo 3) anexado. Chamar de novo CORRIGE os dados do ofício (número, texto), enquanto o ofício
 * assinado (passo 5) não foi anexado; a data de emissão se mantém. O PDF é regerado a qualquer hora.
 */
export async function emitirOficioImpedimento(dados: z.input<typeof esquemaOficio>): Promise<Resultado & { numero?: number; ano?: number; avisos?: string[] }> {
  const a = esquemaOficio.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos." };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só o gestor emite o ofício." };
  const db = await criarClienteEmendas();
  const { data: imp } = await db.from("impedimentos").select("id,situacao,resolvido_em,oficio_numero,oficio_ano").eq("id", a.data.id).eq("emenda_id", a.data.emendaId).maybeSingle();
  if (!imp) return { sucesso: false, erro: "Impedimento não encontrado." };
  if (imp.resolvido_em || imp.situacao !== "nao_regularizado") return { sucesso: false, erro: "O ofício só é emitido para impedimento não regularizado." };
  // Passo 4 do processo: o ofício só sai depois do parecer da Procuradoria (passo 3).
  const anexados = await passosAnexados(db, a.data.emendaId, a.data.id.replace(/-/g, ""));
  if (!anexados.has(3)) return { sucesso: false, erro: "Anexe o parecer da Procuradoria (passo 3) antes de gerar o ofício." };
  const jaEmitido = imp.oficio_numero != null;
  if (jaEmitido && anexados.has(5)) return { sucesso: false, erro: "O ofício assinado já foi anexado: os dados do ofício não podem mais ser alterados." };

  // Tudo o que não é o número sai dos documentos do impedimento e do cadastro (sem digitação), a não ser numa correção manual.
  const auto = a.data.ajuste ? null : await reunirDadosOficio(db, a.data.emendaId, a.data.id, a.data.textos);
  if (!a.data.ajuste && !auto) return { sucesso: false, erro: "Não consegui reunir os dados do impedimento." };
  const dadosTexto = a.data.ajuste ?? { fundamento: auto!.fundamento, enquadramento: auto!.enquadramento, vereadora: auto!.vereadora };

  const hoje = hojeBrasilia();
  const ano = jaEmitido ? (imp.oficio_ano ?? Number(hoje.slice(0, 4))) : Number(hoje.slice(0, 4));
  const cfg = await lerConfigImpedimentos();
  const campos = {
    oficio_numero: a.data.numero,
    oficio_ano: ano,
    oficio_fundamento: dadosTexto.fundamento,
    oficio_enquadramento: dadosTexto.enquadramento,
    oficio_vereadora: dadosTexto.vereadora,
    ...(jaEmitido ? {} : { oficio_emitido_em: hoje, oficio_prazo_resposta: addDias(hoje, cfg.prazoRespostaVereador) }),
  };
  const consulta = db.from("impedimentos").update(campos).eq("id", a.data.id);
  const { data: linhas, error } = await (jaEmitido ? consulta : consulta.is("oficio_numero", null)).select("id");
  if (error) {
    if (error.code === "23505") return { sucesso: false, erro: `Já existe o ofício nº ${a.data.numero}/${ano} em outro impedimento. Confira o número.` };
    console.error("[emitirOficioImpedimento]", error);
    return { sucesso: false, erro: "Não foi possível gravar o ofício." };
  }
  if (!linhas?.length) return { sucesso: false, erro: "Não foi possível gravar o ofício (confira se ele já não foi emitido)." };
  revalidatePath(`/emendas/${a.data.emendaId}`, "page");
  return { sucesso: true, numero: a.data.numero, ano, avisos: auto?.avisos ?? [] };
}

const esquemaProtocolo = z.object({
  id: z.uuid(),
  emendaId: z.uuid(),
  protocolo: z.string().trim().max(60, "Protocolo longo demais (máximo 60 caracteres).").optional(),
  data: data.or(z.literal("")).optional(),
});

/** Registra (ou limpa) o número de protocolo do ofício na Câmara. Só o gestor, depois de o ofício ser gerado. */
export async function registrarProtocoloCamara(dados: z.input<typeof esquemaProtocolo>): Promise<Resultado> {
  const a = esquemaProtocolo.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos." };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só o gestor registra o protocolo da Câmara." };
  const db = await criarClienteEmendas();
  const protocolo = a.data.protocolo || null;
  const { data: linhas, error } = await db
    .from("impedimentos")
    .update({ protocolo_camara: protocolo, protocolo_camara_em: protocolo ? a.data.data || null : null })
    .eq("id", a.data.id)
    .eq("emenda_id", a.data.emendaId)
    .not("oficio_numero", "is", null)
    .select("id");
  if (error) {
    console.error("[registrarProtocoloCamara]", error);
    return { sucesso: false, erro: "Não foi possível gravar o protocolo." };
  }
  if (!linhas?.length) return { sucesso: false, erro: "Gere o ofício antes de registrar o protocolo da Câmara." };
  revalidatePath(`/emendas/${a.data.emendaId}`, "page");
  return { sucesso: true };
}

const dias = z.number().int().min(1, "Use de 1 a 365 dias.").max(365, "Use de 1 a 365 dias.").nullable();
const esquemaConfig = z.object({
  prazoTecnico: dias,
  prazoLegal: dias,
  prazoRecusa: dias,
  prazoRespostaVereador: z.number().int().min(1, "Use de 1 a 365 dias.").max(365, "Use de 1 a 365 dias."),
  setorNome: z.string().trim().min(3, "Informe o nome do setor.").max(120),
  cargoSignatario: z.string().trim().min(3, "Informe o cargo que assina.").max(160),
  fundamento: z.string().trim().max(1500).nullable(),
});

export async function salvarConfigImpedimentos(dados: z.input<typeof esquemaConfig>): Promise<Resultado> {
  const a = esquemaConfig.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos." };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só gestores alteram esta configuração." };
  const db = await criarClienteEmendas();
  const { error } = await db
    .from("config_impedimentos")
    .update({
      prazo_tecnico: a.data.prazoTecnico,
      prazo_legal: a.data.prazoLegal,
      prazo_recusa: a.data.prazoRecusa,
      prazo_resposta_vereador: a.data.prazoRespostaVereador,
      setor_nome: a.data.setorNome,
      cargo_signatario: a.data.cargoSignatario,
      fundamento: a.data.fundamento || null,
      atualizado_em: new Date().toISOString(),
      atualizado_por: ctx.usuario.id,
    })
    .eq("id", 1);
  if (error) {
    console.error("[salvarConfigImpedimentos]", error);
    return { sucesso: false, erro: "Não foi possível salvar. Tente novamente." };
  }
  revalidatePath("/emendas/configuracoes/impedimentos");
  return { sucesso: true };
}

const esquemaEdicao = z.object({
  id: z.uuid(),
  emendaId: z.uuid(),
  tipo: z.enum(["tecnico", "legal", "recusa"]),
  /** Novo prazo de regularização (só enquanto está em regularização). Vazio mantém o atual. */
  prazoRegularizacao: data.or(z.literal("")).optional(),
});

/** Corrige o tipo do impedimento e o prazo de regularização (ex.: era "legal" mas foi desistência da entidade). Só o gestor, antes do ofício. */
export async function editarImpedimento(dados: z.input<typeof esquemaEdicao>): Promise<Resultado> {
  const a = esquemaEdicao.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só o gestor edita o impedimento." };
  const db = await criarClienteEmendas();
  const campos = { tipo: a.data.tipo, ...(a.data.prazoRegularizacao ? { prazo_regularizacao: a.data.prazoRegularizacao } : {}) };
  const { data: linhas, error } = await db.from("impedimentos").update(campos).eq("id", a.data.id).is("resolvido_em", null).is("oficio_emitido_em", null).select("id");
  if (error) {
    console.error("[editarImpedimento]", error);
    return { sucesso: false, erro: "Não foi possível gravar a alteração." };
  }
  if (!linhas?.length) return { sucesso: false, erro: "Este impedimento já foi resolvido ou já tem ofício emitido: não dá mais para editar." };
  revalidatePath(`/emendas/${a.data.emendaId}`, "page");
  return { sucesso: true };
}
