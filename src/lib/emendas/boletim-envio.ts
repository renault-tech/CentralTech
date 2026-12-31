import "server-only";

import { enviarEmailBrevo } from "@/lib/email/brevo";
import { anosDoPortal, dadosDoPortal, nomesDasEtapas } from "@/lib/emendas/portal";
import { edicaoDeAbertura, edicaoDeNovidades, type Enderecos, type Mensagem } from "@/lib/emendas/portal-boletim";
import { estadoDe, interessa, novidadesEntre, venceHoje, type EstadoBoletim, type Interesse, type Novidade } from "@/lib/emendas/portal-novidades";
import { criarClienteAdminBruto } from "@/lib/supabase/admin";

/**
 * Entrega do boletim do Portal da Transparência. Duas etapas independentes:
 *  1. `registrarNovidades`: compara a última fotografia com o portal de agora e grava cada mudança (numa transação);
 *  2. `entregarBoletins`: cada pessoa recebe as novidades com número maior que a última que ela já recebeu.
 * Por isso uma falha de envio, ou o limite do dia, não repete nem perde edição: na próxima execução o que faltou sai.
 */
export const REMETENTE_BOLETIM = "Transparência · Cataguases";
/** Teto de e-mails por execução (o plano gratuito da Brevo envia 300 por dia). */
const limiteDiario = () => Number(process.env.BOLETIM_LIMITE_DIARIO) || 280;
const EM_PARALELO = 5;

export type Assinante = Interesse & { id: string; email: string; token: string; frequencia: string; ultima_novidade_id: number; ultimo_envio_em: string | null; confirmado_em: string | null; cancelado_em: string | null };
export const COLUNAS_ASSINANTE = "id,email,token,vereador,secretaria,emenda_ano,emenda_numero,frequencia,ultima_novidade_id,ultimo_envio_em,confirmado_em,cancelado_em";

const banco = () => criarClienteAdminBruto().schema("emendas");

export function enderecosDoBoletim(origem: string, token: string): Enderecos {
  const base = process.env.PORTAL_URL_BASE?.replace(/\/$/, "") || origem;
  return {
    portal: `${base}/transparencia/emendas`,
    preferencias: `${base}/transparencia/emendas/boletim?acao=preferencias&t=${token}`,
    cancelar: `${base}/transparencia/emendas/boletim?acao=cancelar&t=${token}`,
    logo: `${base}/brasao-email.png`,
  };
}

