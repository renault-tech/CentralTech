"use server";

import { z } from "zod";

import { obterContextoEmendas } from "@/lib/emendas/dados";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

const esquema = z.object({
  diasAntecedencia: z.number().int().min(1, "Use de 1 a 180 dias.").max(180, "Use de 1 a 180 dias."),
  avisarInicio: z.boolean(),
  avisarPrestacao: z.boolean(),
});

/** Quantos dias antes avisar o início da execução e o prazo da prestação de contas (aviso diário no sino, só aos gestores). */
export async function salvarConfigAvisos(dados: z.input<typeof esquema>): Promise<{ sucesso: true } | { sucesso: false; erro: string }> {
  const a = esquema.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos." };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só gestores alteram os avisos." };
  const db = await criarClienteEmendas();
  const { error } = await db
    .from("config_avisos")
    .update({ dias_antecedencia: a.data.diasAntecedencia, avisar_inicio: a.data.avisarInicio, avisar_prestacao: a.data.avisarPrestacao, atualizado_em: new Date().toISOString(), atualizado_por: ctx.usuario.id })
    .eq("id", 1);
  if (error) {
    console.error("[salvarConfigAvisos]", error);
    return { sucesso: false, erro: "Não foi possível salvar. Tente novamente." };
  }
  revalidatePath("/emendas/configuracoes/avisos");
  return { sucesso: true };
}
