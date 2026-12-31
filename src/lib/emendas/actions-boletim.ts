"use server";

import { z } from "zod";

import { COLUNAS_ASSINANTE, enderecosDoBoletim, enviarAbertura, enviarMensagem, ultimaNovidade, type Assinante } from "@/lib/emendas/boletim-envio";
import { mensagemDeConfirmacao, mensagemJaCadastrado } from "@/lib/emendas/portal-boletim";
import { origemDaRequisicao } from "@/lib/origem";
import { excedeuLimite, ipDoCliente } from "@/lib/seguranca/limite-requisicoes";
import { criarClienteAdminBruto } from "@/lib/supabase/admin";

/**
 * Boletim por e-mail do portal público (sem login). Confirmação dupla (LGPD): nada é enviado
 * antes de a pessoa clicar no link do e-mail. Resposta sempre genérica — não revela se o
 * e-mail já estava cadastrado. Só a service_role lê/grava `emendas.portal_assinantes`.
 */
type Resposta = { ok: boolean; mensagem: string };
const MENSAGEM = "Enviamos um e-mail com o botão para confirmar. Se não chegar em alguns minutos, confira a caixa de spam.";
const MUITAS: Resposta = { ok: false, mensagem: "Muitas tentativas. Tente de novo em alguns minutos." };

const texto = z.string().trim().max(200).nullish().transform((v) => v || null);
const preferencias = z
  .object({
    vereador: texto,
    secretaria: texto,
    emendaAno: z.number().int().min(2020).max(2100).nullish(),
    emendaNumero: z.number().int().min(1).max(9999).nullish(),
    frequencia: z.enum(["diaria", "semanal"]),
  })
  .transform((p) => {
    // Uma emenda específica dispensa os outros recortes.
    const uma = !!(p.emendaAno && p.emendaNumero);
    return { vereador: uma ? null : p.vereador, secretaria: uma ? null : p.secretaria, emenda_ano: uma ? p.emendaAno! : null, emenda_numero: uma ? p.emendaNumero! : null, frequencia: p.frequencia };
  });
export type PreferenciasBoletim = z.input<typeof preferencias>;

const cadastro = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Informe um e-mail válido.")),
  consentimento: z.literal(true, { error: "Marque a caixa de autorização para continuar." }),
  preferencias,
});
const token = z.uuid();
const banco = () => criarClienteAdminBruto().schema("emendas");

export async function assinarBoletim(dados: { email: string; consentimento: boolean; preferencias: PreferenciasBoletim }): Promise<Resposta> {
  const a = cadastro.safeParse(dados);
  if (!a.success) return { ok: false, mensagem: a.error.issues[0]?.message ?? "Dados inválidos." };
  if (await excedeuLimite("portal-boletim", await ipDoCliente(), 5, 600)) return MUITAS;

  const db = banco();
  const origem = await origemDaRequisicao();
  const { data: existente } = await db.from("portal_assinantes").select(COLUNAS_ASSINANTE).eq("email", a.data.email).maybeSingle<Assinante>();
  // Já confirmado e ativo: ninguém muda o cadastro de outra pessoa por aqui; o dono do e-mail recebe o link para mudar.
  if (existente?.confirmado_em && !existente.cancelado_em) {
    await enviarMensagem(a.data.email, mensagemJaCadastrado({ enderecos: enderecosDoBoletim(origem, existente.token), interesse: existente }));
    return { ok: true, mensagem: MENSAGEM };
  }

  const novo = crypto.randomUUID();
  const campos = { token: novo, ...a.data.preferencias, confirmado_em: null, cancelado_em: null };
  const { error } = existente ? await db.from("portal_assinantes").update(campos).eq("id", existente.id) : await db.from("portal_assinantes").insert({ email: a.data.email, ...campos });
  if (error) {
    console.error("[assinarBoletim]", error.message);
    return { ok: false, mensagem: "Não foi possível concluir agora. Tente de novo em alguns minutos." };
  }
  const e = enderecosDoBoletim(origem, novo);
  const envio = await enviarMensagem(a.data.email, mensagemDeConfirmacao({ urlConfirmar: e.preferencias.replace("acao=preferencias", "acao=confirmar"), interesse: a.data.preferencias, frequencia: a.data.preferencias.frequencia, logo: e.logo }));
  // Falha do serviço de e-mail não depende de o endereço existir: dizer a verdade aqui não revela nada e evita a espera à toa.
  return envio.ok ? { ok: true, mensagem: MENSAGEM } : { ok: false, mensagem: "O envio de e-mails está fora do ar agora. Tente de novo mais tarde." };
}

export async function confirmarBoletim(t: string): Promise<Resposta> {
  if (!token.safeParse(t).success) return { ok: false, mensagem: "Este link não é válido." };
  if (await excedeuLimite("portal-boletim-link", await ipDoCliente(), 20, 600)) return MUITAS;
  const db = banco();
  // Começa a contar daqui: a primeira edição mostra a situação de hoje, as próximas só o que mudar depois.
  const { data } = await db
    .from("portal_assinantes")
    .update({ confirmado_em: new Date().toISOString(), cancelado_em: null, ultima_novidade_id: await ultimaNovidade() })
    .eq("token", t)
    .is("confirmado_em", null)
    .select(COLUNAS_ASSINANTE)
    .maybeSingle<Assinante>();
  if (!data) {
    const { data: ja } = await db.from("portal_assinantes").select("cancelado_em").eq("token", t).maybeSingle();
    return ja && !ja.cancelado_em ? { ok: true, mensagem: "Seu cadastro já estava confirmado." } : { ok: false, mensagem: "Este link não vale mais. Faça o cadastro de novo no portal." };
  }
  const enviada = await enviarAbertura(data, await origemDaRequisicao()).catch(() => false);
  if (enviada) await db.from("portal_assinantes").update({ ultimo_envio_em: new Date().toISOString() }).eq("id", data.id);
  return { ok: true, mensagem: enviada ? "Cadastro confirmado. A primeira edição, com a situação de hoje, já está a caminho." : "Cadastro confirmado. Você recebe a próxima edição assim que houver novidade." };
}

export async function salvarPreferenciasBoletim(t: string, dados: PreferenciasBoletim): Promise<Resposta> {
  const p = preferencias.safeParse(dados);
  if (!token.safeParse(t).success || !p.success) return { ok: false, mensagem: "Dados inválidos." };
  if (await excedeuLimite("portal-boletim-link", await ipDoCliente(), 20, 600)) return MUITAS;
  const { data } = await banco().from("portal_assinantes").update(p.data).eq("token", t).not("confirmado_em", "is", null).is("cancelado_em", null).select("id");
  return data?.length ? { ok: true, mensagem: "Preferências salvas. Elas valem a partir da próxima edição." } : { ok: false, mensagem: "Este cadastro não está mais ativo. Faça o cadastro de novo no portal." };
}

export async function cancelarBoletim(t: string): Promise<Resposta> {
  if (!token.safeParse(t).success) return { ok: false, mensagem: "Este link não é válido." };
  if (await excedeuLimite("portal-boletim-link", await ipDoCliente(), 20, 600)) return MUITAS;
  const { data } = await banco().from("portal_assinantes").update({ cancelado_em: new Date().toISOString() }).eq("token", t).select("id");
  return data?.length ? { ok: true, mensagem: "Pronto. Você não vai mais receber o boletim." } : { ok: false, mensagem: "Este link não é válido." };
}
