"use server";

import { z } from "zod";

import { SITUACOES_PRESTACAO, validarPrestacao } from "@/lib/emendas/acompanhamento";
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
});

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
  const { data: enc } = await emendas.from("encerramentos").select("id").eq("id", v.emendaId).maybeSingle();
  if (!enc) return { sucesso: false, erro: "Encerre o repasse na aba Financeiro antes de registrar a prestação de contas." };

  const { error } = await emendas.from("acompanhamentos").upsert({
    id: v.emendaId,
    prestacao_situacao: v.situacao,
    prestacao_entregue_em: v.situacao === "pendente" ? null : (v.entregueEm ?? null),
    prestacao_decisao_em: v.situacao === "aprovada" || v.situacao === "rejeitada" ? (v.decisaoEm ?? null) : null,
    prestacao_observacao: v.observacao || null,
    definida_por: decisor.ctx.usuario.id,
    atualizado_em: new Date().toISOString(),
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
};

/** Leitura sob a RLS de quem pede, para o bloco "Prestação de contas" do detalhe da emenda. */
export async function obterPrestacao(emendaId: string): Promise<PrestacaoDaEmenda | null> {
  if (!z.uuid().safeParse(emendaId).success) return null;
  const { obterContextoEmendas } = await import("@/lib/emendas/dados");
  const { ehGestor } = await import("@/lib/emendas/regras");
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return null;
  const emendas = await criarClienteEmendas();
  const [enc, ac, ex] = await Promise.all([
    emendas.from("encerramentos").select("id").eq("id", emendaId).maybeSingle(),
    emendas.from("acompanhamentos").select("prestacao_situacao,prestacao_entregue_em,prestacao_decisao_em,prestacao_observacao").eq("id", emendaId).maybeSingle(),
    emendas.from("execucao").select("vigencia_inicio,vigencia_fim,inicio_previsto,termino_previsto").eq("id", emendaId).maybeSingle(),
  ]);
  return {
    encerrada: !!enc.data,
    situacao: (ac.data?.prestacao_situacao as PrestacaoDaEmenda["situacao"] | undefined) ?? "pendente",
    entregueEm: ac.data?.prestacao_entregue_em ?? null,
    decisaoEm: ac.data?.prestacao_decisao_em ?? null,
    observacao: ac.data?.prestacao_observacao ?? null,
    inicio: ex.data?.vigencia_inicio ?? ex.data?.inicio_previsto ?? null,
    fim: ex.data?.vigencia_fim ?? ex.data?.termino_previsto ?? null,
    podeDecidir: ehGestor(ctx.perfil),
  };
}
