"use server";

import { z } from "zod";

import { SITUACOES_PRESTACAO, validarPrestacao } from "@/lib/emendas/acompanhamento";
import { bancoOficial } from "@/lib/emendas/conformidade";
import { glosaDaLinha, impedimentoDaDecisaoReforcada, podePrestacaoReforcada, registroDaLinha, validarGlosa, validarRegistroContaIrregular, type AcompanhamentoConta, type GlosaDaPrestacao, type RegistroContaIrregular } from "@/lib/emendas/conta-irregular";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { exigirDecisor } from "@/lib/emendas/master";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

type Resultado = { sucesso: true } | { sucesso: false; erro: string };

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");

const esquema = z.object({
  emendaId: z.uuid(),
  situacao: z.enum(SITUACOES_PRESTACAO),
  entregueEm: data.nullish(),
  decisaoEm: data.nullish(),
  observacao: z.string().trim().max(2000).optional(),
  /** Só na prestação reforçada (conta irregular): valor glosado (sem nexo comprovado), explicação e data da devolução ao erário. */
  valorGlosado: z.number().min(0).max(1_000_000_000).nullish(),
  glosaObservacao: z.string().trim().max(2000).nullish(),
  glosaDevolvidaEm: data.nullish(),
});

const COLUNAS_CONTA = "id,conta_irregular_em,conta_irregular_motivo,conta_irregular_conta,conta_irregular_valor,conta_irregular_referencia,valor_glosado,glosa_observacao,glosa_devolvida_em";
const hojeBrasilia = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);

/**
 * Situação da prestação de contas de uma parceria (repasse). Só gestor/admin (mesma regra do encerramento).
 * Aprovada ou rejeitada tira a emenda da aba Acompanhamento; a rejeição exige registrar a devolução e as providências.
 */
export async function salvarPrestacao(dados: z.input<typeof esquema>): Promise<Resultado> {
  const a = esquema.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos." };
  const decisor = await exigirDecisor("registram a situação da prestação de contas");
  if (decisor.erro !== undefined) return { sucesso: false, erro: decisor.erro };
  const v = a.data;
  const impedimento = validarPrestacao({ situacao: v.situacao, entregueEm: v.entregueEm, decisaoEm: v.decisaoEm, observacao: v.observacao });
  if (impedimento) return { sucesso: false, erro: impedimento };

  const emendas = await criarClienteEmendas();
  const { data: em } = await emendas.from("v_emendas").select("tipo_execucao,modalidade").eq("id", v.emendaId).maybeSingle();
  if (!em) return { sucesso: false, erro: "Emenda não encontrada." };
  if (em.tipo_execucao === "direta" || em.modalidade === "direta") return { sucesso: false, erro: "A prestação de contas só existe nas emendas de repasse." };
  const [{ data: enc }, { data: linha }, { count: extratos }] = await Promise.all([
    emendas.from("encerramentos").select("id").eq("id", v.emendaId).maybeSingle(),
    emendas.from("acompanhamentos").select(COLUNAS_CONTA).eq("id", v.emendaId).maybeSingle(),
    emendas.from("documentos_drive").select("id", { count: "exact", head: true }).eq("emenda_id", v.emendaId).eq("tipo", "extratos_integrais").is("substituido_em", null),
  ]);
  // Conta irregular (repasse já pago): a prestação reforçada pode ser acompanhada desde o registro, mesmo sem o encerramento no financeiro.
  const reforcada = !!registroDaLinha(linha as AcompanhamentoConta | null);
  if (!enc && !reforcada) return { sucesso: false, erro: "Encerre o repasse na aba Financeiro antes de registrar a prestação de contas." };

  const atual = glosaDaLinha(linha as AcompanhamentoConta | null);
  const glosa: GlosaDaPrestacao = {
    valor: v.valorGlosado === undefined ? atual.valor : v.valorGlosado,
    observacao: v.glosaObservacao === undefined ? atual.observacao : (v.glosaObservacao || null),
    devolvidaEm: v.glosaDevolvidaEm === undefined ? atual.devolvidaEm : (v.glosaDevolvidaEm || null),
  };
  if (reforcada) {
    const erroGlosa = validarGlosa(glosa);
    if (erroGlosa) return { sucesso: false, erro: erroGlosa };
    if (v.situacao === "aprovada" || v.situacao === "rejeitada") {
      const bloqueio = impedimentoDaDecisaoReforcada({ reforcada, extratosAnexados: (extratos ?? 0) > 0, glosa });
      if (bloqueio) return { sucesso: false, erro: bloqueio };
    }
  }

  const { error } = await emendas.from("acompanhamentos").upsert({
    id: v.emendaId,
    prestacao_situacao: v.situacao,
    prestacao_entregue_em: v.situacao === "pendente" ? null : (v.entregueEm ?? null),
    prestacao_decisao_em: v.situacao === "aprovada" || v.situacao === "rejeitada" ? (v.decisaoEm ?? null) : null,
    prestacao_observacao: v.observacao || null,
    definida_por: decisor.ctx.usuario.id,
    atualizado_em: new Date().toISOString(),
    ...(reforcada ? { valor_glosado: glosa.valor, glosa_observacao: glosa.observacao, glosa_devolvida_em: glosa.devolvidaEm } : {}),
  });
  if (error) {
    console.error("[salvarPrestacao]", error);
    return { sucesso: false, erro: "Não foi possível gravar a prestação de contas. Tente novamente." };
  }
  revalidatePath("/emendas/acompanhamento");
  revalidatePath(`/emendas/${v.emendaId}`, "page");
  return { sucesso: true };
}