/** Envia com versão em texto e com o "cancelar inscrição" que Gmail, Outlook e Apple Mail mostram ao lado do remetente. */
export async function enviarMensagem(email: string, m: Mensagem, cancelarComUmClique?: string) {
  return enviarEmailBrevo({
    destinatarioEmail: email, assunto: m.assunto, html: m.html, texto: m.texto, remetenteNome: REMETENTE_BOLETIM,
    ...(cancelarComUmClique ? { cabecalhos: { "List-Unsubscribe": `<${cancelarComUmClique}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
  });
}
export const urlUmClique = (origem: string, token: string) => `${process.env.PORTAL_URL_BASE?.replace(/\/$/, "") || origem}/api/transparencia/boletim/cancelar?t=${token}`;

export async function registrarNovidades(ano: number): Promise<{ novidades: number; fotografia?: boolean }> {
  const db = banco();
  const [linhas, etapas, { data: estado, error }] = await Promise.all([dadosDoPortal(ano), nomesDasEtapas(), db.from("portal_boletim_estado").select("*").eq("ano", ano)]);
  if (error) throw new Error(`Boletim: falha ao ler a fotografia de ${ano}.`);
  const anterior = (estado ?? []).map((e) => ({ ...e, valor: Number(e.valor), empenhado: Number(e.empenhado), pago: Number(e.pago) })) as (EstadoBoletim & { atualizado_em: string })[];
  const primeira = anterior.length === 0;
  const novidades = primeira ? [] : novidadesEntre(anterior, linhas, (c) => etapas[c] ?? c);
  if (!primeira && novidades.length === 0) return { novidades: 0 };
  const lidaEm = primeira ? null : anterior.reduce((m, e) => (e.atualizado_em > m ? e.atualizado_em : m), anterior[0].atualizado_em);
  const { data, error: erro } = await db.rpc("registrar_novidades", { p_ano: ano, p_lida_em: lidaEm, p_novidades: novidades, p_estado: linhas.map(estadoDe) });
  if (erro) throw new Error(`Boletim: falha ao registrar as novidades de ${ano}: ${erro.message}`);
  return { novidades: Math.max(0, Number(data)), ...(primeira ? { fotografia: true } : {}) };
}

export async function ultimaNovidade(): Promise<number> {
  const { data } = await banco().from("portal_novidades").select("id").order("id", { ascending: false }).limit(1).maybeSingle();
  return Number(data?.id ?? 0);
}

export async function entregarBoletins(origem: string, agora = new Date()): Promise<{ assinantes: number; enviados: number; falhas: number; adiados: number }> {
  const db = banco();
  const [{ data: gente, error }, ultima, anos] = await Promise.all([
    // Quem está há mais tempo sem receber vem primeiro: se o limite do dia chegar, ninguém fica sempre para trás.
    db.from("portal_assinantes").select(COLUNAS_ASSINANTE).not("confirmado_em", "is", null).is("cancelado_em", null).order("ultimo_envio_em", { ascending: true, nullsFirst: true }),
    ultimaNovidade(),
    anosDoPortal(),
  ]);
  if (error) throw new Error("Boletim: falha ao ler os assinantes.");
  const r = { assinantes: gente?.length ?? 0, enviados: 0, falhas: 0, adiados: 0 };
  const pendentes = ((gente ?? []) as unknown as Assinante[]).filter((a) => Number(a.ultima_novidade_id) < ultima && venceHoje(a.frequencia, a.ultimo_envio_em, agora));
  if (!pendentes.length || !anos.length) return r;

  const desde = Math.min(...pendentes.map((a) => Number(a.ultima_novidade_id)));
  const novidades: { id: number; dados: Novidade }[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error: e } = await db.from("portal_novidades").select("id,dados").gt("id", desde).lte("id", ultima).in("ano", anos).order("id").range(de, de + 999);
    if (e) throw new Error("Boletim: falha ao ler as novidades.");
    novidades.push(...((data ?? []) as { id: number; dados: Novidade }[]));
    if ((data?.length ?? 0) < 1000) break;
  }
  const limite = limiteDiario();
  let reservados = 0;

  const atender = async (a: Assinante) => {
    const minhas = novidades.filter((n) => n.id > Number(a.ultima_novidade_id) && interessa(a, n.dados)).map((n) => n.dados);
    const avancar = (campos: Record<string, unknown>) => db.from("portal_assinantes").update(campos).eq("id", a.id).eq("ultima_novidade_id", a.ultima_novidade_id).select("id");
    if (!minhas.length) {
      await avancar({ ultima_novidade_id: ultima });
      return;
    }
    if (reservados >= limite) {
      r.adiados += 1;
      return;
    }
    reservados += 1;
    // Marca antes de enviar (duas execuções ao mesmo tempo não mandam duas vezes) e desfaz se o envio falhar.
    const { data: minha } = await avancar({ ultima_novidade_id: ultima });
    if (!minha?.length) return;
    const ano = Math.max(...minhas.map((n) => n.ano));
    const linhas = (await dadosDoPortal(ano)).filter((l) => interessa(a, l));
    const m = edicaoDeNovidades({ ano, novidades: minhas, linhas, interesse: a, frequencia: a.frequencia, enderecos: enderecosDoBoletim(origem, a.token), agora });
    const envio = await enviarMensagem(a.email, m, urlUmClique(origem, a.token));
    if (envio.ok) {
      r.enviados += 1;
      await db.from("portal_assinantes").update({ ultimo_envio_em: agora.toISOString() }).eq("id", a.id);
    } else {
      r.falhas += 1;
      await db.from("portal_assinantes").update({ ultima_novidade_id: a.ultima_novidade_id }).eq("id", a.id).eq("ultima_novidade_id", ultima);
    }
  };
  for (let i = 0; i < pendentes.length; i += EM_PARALELO) await Promise.all(pendentes.slice(i, i + EM_PARALELO).map(atender));
  return r;
}

/** Primeira edição, logo depois da confirmação: a situação de hoje do que a pessoa escolheu acompanhar. */
export async function enviarAbertura(a: Assinante, origem: string): Promise<boolean> {
  const anos = await anosDoPortal();
  const ano = a.emenda_ano && anos.includes(a.emenda_ano) ? a.emenda_ano : anos[0];
  if (!ano) return false;
  const linhas = (await dadosDoPortal(ano)).filter((l) => interessa(a, l));
  if (!linhas.length) return false;
  const m = edicaoDeAbertura({ ano, linhas, interesse: a, frequencia: a.frequencia, enderecos: enderecosDoBoletim(origem, a.token), agora: new Date() });
  return (await enviarMensagem(a.email, m, urlUmClique(origem, a.token))).ok;
}