export type PrestacaoDaEmenda = {
  encerrada: boolean;
  situacao: (typeof SITUACOES_PRESTACAO)[number];
  entregueEm: string | null;
  decisaoEm: string | null;
  observacao: string | null;
  inicio: string | null;
  fim: string | null;
  podeDecidir: boolean;
  /** Conta irregular registrada (saída B) e o que a prestação reforçada exige. */
  contaIrregular: RegistroContaIrregular | null;
  glosa: GlosaDaPrestacao;
  extratosAnexados: boolean;
};

export type SituacaoContaIrregular = {
  /** Conta fora de banco oficial (é o que dá origem ao caso). */
  contaForaDeBancoOficial: boolean;
  conta: string | null;
  podeRegistrar: boolean;
  /** Por que ainda não vale a saída B (há valor a repassar) ou null. */
  motivoNaoPode: string | null;
  registro: RegistroContaIrregular | null;
  /** Quem pode registrar/desfazer: qualquer gestor. */
  podeDecidir: boolean;
};

/** Leitura sob a RLS de quem pede, para o bloco "Prestação de contas" do detalhe da emenda. */
export async function obterPrestacao(emendaId: string): Promise<PrestacaoDaEmenda | null> {
  if (!z.uuid().safeParse(emendaId).success) return null;
  const { obterContextoEmendas } = await import("@/lib/emendas/dados");
  const { ehGestor } = await import("@/lib/emendas/regras");
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return null;
  const emendas = await criarClienteEmendas();
  const [enc, ac, ex, extratos] = await Promise.all([
    emendas.from("encerramentos").select("id").eq("id", emendaId).maybeSingle(),
    emendas.from("acompanhamentos").select(`prestacao_situacao,prestacao_entregue_em,prestacao_decisao_em,prestacao_observacao,${COLUNAS_CONTA}`).eq("id", emendaId).maybeSingle(),
    emendas.from("execucao").select("vigencia_inicio,vigencia_fim,inicio_previsto,termino_previsto").eq("id", emendaId).maybeSingle(),
    emendas.from("documentos_drive").select("id", { count: "exact", head: true }).eq("emenda_id", emendaId).eq("tipo", "extratos_integrais").is("substituido_em", null),
  ]);
  const linhaConta = ac.data ? ({ ...ac.data, id: emendaId } as unknown as AcompanhamentoConta) : null;
  return {
    encerrada: !!enc.data || !!registroDaLinha(linhaConta),
    contaIrregular: registroDaLinha(linhaConta),
    glosa: glosaDaLinha(linhaConta),
    extratosAnexados: (extratos.count ?? 0) > 0,
    situacao: (ac.data?.prestacao_situacao as PrestacaoDaEmenda["situacao"] | undefined) ?? "pendente",
    entregueEm: ac.data?.prestacao_entregue_em ?? null,
    decisaoEm: ac.data?.prestacao_decisao_em ?? null,
    observacao: ac.data?.prestacao_observacao ?? null,
    inicio: ex.data?.vigencia_inicio ?? ex.data?.inicio_previsto ?? null,
    fim: ex.data?.vigencia_fim ?? ex.data?.termino_previsto ?? null,
    podeDecidir: ehGestor(ctx.perfil),
  };
}

const esquemaRegistro = z.object({
  emendaId: z.uuid(),
  motivo: z.string().trim().min(1).max(2000),
  referencia: z.string().trim().max(500).optional(),
});

/** O que a tela precisa para oferecer (ou não) a saída "prestação de contas reforçada" da conta em banco não oficial. */
export async function obterSituacaoContaIrregular(emendaId: string): Promise<SituacaoContaIrregular | null> {
  if (!z.uuid().safeParse(emendaId).success) return null;
  const { obterContextoEmendas } = await import("@/lib/emendas/dados");
  const { ehGestor } = await import("@/lib/emendas/regras");
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return null;
  const emendas = await criarClienteEmendas();
  const [em, ex, ac] = await Promise.all([
    emendas.from("v_emendas").select("valor,empenhado,pago,situacao_encerramento,saldo_registrado,anulacao_solicitada,tipo_execucao,modalidade").eq("id", emendaId).maybeSingle(),
    emendas.from("execucao").select("conta_bancaria").eq("id", emendaId).maybeSingle(),
    emendas.from("acompanhamentos").select(COLUNAS_CONTA).eq("id", emendaId).maybeSingle(),
  ]);
  if (!em.data || em.data.tipo_execucao === "direta" || em.data.modalidade === "direta") return null;
  const conta = ex.data?.conta_bancaria ?? null;
  const fin = podePrestacaoReforcada(em.data as never);
  return {
    contaForaDeBancoOficial: bancoOficial(conta) === false,
    conta,
    podeRegistrar: fin.pode,
    motivoNaoPode: fin.motivo,
    registro: registroDaLinha(ac.data as AcompanhamentoConta | null),
    podeDecidir: ehGestor(ctx.perfil),
  };
}

/**
 * Saída B da conta em banco não oficial: o repasse já foi todo pago, então não há termo novo nem conta nova a fazer; a entidade presta
 * contas do valor recebido (extratos integrais, glosa do que não tiver nexo). Qualquer gestor registra (decisão do dono, 14/12/2026);
 * o servidor refaz a conferência financeira e fica tudo na auditoria.
 */
export async function registrarContaIrregular(dados: z.input<typeof esquemaRegistro>): Promise<Resultado> {
  const a = esquemaRegistro.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos." };
  const { obterContextoEmendas } = await import("@/lib/emendas/dados");
  const { ehGestor } = await import("@/lib/emendas/regras");
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só gestor registra a conta irregular." };
  const hoje = hojeBrasilia();
  const invalido = validarRegistroContaIrregular({ motivo: a.data.motivo, em: hoje, hoje });
  if (invalido) return { sucesso: false, erro: invalido };

  const situacao = await obterSituacaoContaIrregular(a.data.emendaId);
  if (!situacao) return { sucesso: false, erro: "A prestação reforçada só existe nas emendas de repasse." };
  if (!situacao.contaForaDeBancoOficial) return { sucesso: false, erro: "A conta cadastrada é de banco oficial: não há irregularidade a tratar." };
  if (!situacao.podeRegistrar) return { sucesso: false, erro: situacao.motivoNaoPode ?? "Ainda há valor a repassar." };
  if (situacao.registro) return { sucesso: false, erro: "Esta emenda já está com a prestação de contas reforçada." };

  const emendas = await criarClienteEmendas();
  const { data: em } = await emendas.from("v_emendas").select("pago").eq("id", a.data.emendaId).maybeSingle();
  const { error } = await emendas.from("acompanhamentos").upsert({
    id: a.data.emendaId,
    conta_irregular_em: hoje,
    conta_irregular_por: ctx.usuario.id,
    conta_irregular_motivo: a.data.motivo,
    conta_irregular_conta: situacao.conta,
    conta_irregular_valor: em?.pago ?? null,
    conta_irregular_referencia: a.data.referencia || null,
  });
  if (error) {
    console.error("[registrarContaIrregular]", error);
    return { sucesso: false, erro: "Não foi possível registrar. Tente novamente." };
  }
  revalidatePath("/emendas/acompanhamento");
  revalidatePath("/emendas/pendencias");
  revalidatePath(`/emendas/${a.data.emendaId}`, "page");
  return { sucesso: true };
}

/** Desfaz o registro (a conta volta a ser pendência comum). Só enquanto a prestação não foi decidida. */
export async function desfazerContaIrregular(emendaId: string): Promise<Resultado> {
  if (!z.uuid().safeParse(emendaId).success) return { sucesso: false, erro: "Emenda inválida." };
  const { obterContextoEmendas } = await import("@/lib/emendas/dados");
  const { ehGestor } = await import("@/lib/emendas/regras");
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só gestor desfaz o registro." };
  const emendas = await criarClienteEmendas();
  const { data: ac } = await emendas.from("acompanhamentos").select("prestacao_situacao,valor_glosado").eq("id", emendaId).maybeSingle();
  if (!ac) return { sucesso: false, erro: "Esta emenda não tem registro de conta irregular." };
  if (ac.prestacao_situacao === "aprovada" || ac.prestacao_situacao === "rejeitada") return { sucesso: false, erro: "A prestação de contas já foi decidida; o registro fica como está." };
  if (Number(ac.valor_glosado ?? 0) > 0) return { sucesso: false, erro: "Há glosa apurada: remova-a antes de desfazer o registro." };
  const { error } = await emendas.from("acompanhamentos").update({
    conta_irregular_em: null,
    conta_irregular_por: null,
    conta_irregular_motivo: null,
    conta_irregular_conta: null,
    conta_irregular_valor: null,
    conta_irregular_referencia: null,
  }).eq("id", emendaId);
  if (error) {
    console.error("[desfazerContaIrregular]", error);
    return { sucesso: false, erro: "Não foi possível desfazer. Tente novamente." };
  }
  revalidatePath("/emendas/acompanhamento");
  revalidatePath("/emendas/pendencias");
  revalidatePath(`/emendas/${emendaId}`, "page");
  return { sucesso: true };
}
